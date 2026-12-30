import "server-only";
import { createHash } from "node:crypto";
import type { Tx } from "./db";

export const MAX_FILE = 4 * 1024 * 1024;
const starts = (b: Uint8Array, ...sig: number[]) => sig.every((x, i) => b[i] === x);

// The type comes from the file's own bytes, not from its name.
export function sniff(b: Uint8Array, name: string) {
  if (starts(b, 0x25, 0x50, 0x44, 0x46)) return "application/pdf";
  if (starts(b, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(b, 0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (starts(b, 0x50, 0x4b, 3, 4)) {
    if (/\.xlsx$/i.test(name)) return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    if (/\.docx$/i.test(name)) return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  }
  return null;
}

export async function saveUpload(tx: Tx, providerId: string, file: unknown, only?: RegExp) {
  if (!(file instanceof File) || !file.size) return { error: "Choose a file first." } as const;
  if (file.size > MAX_FILE) return { error: "This file is larger than 4 MB. Make it smaller and try again." } as const;
  const data = new Uint8Array(await file.arrayBuffer());
  const mime = sniff(data, file.name);
  if (!mime || (only && !only.test(mime))) return { error: only ? "This type of file does not work here." : "Use a PDF, photo (JPG or PNG), Word or Excel file." } as const;
  return { id: await saveFile(tx, providerId, file.name, mime, data) } as const;
}

export async function saveFile(tx: Tx, providerId: string, name: string, mime: string, data: Uint8Array) {
  const f = await tx.storedFile.create({
    data: { providerId, name: name.slice(0, 200), mime, size: data.length, sha256: createHash("sha256").update(data).digest("hex"), data: Buffer.from(data) }, select: { id: true },
  });
  return f.id;
}
