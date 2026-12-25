// The only way out for the browser people use.
//
// A web page is a program written by a stranger, and Chrome on this server
// runs it from inside the building: a page could ask for http://127.0.0.1:8484
// or a router's address and read the answer. Checking the address bar does not
// help — the asking is done by the page. So Chrome is given one door, this
// one, and every connection it makes comes through here: the name is looked
// up, private addresses are refused, and the line is opened to the address
// that was checked rather than to the name, so a name that changes its answer
// a second later gains nothing.
import http from 'node:http';
import net from 'node:net';
import dns from 'node:dns/promises';
import { isPrivateIp } from '../web.js';

export const lookup = { all: (host) => dns.lookup(host, { all: true }) };
const PORTS = new Set([80, 443, 8080, 8443]);

/** The address to connect to, or an error saying why there is none. */
export async function resolvePublic(host, port) {
  const name = String(host).replace(/^\[|\]$/g, '');
  if (!PORTS.has(Number(port))) throw new Error('that port is not allowed');
  if (net.isIP(name)) { if (isPrivateIp(name)) throw new Error('private address'); return name; }
  if (/(^|\.)(localhost|local|internal|lan|home|corp)$/i.test(name) || !name.includes('.')) throw new Error('private name');
  const found = await lookup.all(name);
  if (!found.length || found.some((a) => isPrivateIp(a.address))) throw new Error('private address');
  return (found.find((a) => a.family === 4) || found[0]).address;
}

/** Starts listening on a port of its own, on this machine only. `allow()` is asked for every connection: the switch works mid-page. */
export function startProxy({ allow = () => true } = {}) {
  const lines = new Set();
  const track = (s) => { lines.add(s); s.on('close', () => lines.delete(s)); s.on('error', () => s.destroy()); return s; };
  const server = http.createServer(async (req, res) => {
    const deny = (why) => { res.writeHead(403, { 'content-type': 'text/plain' }); res.end(`Refused: ${why}`); };
    if (!allow()) return deny('browsing is switched off');
    let url; let address;
    try { url = new URL(req.url); if (url.protocol !== 'http:') throw new Error('not http'); address = await resolvePublic(url.hostname, url.port || 80); } catch (e) { return deny(e.message); }
    const headers = { ...req.headers }; delete headers['proxy-connection']; delete headers['proxy-authorization'];
    const out = http.request({ host: address, port: url.port || 80, method: req.method, path: url.pathname + url.search, headers, setHost: false }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
    out.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end(); });
    req.pipe(out);
  });
  server.on('connection', track);
  server.on('connect', async (req, socket, head) => {
    const deny = () => socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
    if (!allow()) return deny();
    const m = String(req.url).match(/^(\[[^\]]+\]|[^:]+):(\d+)$/);
    let address;
    try { address = await resolvePublic(m[1], Number(m[2])); } catch { return deny(); }
    const out = track(net.connect({ host: address, port: Number(m[2]) }, () => { socket.write('HTTP/1.1 200 Connection Established\r\n\r\n'); if (head.length) out.write(head); out.pipe(socket); socket.pipe(out); }));
    out.on('error', () => socket.destroy()); out.on('close', () => socket.destroy()); socket.on('close', () => out.destroy());
  });
  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => { server.unref(); resolve({ port: server.address().port, close: () => { for (const s of lines) s.destroy(); server.close(); } }); });
  });
}
