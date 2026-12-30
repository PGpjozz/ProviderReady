// Reads a list of modules pasted from a curriculum document, one per line.
export function parseModules(input: string) {
  const good: { code: string; title: string; workplace: boolean }[] = [], bad: string[] = [];
  for (const raw of input.split(/\r?\n/)) {
    const line = raw.replace(/^[\s•●▪*·–-]+/, "").replace(/\s+/g, " ").trim();
    if (!line) continue;
    const m = line.match(/^([A-Za-z0-9][\w./-]*\d[\w./-]*)[\s,;:–-]+(\S.*)$/);
    const title = m?.[2].replace(/[,;(\s]*NQF level.*$/i, "").replace(/[,;(\s]*\d+ credits.*$/i, "").trim();
    if (!m || !title) { bad.push(line.slice(0, 80)); continue; }
    const code = m[1].replace(/[.,-]+$/, "").slice(0, 40);
    if (!good.some((g) => g.code.toLowerCase() === code.toLowerCase())) good.push({ code, title: title.slice(0, 200), workplace: /(^|-)WM/i.test(code) });
  }
  return { good, bad };
}
