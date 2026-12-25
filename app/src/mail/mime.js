// What a message looks like on the wire, in both directions.
//
// Reading is forgiving, because forty years of mail software wrote what
// arrives; writing is strict, because a line break smuggled into a subject is
// how a form becomes somebody else's bulk mailer.
import { randomUUID } from 'node:crypto';

const decode = (buf, charset) => { try { return new TextDecoder(String(charset || 'utf-8').trim().toLowerCase()).decode(buf); } catch { return buf.toString('utf8'); } };
const fromQP = (s) => Buffer.from(s.replace(/=\r?\n/g, '').replace(/=([0-9A-Fa-f]{2})/g, (_m, h) => String.fromCharCode(parseInt(h, 16))), 'latin1');

/** RFC 2047: =?utf-8?B?…?= — neighbouring words are joined before decoding, since senders split letters in half. */
export function words(raw) {
  const s = String(raw ?? '').replace(/\r?\n[ \t]+/g, ' ');
  const unfolded = /[\x80-\xff]/.test(s) ? decode(Buffer.from(s, 'latin1'), 'utf-8') : s;
  return unfolded.replace(/(?:=\?[^?]+\?[BbQq]\?[^?]*\?=\s*)+/g, (run) => {
    const out = []; let set = null; let held = [];
    const flush = () => { if (held.length) out.push(decode(Buffer.concat(held), set)); held = []; };
    for (const [, charset, how, text] of run.matchAll(/=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g)) {
      const name = charset.split('*')[0];
      if (set !== null && set.toLowerCase() !== name.toLowerCase()) flush();
      set = name;
      held.push(how.toUpperCase() === 'B' ? Buffer.from(text, 'base64') : fromQP(text.replace(/_/g, ' ')));
    }
    flush();
    return out.join('') + (/\s$/.test(run) ? ' ' : '');
  }).trim();
}

/** "Sara Ali" <sara@x.com>, bob@y.com → [{ name, address }] */
export function addresses(raw) {
  const parts = []; let cur = ''; let quoted = false; let deep = 0;
  for (const c of String(raw ?? '').replace(/\r?\n[ \t]+/g, ' ')) {
    if (c === '"') quoted = !quoted;
    if (!quoted && c === '<') deep++;
    if (!quoted && c === '>') deep = Math.max(0, deep - 1);
    if (!quoted && !deep && (c === ',' || c === ';')) { parts.push(cur); cur = ''; } else cur += c;
  }
  parts.push(cur);
  return parts.map((p) => {
    const m = p.match(/^(.*)<([^<>]*)>\s*$/s);
    const address = (m ? m[2] : p).trim().replace(/^.*:/, '');
    return { name: m ? words(m[1].trim().replace(/^"(.*)"$/s, '$1').replace(/\\(.)/g, '$1')) : '', address: address.toLowerCase() };
  }).filter((a) => /^[^\s@]+@[^\s@]+$/.test(a.address));
}

function headersOf(text) {
  const map = new Map();
  for (const line of text.replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/)) {
    const i = line.indexOf(':');
    if (i < 1) continue;
    const k = line.slice(0, i).trim().toLowerCase();
    if (!map.has(k)) map.set(k, line.slice(i + 1).trim());
  }
  return map;
}
function param(value, name) {
  const v = String(value || '');
  const star = v.match(new RegExp(`;\\s*${name}\\*(?:0\\*)?=([^;]+)`, 'i'));
  if (star) { const m = star[1].trim().replace(/^"|"$/g, '').match(/^([^']*)'[^']*'(.*)$/); if (m) return decode(fromQP(m[2].replace(/%/g, '=')), m[1] || 'utf-8'); }
  const m = v.match(new RegExp(`;\\s*${name}=(?:"([^"]*)"|([^;\\s]+))`, 'i'));
  return m ? words(m[1] ?? m[2]) : null;
}
function split(buf) {
  const a = buf.indexOf('\r\n\r\n'); const b = buf.indexOf('\n\n');
  if (a >= 0 && (b < 0 || a < b)) return [buf.subarray(0, a).toString('latin1'), buf.subarray(a + 4)];
  if (b >= 0) return [buf.subarray(0, b).toString('latin1'), buf.subarray(b + 2)];
  return [buf.toString('latin1'), Buffer.alloc(0)];
}

function walk(buf, out, depth) {
  const [head, body] = split(buf);
  const h = headersOf(head);
  const type = (h.get('content-type') || 'text/plain').trim();
  const mime = type.split(';')[0].trim().toLowerCase();
  const boundary = mime.startsWith('multipart/') ? param(type, 'boundary') : null;
  if (boundary && depth < 12) {
    const mark = Buffer.from(`--${boundary}`, 'latin1');
    let at = body.indexOf(mark);
    while (at >= 0 && out.parts < 300) {
      const start = body.indexOf('\n', at) + 1;
      if (!start || body.subarray(at + mark.length, at + mark.length + 2).toString() === '--') break;
      const next = body.indexOf(mark, start);
      out.parts++;
      walk(body.subarray(start, next < 0 ? body.length : next), out, depth + 1);
      at = next;
    }
    return h;
  }
  const how = (h.get('content-transfer-encoding') || '').toLowerCase().trim();
  const data = how === 'base64' ? Buffer.from(body.toString('latin1').replace(/[^A-Za-z0-9+/=]/g, ''), 'base64') : how === 'quoted-printable' ? fromQP(body.toString('latin1')) : body;
  const disposition = h.get('content-disposition') || '';
  const name = param(disposition, 'filename') || param(type, 'name');
  const attached = /^attachment/i.test(disposition) || (name && !/^text\/(plain|html)$/.test(mime));
  if (!attached && mime === 'text/plain' && !out.text) out.text = decode(data, param(type, 'charset'));
  else if (!attached && mime === 'text/html' && !out.html) out.html = decode(data, param(type, 'charset'));
  else if (attached || !mime.startsWith('text/')) out.attachments.push({ name: (name || mime.replace('/', '.')).replace(/[\\/\x00-\x1f"]/g, '_').slice(0, 160), mime, cid: (h.get('content-id') || '').replace(/^<|>$/g, '') || null, data });
  return h;
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export const htmlToText = (html) => String(html || '')
  .replace(/<(style|script|head|title)\b[\s\S]*?<\/\1>/gi, '').replace(/<!--[\s\S]*?-->/g, '')
  .replace(/<br\s*\/?>|<\/(p|div|tr|li|h[1-6])>/gi, '\n').replace(/<[^>]*>/g, '')
  .replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => { if (e[0] !== '#') return ENT[e.toLowerCase()] ?? m; const c = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1)); return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : ''; })
  .replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

export function parse(raw) {
  const out = { text: '', html: '', attachments: [], parts: 0 };
  const h = walk(Buffer.isBuffer(raw) ? raw : Buffer.from(raw, 'latin1'), out, 0);
  const when = new Date(h.get('date') || '');
  return {
    from: addresses(h.get('from'))[0] || { name: words(h.get('from')), address: '' },
    to: addresses(h.get('to')), cc: addresses(h.get('cc')), replyTo: addresses(h.get('reply-to'))[0] || null,
    subject: words(h.get('subject')), date: Number.isNaN(when.getTime()) ? null : when.toISOString(),
    messageId: (h.get('message-id') || '').trim() || null, inReplyTo: (h.get('in-reply-to') || '').trim() || null,
    references: (h.get('references') || '').split(/\s+/).filter(Boolean),
    text: out.text || htmlToText(out.html), html: out.html, attachments: out.attachments,
  };
}

// ----------------------------------------------------------------- writing --

const plain = (s) => String(s ?? '').replace(/[\r\n\0]+/g, ' ').trim();
/** Encoded words are at most 75 characters each, and a letter is never cut between two of them. */
const word = (s) => {
  const v = plain(s);
  if (/^[\x20-\x7e]*$/.test(v) && !v.includes('=?')) return v;
  const chunks = []; let cur = '';
  for (const c of v) { if (Buffer.byteLength(cur + c) > 42) { chunks.push(cur); cur = ''; } cur += c; }
  chunks.push(cur);
  return chunks.map((c) => `=?UTF-8?B?${Buffer.from(c).toString('base64')}?=`).join('\r\n ');
};
export const cleanAddress = (a) => { const v = plain(a).toLowerCase(); return /^[^\s@<>(),;:"\\[\]]+@[a-z0-9.-]+\.[a-z0-9-]{2,}$/.test(v) ? v : null; };
const mailbox = ({ name, address }) => (name ? `${/^[\x20-\x7e]*$/.test(plain(name)) ? `"${plain(name).replace(/["\\]/g, '')}"` : word(name)} <${address}>` : address);
const b64 = (buf) => (Buffer.from(buf).toString('base64').match(/.{1,76}/g) || ['']).join('\r\n');

export function build({ from, to = [], cc = [], subject, text = '', attachments = [], inReplyTo = null, references = [], date = new Date() }) {
  const id = `<${randomUUID()}@${from.address.split('@')[1]}>`;
  const head = [
    `From: ${mailbox(from)}`, to.length ? `To: ${to.map(mailbox).join(',\r\n ')}` : null, cc.length ? `Cc: ${cc.map(mailbox).join(',\r\n ')}` : null,
    `Subject: ${word(subject)}`, `Date: ${date.toUTCString().replace('GMT', '+0000')}`, `Message-ID: ${id}`,
    inReplyTo ? `In-Reply-To: ${plain(inReplyTo)}` : null, references.length ? `References: ${references.map(plain).join('\r\n ')}` : null, 'MIME-Version: 1.0',
  ].filter(Boolean);
  const body = `Content-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64(Buffer.from(String(text).replace(/\r?\n/g, '\r\n')))}`;
  if (!attachments.length) return { id, raw: Buffer.from(`${head.join('\r\n')}\r\n${body}\r\n`) };
  const mark = `=_${randomUUID()}`;
  const files = attachments.map((a) => {
    const enc = encodeURIComponent(plain(a.name)).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`);
    const mime = /^[\w.+-]+\/[\w.+-]+$/.test(a.mime || '') ? a.mime : 'application/octet-stream';
    return `--${mark}\r\nContent-Type: ${mime}\r\nContent-Transfer-Encoding: base64\r\nContent-Disposition: attachment; filename*=UTF-8''${enc}\r\n\r\n${b64(a.data)}\r\n`;
  });
  return { id, raw: Buffer.from(`${head.join('\r\n')}\r\nContent-Type: multipart/mixed; boundary="${mark}"\r\n\r\n--${mark}\r\n${body}\r\n${files.join('')}--${mark}--\r\n`) };
}
