// "What address do you see me at?" — the one question two browsers have to ask
// somebody before they can talk directly across the internet. Everybody uses a
// large company's server for it, which then knows who called whom and when.
// The answer is twelve bytes, so this machine gives it (RFC 8489, binding only).
import dgram from 'node:dgram';

const COOKIE = 0x2112a442;
export function answer(msg, from) {
  if (msg.length < 20 || msg.readUInt16BE(0) !== 0x0001 || msg.readUInt32BE(4) !== COOKIE) return null;
  const v6 = from.family === 'IPv6' && !from.address.startsWith('::ffff:');
  const pad = msg.subarray(4, 20);
  const ip = v6 ? bytes6(from.address) : Buffer.from(from.address.replace('::ffff:', '').split('.').map(Number));
  const out = Buffer.alloc(20 + 8 + ip.length);
  out.writeUInt16BE(0x0101, 0); out.writeUInt16BE(8 + ip.length, 2); pad.copy(out, 4);
  out.writeUInt16BE(0x0020, 20); out.writeUInt16BE(4 + ip.length, 22); out[25] = v6 ? 2 : 1;
  out.writeUInt16BE(from.port ^ (COOKIE >>> 16), 26);
  for (let i = 0; i < ip.length; i++) out[28 + i] = ip[i] ^ pad[i];
  return out;
}
function bytes6(a) {
  const [l, r = ''] = a.split('%')[0].split('::');
  const left = l ? l.split(':') : []; const right = r ? r.split(':') : [];
  const all = a.includes('::') ? [...left, ...Array(8 - left.length - right.length).fill('0'), ...right] : left;
  const b = Buffer.alloc(16); all.forEach((h, i) => b.writeUInt16BE(parseInt(h, 16), i * 2));
  return b;
}
export function startStun(port, log = console.log) {
  const s = dgram.createSocket({ type: 'udp6', ipv6Only: false });
  s.on('message', (msg, from) => { const r = answer(msg, from); if (r) s.send(r, from.port, from.address); });
  s.on('error', (e) => { log(`calls: the address helper on UDP ${port} did not start — ${e.message}`); try { s.close(); } catch { /* closed */ } });
  s.bind(port); s.unref();
  return s;
}
