/**
 * Minimal .xlsx reader (first sheet) — no extra dependency.
 * XLSX is a ZIP of XML; we read the central directory, inflate the
 * shared-strings + first worksheet parts with Node zlib, and return
 * rows of plain strings. Enough for lead/inventory spreadsheets.
 */
import zlib from 'zlib';

function unzipEntries(buf: Buffer): Map<string, Buffer> {
  // Find End Of Central Directory record.
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0 && i >= buf.length - 22 - 65536; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('That .xlsx file looks damaged. Try saving it again from Excel/Google Sheets.');
  const count = buf.readUInt16LE(eocd + 10);
  let off = buf.readUInt32LE(eocd + 16);
  const out = new Map<string, Buffer>();
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(off) !== 0x02014b50) break;
    const method = buf.readUInt16LE(off + 10);
    const compSize = buf.readUInt32LE(off + 20);
    const nameLen = buf.readUInt16LE(off + 28);
    const extraLen = buf.readUInt16LE(off + 30);
    const commentLen = buf.readUInt16LE(off + 32);
    const localOff = buf.readUInt32LE(off + 42);
    const name = buf.toString('utf8', off + 46, off + 46 + nameLen);
    // Local header: data starts after its own name/extra fields.
    const lNameLen = buf.readUInt16LE(localOff + 26);
    const lExtraLen = buf.readUInt16LE(localOff + 28);
    const dataStart = localOff + 30 + lNameLen + lExtraLen;
    const comp = buf.subarray(dataStart, dataStart + compSize);
    try {
      out.set(name, method === 0 ? Buffer.from(comp) : zlib.inflateRawSync(comp));
    } catch { /* skip unreadable part */ }
    off += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

const unescapeXml = (s: string) => s
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&amp;/g, '&');

function sharedStrings(xml: string): string[] {
  const strings: string[] = [];
  for (const si of xml.match(/<si>[\s\S]*?<\/si>/g) || []) {
    const parts = [...si.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((m) => unescapeXml(m[1]));
    strings.push(parts.join(''));
  }
  return strings;
}

const colIndex = (ref: string) => {
  let n = 0;
  for (const ch of ref.replace(/[^A-Z]/gi, '').toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};

/** Parse base64 .xlsx into rows of strings (first sheet, max 2001 rows). */
export function rowsFromXlsxBase64(base64: string): string[][] {
  const buf = Buffer.from(base64, 'base64');
  if (buf.length > 5_000_000) throw new Error('Excel file too large (5MB limit).');
  if (buf.length < 4 || buf.readUInt32LE(0) !== 0x04034b50) {
    throw new Error('That file is not a real .xlsx. Save as .xlsx, .csv, or paste the rows instead.');
  }
  const parts = unzipEntries(buf);
  const shared = parts.has('xl/sharedStrings.xml')
    ? sharedStrings(parts.get('xl/sharedStrings.xml')!.toString('utf8')) : [];
  const sheetName = [...parts.keys()].filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort()[0];
  if (!sheetName) throw new Error('No sheet found in that Excel file.');
  const xml = parts.get(sheetName)!.toString('utf8');
  const rows: string[][] = [];
  for (const rowXml of xml.match(/<row[^>]*>[\s\S]*?<\/row>|<row[^>]*\/>/g) || []) {
    const cells: string[] = [];
    for (const m of rowXml.matchAll(/<c\s+([^>]*)>([\s\S]*?)<\/c>|<c\s+([^>]*)\/>/g)) {
      const attrs = m[1] || m[3] || '';
      const inner = m[2] || '';
      const ref = /r="([A-Z]+\d+)"/i.exec(attrs)?.[1] || '';
      const type = /t="(\w+)"/.exec(attrs)?.[1] || '';
      let value = '';
      if (type === 'inlineStr') {
        value = [...inner.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => unescapeXml(t[1])).join('');
      } else {
        const v = /<v>([\s\S]*?)<\/v>/.exec(inner)?.[1] ?? '';
        value = type === 's' ? (shared[Number(v)] ?? '') : unescapeXml(v);
      }
      const idx = ref ? colIndex(ref) : cells.length;
      while (cells.length <= idx) cells.push('');
      cells[idx] = value;
    }
    if (cells.some((c) => c.trim() !== '')) rows.push(cells);
    if (rows.length >= 2001) break;
  }
  if (rows.length < 2) throw new Error('Excel sheet needs a header row plus at least one data row.');
  return rows;
}
