// The two conversations a mail program has: IMAP to read, SMTP to send.
//
// Only over TLS, always. A server that offers nothing else is refused rather
// than spoken to in the clear — the first thing said would be the password.
import net from 'node:net';
import tls from 'node:tls';

const TIMEOUT = 25_000;
const fail = (m, status = 502) => Object.assign(new Error(m), { status });

/** How a line is opened. Tests replace it with a server of their own. */
export const transport = {
  open: ({ host, port, secure }) => new Promise((resolve, reject) => {
    const s = secure ? tls.connect({ host, port, servername: host }) : net.connect({ host, port });
    const t = setTimeout(() => { s.destroy(); reject(fail(`${host} did not answer`)); }, TIMEOUT);
    s.once(secure ? 'secureConnect' : 'connect', () => { clearTimeout(t); s.removeAllListeners('error'); resolve(s); });
    s.once('error', (e) => { clearTimeout(t); reject(fail(`${host}: ${e.message}`)); });
  }),
  upgrade: (socket, host) => new Promise((resolve, reject) => {
    const s = tls.connect({ socket, servername: host }, () => resolve(s));
    s.once('error', (e) => reject(fail(`${host}: ${e.message}`)));
  }),
};

/** Lines and counted blocks out of a socket, one waiter at a time. */
function intake(socket, max = 40e6) {
  let buf = Buffer.alloc(0); let waiter = null; let dead = null;
  const poke = () => { if (waiter) { const w = waiter; waiter = null; w(); } };
  const onData = (d) => { buf = Buffer.concat([buf, d]); if (buf.length > max) { dead = fail('the server sent too much'); socket.destroy(); } poke(); };
  const onEnd = () => { dead ||= fail('the server closed the line'); poke(); };
  const onError = (e) => { dead ||= fail(e.message); poke(); };
  socket.on('data', onData); socket.on('close', onEnd); socket.on('error', onError);
  const more = () => new Promise((resolve, reject) => {
    if (dead) return reject(dead);
    const t = setTimeout(() => { dead = fail('the server went quiet'); socket.destroy(); poke(); }, TIMEOUT);
    waiter = () => { clearTimeout(t); if (dead && !buf.length) reject(dead); else resolve(); };
  });
  return {
    async line() {
      for (;;) {
        const i = buf.indexOf('\r\n');
        if (i >= 0) { const l = buf.subarray(0, i).toString('latin1'); buf = buf.subarray(i + 2); return l; }
        if (dead) throw dead;
        await more();
      }
    },
    async bytes(n) { while (buf.length < n) { if (dead) throw dead; await more(); } const b = Buffer.from(buf.subarray(0, n)); buf = buf.subarray(n); return b; },
    release() { socket.off('data', onData); socket.off('close', onEnd); socket.off('error', onError); },
  };
}

const quote = (s) => `"${String(s).replace(/[\r\n\0]/g, '').replace(/(["\\])/g, '\\$1')}"`;

export async function imap({ host, login, password, port = 993 }) {
  const socket = await transport.open({ host, port, secure: true });
  const read = intake(socket);
  let n = 0;
  /** One command. Answers come back as [text, literal, text, …] per response. */
  async function run(command, literal = null) {
    const tag = `a${++n}`;
    socket.write(`${tag} ${command}\r\n`);
    const out = [];
    for (;;) {
      const parts = [await read.line()];
      for (;;) {
        const m = parts[parts.length - 1].match(/\{(\d+)\}$/);
        if (!m) break;
        parts.push(await read.bytes(Number(m[1])), await read.line());
      }
      const first = parts[0];
      if (first.startsWith('+')) { if (literal) { socket.write(literal); socket.write('\r\n'); literal = null; } continue; }
      if (first.startsWith(`${tag} `)) {
        if (/^\S+ OK/i.test(first)) return out;
        throw fail(first.replace(/^\S+ (NO|BAD) ?/i, '').replace(/^\[[^\]]*\] ?/, '').slice(0, 200) || 'the server refused');
      }
      out.push(parts);
    }
  }
  await read.line();
  try { await run(`LOGIN ${quote(login)} ${quote(password)}`); } catch (e) { socket.destroy(); throw fail(`the mail server did not accept the sign-in: ${e.message}`, 400); }
  return {
    run,
    async folders() {
      return (await run('LIST "" "*"')).map((p) => p[0].match(/^\* LIST \(([^)]*)\) (?:"[^"]*"|NIL) (.+)$/i)).filter(Boolean)
        .map((m) => ({ flags: m[1].toLowerCase(), name: m[2].replace(/^"(.*)"$/, '$1').replace(/\\(["\\])/g, '$1') }));
    },
    async select(name) {
      const r = await run(`SELECT ${quote(name)}`);
      const pick = (re) => Number(r.map((p) => p[0].match(re)).find(Boolean)?.[1] || 0);
      return { exists: pick(/^\* (\d+) EXISTS/i), validity: pick(/UIDVALIDITY (\d+)/i), next: pick(/UIDNEXT (\d+)/i) };
    },
    async headers(range, byUid = true) {
      return (await run(`${byUid ? 'UID ' : ''}FETCH ${range} (UID FLAGS RFC822.SIZE)`)).map((p) => p.filter((x) => typeof x === 'string').join(' ')).filter((l) => /FETCH/i.test(l))
        .map((l) => ({ uid: Number(l.match(/UID (\d+)/i)?.[1] || 0), size: Number(l.match(/RFC822\.SIZE (\d+)/i)?.[1] || 0), seen: /\\Seen/i.test(l), starred: /\\Flagged/i.test(l) })).filter((m) => m.uid);
    },
    async raw(uid, onlyHead = false) { return (await run(`UID FETCH ${Number(uid)} (BODY.PEEK[${onlyHead ? 'HEADER' : ''}])`)).flat().find((x) => Buffer.isBuffer(x)) || null; },
    flag: (uid, flag, on) => run(`UID STORE ${Number(uid)} ${on ? '+' : '-'}FLAGS.SILENT (${flag})`),
    /** MOVE where the server has it; copy-and-mark where it does not. */
    async move(uid, folder) { try { await run(`UID MOVE ${Number(uid)} ${quote(folder)}`); } catch { await run(`UID COPY ${Number(uid)} ${quote(folder)}`); await run(`UID STORE ${Number(uid)} +FLAGS.SILENT (\\Deleted)`); } },
    append: (folder, raw) => run(`APPEND ${quote(folder)} (\\Seen) {${raw.length}}`, raw),
    close() { try { socket.write(`a${++n} LOGOUT\r\n`); socket.end(); } catch { /* gone */ } setTimeout(() => socket.destroy(), 500).unref?.(); },
  };
}

export async function smtp({ host, port, login, password, from, to, raw }) {
  const implicit = Number(port) === 465;
  let socket = await transport.open({ host, port, secure: implicit });
  let read = intake(socket);
  const answer = async (want) => {
    const lines = [];
    for (;;) { const l = await read.line(); lines.push(l); if (/^\d{3}(?: |$)/.test(l)) break; }
    if (!want.includes(lines.at(-1)[0])) throw fail(`the mail server refused: ${lines.at(-1).slice(0, 200)}`, 400);
    return lines;
  };
  const say = async (line, want = '2') => { socket.write(`${line}\r\n`); return answer(want); };
  try {
    await answer('2');
    let can = await say('EHLO alphacore');
    if (!implicit) {
      if (!can.some((l) => /STARTTLS/i.test(l))) throw fail('that server does not offer an encrypted line', 400);
      await say('STARTTLS');
      read.release();
      socket = await transport.upgrade(socket, host); read = intake(socket);
      can = await say('EHLO alphacore');
    }
    await say(`AUTH PLAIN ${Buffer.from(`\0${login}\0${password}`).toString('base64')}`);
    await say(`MAIL FROM:<${from}>`);
    for (const r of to) await say(`RCPT TO:<${r}>`);
    await say('DATA', '3');
    // A line that starts with a dot is doubled, or the message ends there.
    socket.write(raw.toString('latin1').replace(/\r?\n/g, '\r\n').replace(/^\./gm, '..'), 'latin1');
    await say(raw.toString('latin1').endsWith('\n') ? '.' : '\r\n.');
    socket.write('QUIT\r\n');
    return { accepted: to.length };
  } finally { socket.end(); setTimeout(() => socket.destroy(), 500).unref?.(); }
}
