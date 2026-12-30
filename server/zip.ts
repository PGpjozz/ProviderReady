import "server-only";
import { Zip, ZipDeflate, ZipPassThrough } from "fflate";
import type { Ctx } from "./ctx";

const safe = (s: string) => s.normalize("NFC").replace(/[\\/:*?"<>|\x00-\x1f]/g, " ").replace(/^\.+/, "").trim().slice(0, 120) || "file";
export const zipPath = (...parts: string[]) => parts.map(safe).join("/");

// Sends the ZIP while it is being made, one stored file at a time, so memory use stays low.
export function zipResponse(ctx: Ctx, name: string, texts: { path: string; data: Uint8Array | string }[], files: { path: string; fileId: string }[]) {
  const used = new Set<string>();
  const unique = (p: string) => { let q = p, i = 2; while (used.has(q.toLowerCase())) q = p.replace(/(\.\w+)?$/, (x) => ` (${i++})${x}`); used.add(q.toLowerCase()); return q; };
  const stream = new ReadableStream<Uint8Array>({
    async start(out) {
      const zip = new Zip((err, chunk, final) => { if (err) out.error(err); else { out.enqueue(chunk); if (final) out.close(); } });
      try {
        for (const t of texts) { const f = new ZipDeflate(unique(t.path)); zip.add(f); f.push(typeof t.data === "string" ? new TextEncoder().encode(t.data) : t.data, true); }
        for (const x of files) {
          const row = await ctx.run((tx) => tx.storedFile.findUnique({ where: { id: x.fileId }, select: { data: true } }));
          if (!row) continue;
          const f = new ZipPassThrough(unique(x.path));
          zip.add(f); f.push(new Uint8Array(row.data), true);
        }
        zip.end();
      } catch (e) { console.error("ZIP failed", e); out.error(e); }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/zip", "Cache-Control": "private, no-store", "Content-Disposition": `attachment; filename="${name}.zip"` } });
}
