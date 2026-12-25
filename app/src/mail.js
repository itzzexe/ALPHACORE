// MAIL — every person's own mailbox, inside the console.
//
// Two kinds of letter in one box. Between colleagues nothing leaves the
// machine: a row is written into the other person's inbox, and it works on the
// first day with nothing set up. To anybody else it goes out through the
// person's own account at whichever provider they use, over SMTP, past the
// gate — and what arrives there is read in over IMAP.
//
// A mailbox is private. No permission opens somebody else's, the owner's
// included; every query below starts from who is asking. Bodies and
// attachments are sealed at rest, and a message's HTML is only ever shown in a
// frame that can run nothing and fetch nothing (public/departments/mail.js),
// which is also why the invisible pictures senders use to see who opened a
// letter report nothing from here.
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { q, one, exec } from './db.js';
import { audit } from './audit.js';
import { getSetting } from './settings.js';
import { seal, open, putSecret, getSecret, dropSecret } from './vault.js';
import { attempt } from './egress.js';
import { assertPublicUrl, scanForInjection } from './web.js';
import { ROOT } from './env.js';
import { tell } from './notices.js';
import { imap, smtp } from './mail/wire.js';
import { parse, build, addresses, cleanAddress } from './mail/mime.js';

const refuse = (m, status = 400) => { const e = new Error(m); e.status = status; throw e; };
const J = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } };
export const FOLDERS = ['inbox', 'starred', 'sent', 'drafts', 'archive', 'trash'];
const STORE = () => path.resolve(process.env.ALPHACORE_MAIL_DIR || path.join(ROOT, 'data', 'mail'));
const FIRST = 100; const MAX_RAW = 25e6; const MAX_FILES = 20e6; const MAX_RCPT = 50;

/** Providers whose addresses are known. Anything else is typed in by hand. */
export const PRESETS = [
  { id: 'gmail', label: 'Gmail', match: ['gmail.com', 'googlemail.com'], imap: 'imap.gmail.com', smtp: 'smtp.gmail.com', port: 465, help: 'https://myaccount.google.com/apppasswords', appPassword: true },
  { id: 'yahoo', label: 'Yahoo', match: ['yahoo.com', 'ymail.com'], imap: 'imap.mail.yahoo.com', smtp: 'smtp.mail.yahoo.com', port: 465, help: 'https://login.yahoo.com/account/security', appPassword: true },
  { id: 'icloud', label: 'iCloud', match: ['icloud.com', 'me.com', 'mac.com'], imap: 'imap.mail.me.com', smtp: 'smtp.mail.me.com', port: 587, help: 'https://account.apple.com', appPassword: true },
  { id: 'zoho', label: 'Zoho', match: ['zoho.com', 'zohomail.com'], imap: 'imap.zoho.com', smtp: 'smtp.zoho.com', port: 465, appPassword: true },
  { id: 'hostinger', label: 'Hostinger', match: [], imap: 'imap.hostinger.com', smtp: 'smtp.hostinger.com', port: 465 },
];

export const outsideState = () => one("SELECT state FROM connectors WHERE id = 'mailbox'")?.state || 'disconnected';
/** The switch for letters to and from outside. A person holds it. */
export function setOutside({ on, actor }) {
  exec("UPDATE connectors SET state = ? WHERE id = 'mailbox'", on ? 'live' : 'disconnected');
  audit({ actorType: 'human', actorId: actor, action: on ? 'mail.outside_on' : 'mail.outside_off', subjectType: 'connector', subjectId: 'mailbox' });
  if (!on) for (const id of [...lines.keys()]) hangUp(id);
  return { outside: outsideState() };
}

// ---------------------------------------------------------------- accounts --

const account = (user, id) => one('SELECT * FROM mail_accounts WHERE id = ? AND username = ?', Number(id), user.username) || refuse('no such mailbox', 404);
const shape = (a) => ({ id: a.id, address: a.address, name: a.name, signature: a.signature, imapHost: a.imap_host, smtpHost: a.smtp_host, smtpPort: a.smtp_port, state: a.state, error: a.error, syncedAt: a.synced_at });
const passwordOf = (a) => getSecret(a.secret_name) || refuse('the password for this mailbox is missing — add it again');

async function hostOk(host) {
  const h = String(host || '').trim().toLowerCase();
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(h)) refuse('that is not the name of a mail server');
  // A company's own mail server may well be on its own network, but that is for
  // the company to say: otherwise "add a mailbox" is a way to knock on every
  // machine in the building.
  if (String(getSetting('MAIL_ALLOW_PRIVATE') || '') !== 'true') { try { await assertPublicUrl(`https://${h}`); } catch { refuse(`${h} was not found, or is on a private network (MAIL_ALLOW_PRIVATE allows that)`); } }
  return h;
}
export const checks = { hostOk };

/** One pass at the gate opens a mailbox for an hour; the letters read in that hour are one errand, not hundreds. */
async function throughGate(a, why, call) {
  const r = await attempt({ connector: 'mailbox', capability: 'mail.fetch', actor: `human:${a.username}`, target: a.imap_host, reason: why, payload: { mailbox: a.address }, logResult: false, call });
  if (r.verdict !== 'allowed') refuse(outsideState() === 'disconnected' ? 'mail to and from outside is switched off — somebody with the desktop\'s settings can switch it on' : r.why, 409);
  return r.result;
}

export async function addAccount({ user, body }) {
  const address = cleanAddress(body.address) || refuse('that is not an e-mail address');
  if (!body.password) refuse('the mailbox needs its password');
  if (one('SELECT id FROM mail_accounts WHERE username = ? AND address = ?', user.username, address)) refuse('that mailbox is already here');
  const p = PRESETS.find((x) => x.id === body.preset) || PRESETS.find((x) => x.match.includes(address.split('@')[1]));
  const row = {
    username: user.username, address, login: String(body.login || address).trim(), imap_host: await checks.hostOk(body.imapHost || p?.imap), smtp_host: await checks.hostOk(body.smtpHost || p?.smtp),
    smtp_port: Number(body.smtpPort || p?.port || 465) === 587 ? 587 : 465,
  };
  // Proved before it is kept: a wrong password is an answer now, not a mystery tomorrow.
  await throughGate(row, 'check a new mailbox', async () => { const c = await imap({ host: row.imap_host, login: row.login, password: String(body.password) }); c.close(); return { ok: true }; });
  const id = Number(exec('INSERT INTO mail_accounts (username, address, name, login, imap_host, smtp_host, smtp_port, signature) VALUES (?,?,?,?,?,?,?,?)',
    row.username, address, String(body.name || user.displayName || user.username).slice(0, 80), row.login, row.imap_host, row.smtp_host, row.smtp_port, String(body.signature || '').slice(0, 2000)).lastInsertRowid);
  const secret = `MAILBOX_${id}_PASSWORD`;
  putSecret(secret, String(body.password), { kind: 'password', connector: 'mailbox', actor: `human:${user.username}` });
  exec('UPDATE mail_accounts SET secret_name = ? WHERE id = ?', secret, id);
  audit({ actorType: 'human', actorId: `human:${user.username}`, action: 'mail.account_added', subjectType: 'mailbox', subjectId: id, payload: { host: row.imap_host } });
  sync(id).catch(() => { /* written on the account */ });
  return shape(account(user, id));
}
export function editAccount({ user, id, body }) {
  const a = account(user, id);
  exec('UPDATE mail_accounts SET name = ?, signature = ? WHERE id = ?', String(body.name ?? a.name ?? '').slice(0, 80), String(body.signature ?? a.signature ?? '').slice(0, 2000), a.id);
  return shape(account(user, id));
}
/** Forgets the mailbox and its copies here. The letters stay at the provider. */
export function removeAccount({ user, id }) {
  const a = account(user, id);
  hangUp(a.id);
  for (const m of q('SELECT id, files FROM mail_messages WHERE account_id = ?', a.id)) erase(m);
  if (a.secret_name) dropSecret(a.secret_name, { actor: `human:${user.username}` });
  exec('DELETE FROM mail_accounts WHERE id = ?', a.id);
  audit({ actorType: 'human', actorId: `human:${user.username}`, action: 'mail.account_removed', subjectType: 'mailbox', subjectId: a.id });
  return { ok: true };
}

// ----------------------------------------------------------- what is stored --

function keep(files) {
  if (!files.length) return [];
  fs.mkdirSync(STORE(), { recursive: true });
  return files.map((f) => {
    const stored = `${randomUUID()}.sealed`;
    fs.writeFileSync(path.join(STORE(), stored), seal(f.data.toString('base64')));
    return { name: f.name, mime: f.mime, bytes: f.data.length, cid: f.cid || null, stored };
  });
}
/** Internal letters share the stored file between copies, so the last copy to go takes it. */
function erase(m) {
  exec('DELETE FROM mail_messages WHERE id = ?', m.id);
  for (const f of J(m.files, [])) {
    if (one('SELECT id FROM mail_messages WHERE files LIKE ? LIMIT 1', `%${f.stored}%`)) continue;
    fs.rmSync(path.join(STORE(), path.basename(f.stored)), { force: true });
  }
}
const snippet = (t) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, 160);

function insert(row) {
  const r = exec(`INSERT OR IGNORE INTO mail_messages (username, account_id, folder, uid, message_id, thread, from_name, from_addr, rcpt_to, rcpt_cc, subject, snippet, body, files, seen, starred, verdict, sent_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, row.username, row.account ?? null, row.folder, row.uid ?? null, row.messageId || null, row.thread || row.messageId || null, row.from?.name || null, row.from?.address || null,
  JSON.stringify(row.to || []), JSON.stringify(row.cc || []), String(row.subject || '').slice(0, 500), snippet(row.text), seal(JSON.stringify({ text: row.text || '', html: row.html || '' })), JSON.stringify(row.files || []),
  row.seen ? 1 : 0, row.starred ? 1 : 0, row.verdict || null, row.at || new Date().toISOString());
  return r.changes ? Number(r.lastInsertRowid) : null;
}

// ----------------------------------------------------------------- reading in --

const lines = new Map();   // account id → { conn, until, folders }
const busy = new Map();    // account id → what is being said on its line
function hangUp(id) { lines.get(id)?.conn.close(); lines.delete(id); }
async function lineFor(a) {
  const have = lines.get(a.id);
  if (have && have.until > Date.now()) return have;
  hangUp(a.id);
  const l = await throughGate(a, 'read a mailbox', async () => {
    const conn = await imap({ host: a.imap_host, login: a.login, password: passwordOf(a) });
    const all = await conn.folders();
    const find = (flag, re) => all.find((f) => f.flags.includes(flag))?.name || all.find((f) => re.test(f.name))?.name || null;
    return { conn, until: Date.now() + 3600e3, folders: { inbox: 'INBOX', sent: find('\\sent', /^(INBOX[./])?sent/i), trash: find('\\trash', /^(INBOX[./])?(trash|deleted)/i), archive: find('\\archive', /^(INBOX[./])?archive/i) || find('\\all', /^$/) } };
  });
  lines.set(a.id, l);
  return l;
}

/** One line holds one conversation: everything said to an account waits its turn. */
function turn(id, fn) {
  const p = (busy.get(id) || Promise.resolve()).then(fn);
  const held = p.catch(() => {}).then(() => { if (busy.get(id) === held) busy.delete(id); });
  busy.set(id, held);
  return p;
}
export const sync = (id) => turn(Number(id), () => syncOnce(Number(id)));
async function syncOnce(id) {
  const a = one('SELECT * FROM mail_accounts WHERE id = ?', id);
  if (!a) return { fetched: 0 };
  let fetched = 0; const fresh = [];
  try {
    const l = await lineFor(a);
    const marks = J(a.marks, {});
    for (const folder of ['inbox', 'sent']) {
      const name = l.folders[folder];
      if (!name) continue;
      const box = await l.conn.select(name);
      let mark = marks[folder];
      // The server renumbered everything: what we remember points at nothing.
      if (mark && mark.validity !== box.validity) { for (const m of q('SELECT id, files FROM mail_messages WHERE account_id = ? AND folder = ? AND uid IS NOT NULL', a.id, folder)) erase(m); mark = null; }
      const first = !mark;
      const heads = !box.exists ? [] : first ? await l.conn.headers(`${Math.max(1, box.exists - FIRST + 1)}:*`, false) : (await l.conn.headers(`${mark.last + 1}:*`)).filter((h) => h.uid > mark.last);
      let last = mark?.last || 0;
      for (const h of heads.sort((x, y) => x.uid - y.uid)) {
        const big = h.size > MAX_RAW;
        const raw = await l.conn.raw(h.uid, big);
        if (raw) {
          const m = parse(raw);
          const known = m.messageId && folder === 'sent' && one("SELECT id FROM mail_messages WHERE account_id = ? AND folder = 'sent' AND message_id = ?", a.id, m.messageId);
          if (known) exec('UPDATE mail_messages SET uid = ? WHERE id = ?', h.uid, known.id);
          else {
            const row = insert({ username: a.username, account: a.id, folder, uid: h.uid, messageId: m.messageId, thread: m.references[0] || m.inReplyTo || m.messageId, from: m.from, to: m.to, cc: m.cc, subject: m.subject,
              text: big ? 'This message is too large to keep here. Open it at your mail provider.' : m.text, html: m.html, files: keep(m.attachments.map((f) => ({ ...f }))), seen: h.seen || folder === 'sent', starred: h.starred, at: m.date || new Date().toISOString() });
            if (row) { fetched++; if (!first && folder === 'inbox' && !h.seen) fresh.push({ id: row, from: m.from.name || m.from.address, subject: m.subject }); }
          }
        }
        last = h.uid;
        marks[folder] = { validity: box.validity, last };
        exec('UPDATE mail_accounts SET marks = ? WHERE id = ?', JSON.stringify(marks), a.id);
      }
      marks[folder] = { validity: box.validity, last };
    }
    // Read on the phone is read here too.
    if (l.folders.inbox) {
      const box = await l.conn.select(l.folders.inbox);
      if (box.exists) for (const h of await l.conn.headers(`${Math.max(1, box.exists - FIRST + 1)}:*`, false)) exec("UPDATE mail_messages SET seen = ?, starred = ? WHERE account_id = ? AND folder = 'inbox' AND uid = ?", h.seen ? 1 : 0, h.starred ? 1 : 0, a.id, h.uid);
    }
    exec("UPDATE mail_accounts SET marks = ?, state = 'ok', error = NULL, synced_at = datetime('now') WHERE id = ?", JSON.stringify(marks), a.id);
  } catch (e) {
    hangUp(a.id);
    exec("UPDATE mail_accounts SET state = 'failing', error = ? WHERE id = ?", String(e.message).slice(0, 300), a.id);
    return { fetched, error: e.message };
  }
  if (fresh.length > 3) tell(a.username, { source: 'mail', title: `${fresh.length} new letters`, href: '#/mail' });
  else for (const f of fresh) tell(a.username, { source: 'mail', title: f.from, body: f.subject, href: `#/mail?open=${f.id}` });
  return { fetched };
}
export async function syncMine(user) {
  const out = await Promise.all(q('SELECT id FROM mail_accounts WHERE username = ?', user.username).map((a) => sync(a.id)));
  return { fetched: out.reduce((n, r) => n + r.fetched, 0), errors: out.map((r) => r.error).filter(Boolean) };
}
/** Every two minutes, the mailboxes that have not been read for two minutes — a few at a time. */
export function mailTick() {
  if (outsideState() !== 'live') return 0;
  const due = q("SELECT id FROM mail_accounts WHERE synced_at IS NULL OR synced_at < datetime('now', CASE state WHEN 'ok' THEN '-2 minutes' ELSE '-15 minutes' END) ORDER BY synced_at LIMIT 4");
  for (const a of due) if (!busy.has(a.id)) sync(a.id).catch(() => {});
  return due.length;
}

// ------------------------------------------------------------------ the box --

const mine = (user, id) => one('SELECT * FROM mail_messages WHERE id = ? AND username = ?', Number(id), user.username) || refuse('no such letter', 404);
const row = (m) => ({ id: m.id, account: m.account_id, folder: m.folder, thread: m.thread, from: { name: m.from_name, address: m.from_addr }, to: J(m.rcpt_to, []), cc: J(m.rcpt_cc, []), subject: m.subject, snippet: m.snippet, seen: Boolean(m.seen), starred: Boolean(m.starred), verdict: m.verdict, at: m.sent_at, files: J(m.files, []).map((f, i) => ({ i, name: f.name, mime: f.mime, bytes: f.bytes })) });

export function overview({ user, folder = 'inbox', term = '', accountId = null, before = null }) {
  const where = ['username = ?']; const args = [user.username];
  if (folder === 'starred') where.push("starred = 1 AND folder != 'trash'"); else { where.push('folder = ?'); args.push(FOLDERS.includes(folder) ? folder : 'inbox'); }
  if (accountId === 'inside') where.push('account_id IS NULL'); else if (accountId) { where.push('account_id = ?'); args.push(Number(accountId)); }
  if (term) { where.push('(subject LIKE ? OR from_name LIKE ? OR from_addr LIKE ? OR rcpt_to LIKE ? OR snippet LIKE ?)'); args.push(...Array(5).fill(`%${String(term).slice(0, 80)}%`)); }
  if (before) { where.push('sent_at < ?'); args.push(String(before)); }
  return {
    messages: q(`SELECT * FROM mail_messages WHERE ${where.join(' AND ')} ORDER BY sent_at DESC, id DESC LIMIT 60`, ...args).map(row),
    counts: Object.fromEntries(q('SELECT folder, SUM(seen = 0) AS n FROM mail_messages WHERE username = ? GROUP BY folder', user.username).map((r) => [r.folder, r.n])),
    accounts: q('SELECT * FROM mail_accounts WHERE username = ? ORDER BY id', user.username).map(shape),
    outside: outsideState(), presets: PRESETS,
  };
}
export function readOne({ user, id }) {
  const m = mine(user, id);
  if (!m.seen) flag({ user, id, patch: { seen: true } });
  const body = J(open(m.body || '') || '{}', {});
  const suspicious = m.account_id && !scanForInjection(`${m.subject}\n${body.text}`).clean;
  return { ...row({ ...m, seen: 1 }), text: body.text || '', html: body.html || '', draft: body.draft || null, suspicious: Boolean(suspicious),
    others: m.thread ? q('SELECT * FROM mail_messages WHERE username = ? AND thread = ? AND id != ? ORDER BY sent_at LIMIT 40', user.username, m.thread, m.id).map(row) : [] };
}
export function attachment({ user, id, index }) {
  const f = J(mine(user, id).files, [])[Number(index)] || refuse('no such file', 404);
  return { ...f, data: Buffer.from(open(fs.readFileSync(path.join(STORE(), path.basename(f.stored)), 'utf8')), 'base64') };
}

/** Repeat at the provider what was done here. Best effort: the next read corrects what did not take. */
function mirror(m, act) {
  if (!m.account_id || !m.uid || outsideState() !== 'live') return;
  const a = one('SELECT * FROM mail_accounts WHERE id = ?', m.account_id);
  if (!a) return;
  turn(a.id, async () => { const l = await lineFor(a); const name = l.folders[m.folder]; if (!name) return; await l.conn.select(name); await act(l); }).catch(() => hangUp(a.id));
}
export function flag({ user, id, patch }) {
  const m = mine(user, id);
  for (const [k, f] of [['seen', '\\Seen'], ['starred', '\\Flagged']]) {
    if (typeof patch[k] !== 'boolean') continue;
    exec(`UPDATE mail_messages SET ${k} = ? WHERE id = ?`, patch[k] ? 1 : 0, m.id);
    mirror(m, (l) => l.conn.flag(m.uid, f, patch[k]));
  }
  return row(mine(user, id));
}
export function move({ user, id, folder }) {
  const m = mine(user, id);
  if (!['inbox', 'archive', 'trash'].includes(folder)) refuse('a letter moves to the inbox, the archive or the trash');
  if (m.folder === folder) return { ok: true };
  exec('UPDATE mail_messages SET folder = ?, uid = NULL WHERE id = ?', folder, m.id);
  mirror(m, async (l) => { if (l.folders[folder]) await l.conn.move(m.uid, l.folders[folder]); });
  return { ok: true };
}
export function remove({ user, id }) {
  const m = mine(user, id);
  if (m.folder !== 'trash' && m.folder !== 'drafts') return move({ user, id, folder: 'trash' });
  erase(m);
  return { ok: true, gone: true };
}

// ----------------------------------------------------------------- writing --

export const people = (user) => q("SELECT username, display_name AS name, role FROM users WHERE status = 'active' AND username != ? ORDER BY display_name", user.username);
/** Colleagues first, then everybody this person has exchanged letters with. */
export function contacts(user) {
  const seen = new Map();
  for (const m of q('SELECT from_name, from_addr, rcpt_to FROM mail_messages WHERE username = ? AND account_id IS NOT NULL ORDER BY id DESC LIMIT 400', user.username)) {
    for (const c of [{ name: m.from_name, address: m.from_addr }, ...J(m.rcpt_to, [])]) if (c.address?.includes('@') && !seen.has(c.address)) seen.set(c.address, { name: c.name || '', address: c.address });
  }
  return { people: people(user), outside: [...seen.values()].slice(0, 200) };
}
/** "sara, Bob <bob@x.com>" → who is a colleague and who is not. A colleague's address is their username. */
function sortOut(list) {
  const inside = []; const outside = [];
  for (const r of Array.isArray(list) ? list : String(list || '').split(/[,;\n]/)) {
    const s = String(r).trim();
    if (!s) continue;
    const u = one("SELECT username, display_name FROM users WHERE username = ? COLLATE NOCASE AND status = 'active'", s.replace(/^@/, ''));
    if (u) { inside.push({ name: u.display_name || u.username, address: u.username }); continue; }
    const a = addresses(s)[0];
    if (!a || !cleanAddress(a.address)) refuse(`"${s}" is neither a colleague nor an e-mail address`);
    outside.push(a);
  }
  return { inside, outside };
}
const filesIn = (list) => {
  const files = (Array.isArray(list) ? list : []).slice(0, 20).map((f) => ({ name: String(f.name || 'file').replace(/[\\/\x00-\x1f"]/g, '_').slice(0, 160), mime: String(f.mime || 'application/octet-stream'), data: Buffer.from(String(f.data || '').replace(/^data:[^,]*,/, ''), 'base64') }));
  if (files.reduce((n, f) => n + f.data.length, 0) > MAX_FILES) refuse('the attachments come to more than 20 MB');
  return files;
};

export function saveDraft({ user, body }) {
  if (body.id) { const old = mine(user, body.id); if (old.folder !== 'drafts') refuse('that letter was already sent'); erase(old); }
  const id = insert({ username: user.username, account: body.account || null, folder: 'drafts', from: { name: user.displayName || user.username, address: '' }, subject: body.subject, text: body.text, seen: true, at: new Date().toISOString() });
  const m = mine(user, id);
  exec('UPDATE mail_messages SET body = ? WHERE id = ?', seal(JSON.stringify({ text: String(body.text || ''), draft: { to: String(body.to || ''), cc: String(body.cc || ''), replyTo: body.replyTo || null } })), m.id);
  return { id };
}

/** A person sends. Colleagues get theirs at once; the rest goes past the gate in the sender's own name. */
export async function send({ user, body }) {
  if (!user || user.isKey) refuse('a person sends a letter', 403);
  const to = sortOut(body.to); const cc = sortOut(body.cc); const bcc = sortOut(body.bcc);
  const everybody = [...to.inside, ...to.outside, ...cc.inside, ...cc.outside, ...bcc.inside, ...bcc.outside];
  if (!everybody.length) refuse('who is it to?');
  if (everybody.length > MAX_RCPT) refuse(`a letter goes to at most ${MAX_RCPT} people; the company's rules refuse bulk mail`);
  const subject = String(body.subject || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 300);
  const text = String(body.text || '').slice(0, 500_000);
  if (!subject && !text.trim()) refuse('the letter is empty');
  const attachments = filesIn(body.files);
  if (body.forward) for (const i of body.forward.files || []) { const f = attachment({ user, id: body.forward.id, index: i }); attachments.push({ name: f.name, mime: f.mime, data: f.data }); }
  const original = body.replyTo ? mine(user, body.replyTo) : null;
  const outside = [...to.outside, ...cc.outside, ...bcc.outside];
  let from = { name: user.displayName || user.username, address: user.username };
  let a = null; let verdict = 'internal'; let id = `<${randomUUID()}@alphacore.local>`; let raw = null; let egress = null;
  if (outside.length) {
    a = body.account ? account(user, body.account) : one('SELECT * FROM mail_accounts WHERE username = ? ORDER BY id LIMIT 1', user.username) || refuse('to write outside the company, connect a mailbox first');
    from = { name: a.name || from.name, address: a.address };
    // The gate checks one target; every other address has to fit the same fence.
    const fence = J(one("SELECT allowlist FROM connectors WHERE id = 'mailbox'")?.allowlist, []).map((x) => String(x).toLowerCase());
    if (fence.length && !fence.includes('*')) { const bad = outside.find((r) => !fence.some((e) => r.address === e || r.address.endsWith(`@${e}`) || r.address.endsWith(`.${e}`))); if (bad) refuse(`${bad.address} is not on the list of places this company writes to`, 403); }
    const named = (list) => list.map((p) => (p.address.includes('@') ? p : { name: p.name, address: a.address }));
    const refs = original?.message_id && original.account_id ? [original.thread, original.message_id].filter((x, i, l) => x && l.indexOf(x) === i) : [];
    const letter = build({ from, to: named([...to.outside]), cc: named([...cc.outside]), subject, text, attachments, inReplyTo: refs.at(-1) || null, references: refs });
    id = letter.id; raw = letter.raw;
    const r = await attempt({
      connector: 'mailbox', capability: 'mail.send', actor: `human:${user.username}`, target: outside[0].address, reason: 'a letter', payload: { recipients: outside.length, files: attachments.length }, logResult: false,
      call: () => smtp({ host: a.smtp_host, port: a.smtp_port, login: a.login, password: passwordOf(a), from: a.address, to: outside.map((x) => x.address), raw }),
    });
    if (r.verdict === 'blocked') refuse(outsideState() === 'disconnected' ? 'mail to and from outside is switched off — somebody with the desktop\'s settings can switch it on' : r.why, 409);
    verdict = r.verdict === 'allowed' ? 'sent' : r.verdict; egress = r.id;
  }
  const files = keep(attachments);
  const thread = original?.thread || id;
  const shared = { messageId: id, thread, from, to: [...to.inside, ...to.outside], cc: [...cc.inside, ...cc.outside], subject, text, files, at: new Date().toISOString() };
  const sentId = insert({ ...shared, username: user.username, account: a?.id || null, folder: 'sent', seen: true, verdict });
  for (const username of new Set([...to.inside, ...cc.inside, ...bcc.inside].map((x) => x.address))) {
    const got = insert({ ...shared, username, account: null, folder: 'inbox', from: { name: user.displayName || user.username, address: user.username }, verdict: 'internal' });
    if (username !== user.username) tell(username, { source: 'mail', title: user.displayName || user.username, body: subject, href: `#/mail?open=${got}` });
  }
  if (body.draftId) { const d = one("SELECT id, files FROM mail_messages WHERE id = ? AND username = ? AND folder = 'drafts'", Number(body.draftId), user.username); if (d) erase(d); }
  audit({ actorType: 'human', actorId: `human:${user.username}`, action: 'mail.sent', subjectType: 'mail', subjectId: sentId, payload: { inside: everybody.length - outside.length, outside: outside.length, verdict, egress } });
  // Gmail files its own copy; most others wait to be told.
  if (verdict === 'sent' && !/gmail|google/.test(a.smtp_host)) mirror({ account_id: a.id, uid: 1, folder: 'inbox' }, async (l) => { if (l.folders.sent) await l.conn.append(l.folders.sent, raw); });
  return { id: sentId, verdict };
}
export const _idle = () => Promise.all([...busy.values()]);
