// ZIP sans compression, sans dépendance.
const crc = b => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); } return ~c >>> 0; };
const head = (size, values) => { const v = new DataView(new ArrayBuffer(size)); let o = 0; for (const [n, x] of values) { n === 2 ? v.setUint16(o, x, true) : v.setUint32(o, x, true); o += n; } return new Uint8Array(v.buffer); };
export function zip(files) {
  const body = [], dir = []; let offset = 0;
  for (const [path, data] of files) {
    const name = new TextEncoder().encode(path);
    const common = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 33], [4, crc(data)], [4, data.length], [4, data.length], [2, name.length], [2, 0]];
    body.push(head(30, [[4, 0x04034b50], ...common]), name, data);
    dir.push(head(46, [[4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]), name);
    offset += 30 + name.length + data.length;
  }
  const size = dir.reduce((n, p) => n + p.length, 0);
  return [...body, ...dir, head(22, [[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, offset], [2, 0]])];
}
// Lit le premier fichier (data.json) d'une archive créée ci-dessus.
export function firstEntry(buffer) {
  const v = new DataView(buffer);
  if (v.getUint32(0, true) !== 0x04034b50 || v.getUint16(8, true) !== 0) throw new Error('archive non reconnue');
  const start = 30 + v.getUint16(26, true) + v.getUint16(28, true);
  return new TextDecoder().decode(buffer.slice(start, start + v.getUint32(18, true)));
}
// Toutes les entrées d'une archive non compressée, indexées par chemin.
export function entries(buffer) {
  const v = new DataView(buffer), out = new Map();
  for (let o = 0; o + 30 <= buffer.byteLength && v.getUint32(o, true) === 0x04034b50;) {
    const size = v.getUint32(o + 18, true), length = v.getUint16(o + 26, true), start = o + 30 + length + v.getUint16(o + 28, true);
    out.set(new TextDecoder().decode(buffer.slice(o + 30, o + 30 + length)), buffer.slice(start, start + size));
    o = start + size;
  }
  return out;
}
