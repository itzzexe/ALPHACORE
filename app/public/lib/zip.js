// ZIP, both ways. A Word, Excel or PowerPoint file is a zip of XML, so this is
// the door to all three; the browser already knows how to inflate.
const enc = new TextEncoder(); const dec = new TextDecoder();
const TABLE = Uint32Array.from({ length: 256 }, (_x, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
export function crc32(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

const MOST = 300e6;   // Inflated. A small file that swells past this is a bomb, not a document.
async function through(bytes, stream, most = Infinity) {
  const r = new Blob([bytes]).stream().pipeThrough(stream).getReader(); const parts = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > most) { r.cancel().catch(() => {}); throw new Error('that file unpacks to more than this can hold'); } parts.push(value); }
  const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/** → { names, text(name), bytes(name) }. Entries are inflated when asked for. */
export async function unzip(input) {
  const b = input instanceof Uint8Array ? input : new Uint8Array(input); const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('that is not the kind of file it says it is');
  const n = v.getUint16(e + 10, true); let p = v.getUint32(e + 16, true); const files = new Map(); let left = MOST;
  for (let i = 0; i < n && p + 46 <= b.length; i++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const nl = v.getUint16(p + 28, true); const xl = v.getUint16(p + 30, true); const cl = v.getUint16(p + 32, true);
    files.set(dec.decode(b.subarray(p + 46, p + 46 + nl)), { method: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), at: v.getUint32(p + 42, true) });
    p += 46 + nl + xl + cl;
  }
  const bytes = async (name) => {
    const f = files.get(name); if (!f) return null;
    const start = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true); const raw = b.subarray(start, start + f.size);
    if (f.method !== 0 && f.method !== 8) throw new Error('that file is packed in a way this cannot open');
    const out = f.method === 0 ? raw : await through(raw, new DecompressionStream('deflate-raw'), left);
    left -= out.length; return out;
  };
  return { names: [...files.keys()], bytes, text: async (name) => { const x = await bytes(name); return x && dec.decode(x); } };
}

/** files: { name: string | Uint8Array } → Uint8Array */
export async function zip(files) {
  const parts = []; const dir = []; let at = 0;
  for (const [name, content] of Object.entries(files)) {
    const raw = typeof content === 'string' ? enc.encode(content) : content; const nm = enc.encode(name);
    const small = raw.length > 64 ? await through(raw, new CompressionStream('deflate-raw')) : raw; const use = small.length < raw.length ? small : raw;
    const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(8, use === raw ? 0 : 8, true); h.setUint16(12, 0x21, true); h.setUint32(14, crc32(raw), true); h.setUint32(18, use.length, true); h.setUint32(22, raw.length, true); h.setUint16(26, nm.length, true);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); new Uint8Array(c.buffer).set(new Uint8Array(h.buffer, 4, 26), 6); c.setUint32(42, at, true);
    parts.push(new Uint8Array(h.buffer), nm, use); dir.push(new Uint8Array(c.buffer), nm); at += 30 + nm.length + use.length;
  }
  const size = dir.reduce((s, x) => s + x.length, 0); const e = new DataView(new ArrayBuffer(22)); const n = dir.length / 2;
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, n, true); e.setUint16(10, n, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
  const all = [...parts, ...dir, new Uint8Array(e.buffer)]; const out = new Uint8Array(at + size + 22); let o = 0;
  for (const x of all) { out.set(x, o); o += x.length; }
  return out;
}
