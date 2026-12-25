// WebSocket framing, once, for everything that needs a socket: the live feed,
// calls between people, and the picture of a web page being browsed.
//
// The first version read one frame per packet, which held while clients sent
// forty bytes at a time. A call's session description is ten kilobytes and
// arrives in pieces, two small messages arrive glued together, and neither is
// an error — so the bytes are buffered and frames are cut out of them.
import { createHash } from 'node:crypto';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

/** One unfragmented, unmasked server frame. */
export function frame(data, opcode = 1) {
  const len = data.length;
  let head;
  if (len < 126) { head = Buffer.alloc(2); head[1] = len; }
  else if (len < 65536) { head = Buffer.alloc(4); head[1] = 126; head.writeUInt16BE(len, 2); }
  else { head = Buffer.alloc(10); head[1] = 127; head.writeBigUInt64BE(BigInt(len), 2); }
  head[0] = 0x80 | opcode;
  return Buffer.concat([head, data]);
}

/**
 * Cuts frames out of a byte stream. `push` returns whole messages; it throws
 * when a client claims a message larger than `max`, before buffering it.
 */
export function reader(max = 256 * 1024) {
  let buf = Buffer.alloc(0);
  let parts = []; let kind = 0; let held = 0;
  return function push(chunk) {
    buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
    const out = [];
    while (buf.length >= 2) {
      const fin = Boolean(buf[0] & 0x80); const op = buf[0] & 0x0f; const masked = Boolean(buf[1] & 0x80);
      let len = buf[1] & 0x7f; let at = 2;
      if (len === 126) { if (buf.length < 4) break; len = buf.readUInt16BE(2); at = 4; }
      else if (len === 127) { if (buf.length < 10) break; len = Number(buf.readBigUInt64BE(2)); at = 10; }
      if (len + held > max) throw new Error('message too large');
      if (!masked) throw new Error('a client frame must be masked');
      if (buf.length < at + 4 + len) break;
      const mask = buf.subarray(at, at + 4);
      const data = Buffer.from(buf.subarray(at + 4, at + 4 + len));
      for (let i = 0; i < data.length; i++) data[i] ^= mask[i & 3];
      buf = buf.subarray(at + 4 + len);
      if (op >= 8) { out.push({ op, data }); continue; }
      if (op) kind = op;
      parts.push(data); held += len;
      if (fin) { out.push({ op: kind, data: Buffer.concat(parts) }); parts = []; held = 0; }
    }
    return out;
  };
}

/** Finish the handshake. Whoever calls this has already decided who is asking. */
export function accept(req, socket, head, { onText = () => {}, onClose = () => {}, max } = {}) {
  const answer = createHash('sha1').update(req.headers['sec-websocket-key'] + GUID).digest('base64');
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${answer}\r\n\r\n`);
  socket.setNoDelay(true);
  const read = reader(max);
  let gone = false;
  const close = () => { if (gone) return; gone = true; try { socket.destroy(); } catch { /* already */ } onClose(); };
  const write = (data, op) => { if (gone) return false; try { socket.write(frame(data, op)); return true; } catch { close(); return false; } };
  const feed = (chunk) => {
    let messages;
    try { messages = read(chunk); } catch { return close(); }
    for (const m of messages) {
      if (m.op === 8) return close();
      if (m.op === 9) write(m.data, 10);
      else if (m.op === 1) { try { onText(m.data.toString('utf8')); } catch { /* one bad message is not a dropped line */ } }
    }
  };
  socket.on('data', feed);
  socket.on('error', close);
  socket.on('close', close);
  if (head?.length) feed(head);
  return { send: (obj) => write(Buffer.from(JSON.stringify(obj), 'utf8'), 1), binary: (b) => write(b, 2), close, get waiting() { return socket.writableLength; }, get gone() { return gone; } };
}

export function refuseUpgrade(socket, line = '401 Unauthorized') {
  try { socket.write(`HTTP/1.1 ${line}\r\n\r\n`); socket.destroy(); } catch { /* gone */ }
}
