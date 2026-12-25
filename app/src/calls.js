// CALLS — voice, video and a shared screen, between colleagues and with
// anybody outside who has been sent a link.
//
// The sound and the picture never touch this server: each browser sends them
// straight to the others, encrypted (WebRTC). What passes through here is the
// introduction — who is in the room, and the few kilobytes two browsers need
// to find each other. So a call costs this machine nothing, and the price is
// paid at the edges: everybody uploads to everybody, which is why a room holds
// eight and not eighty.
//
// A guest is a name on a link. They knock; a colleague inside lets them in;
// until then they hear nothing, and at no point do they hear the company.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { q, one, exec } from './db.js';
import { audit } from './audit.js';
import { hasPerm } from './auth.js';
import { getSetting } from './settings.js';
import { getSecret } from './vault.js';
import { onLive, onGone, admitGuests, sendTo, isHere } from './live.js';
import { tell } from './notices.js';

const refuse = (m, status = 400) => { const e = new Error(m); e.status = status; throw e; };
const J = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } };
export const SEATS = 8; const RING_MS = 35_000; const PASS_MS = 12 * 3600e3;
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';
const code = (n) => [...randomBytes(n)].map((b) => LETTERS[b % LETTERS.length]).join('');
const hash = (s) => createHash('sha256').update(String(s)).digest('hex');

const rooms = new Map();    // code → { seats: Map(peer → seat), lobby: Map(peer → seat) }
const ringing = new Map();  // `${code}|${username}` → { timer, by }
const passes = new Map();   // guest token → { name, code, until }
const live = (c) => { let r = rooms.get(c); if (!r) { r = { seats: new Map(), lobby: new Map() }; rooms.set(c, r); } return r; };
const roomRow = (c) => one("SELECT * FROM call_rooms WHERE code = ? AND state = 'open'", String(c || ''));
const nameOf = (username) => one('SELECT display_name FROM users WHERE username = ?', username)?.display_name || username;

// ------------------------------------------------------------------- rooms --

const shape = (r, user) => ({
  code: r.code, title: r.title, kind: r.kind, state: r.state, by: r.created_by, mine: r.created_by === user.username, invited: J(r.invited, []), guests: Boolean(r.guest_hash), at: r.created_at, endedAt: r.ended_at,
  inside: [...(rooms.get(r.code)?.seats.values() || [])].map((s) => s.name),
});
/** A direct call is for the people in it. A room is for anybody on staff who has its code. */
const mayJoin = (r, username) => r.kind === 'room' || r.created_by === username || J(r.invited, []).includes(username);

export function createRoom({ user, title = '', to = [], guests = false, kind = null, video = true }) {
  const invited = [...new Set((Array.isArray(to) ? to : [to]).map(String))].filter((u) => u !== user.username);
  for (const u of invited) if (!one("SELECT id FROM users WHERE username = ? AND status = 'active'", u)) refuse(`${u} is not a colleague`);
  if (invited.length >= SEATS) refuse(`a call holds ${SEATS} people`);
  const k = kind === 'room' || guests || !invited.length ? 'room' : 'direct';
  const c = code(10); const key = guests ? code(16) : null;
  const name = String(title || '').trim().slice(0, 120) || (invited.length ? [user.username, ...invited].map(nameOf).join(', ') : `${nameOf(user.username)}`);
  exec('INSERT INTO call_rooms (code, title, kind, invited, guest_hash, created_by) VALUES (?,?,?,?,?,?)', c, name, k, JSON.stringify(invited), key ? hash(key) : null, user.username);
  audit({ actorType: 'human', actorId: `human:${user.username}`, action: 'calls.opened', subjectType: 'call', subjectId: c, payload: { kind: k, invited: invited.length, guests: Boolean(key) } });
  for (const u of invited) ring({ code: c, to: u, by: user, title: name, video });
  return { ...shape(roomRow(c), user), guestLink: key ? `/join.html#${c}.${key}` : null, unreachable: invited.filter((u) => !isHere(u)) };
}
/** A new link; the old one stops working. The key is shown once and only its hash kept. */
export function guestLink({ user, room }) {
  const r = roomRow(room) || refuse('that call is over', 404);
  if (r.created_by !== user.username) refuse('whoever opened the room gives out its link', 403);
  const key = code(16);
  exec("UPDATE call_rooms SET guest_hash = ?, kind = 'room' WHERE id = ?", hash(key), r.id);
  audit({ actorType: 'human', actorId: `human:${user.username}`, action: 'calls.link_made', subjectType: 'call', subjectId: r.code });
  return { guestLink: `/join.html#${r.code}.${key}` };
}
function finish(r) {
  exec("UPDATE call_rooms SET state = 'ended', ended_at = datetime('now') WHERE id = ?", r.id);
  exec("UPDATE call_visits SET left_at = datetime('now') WHERE room_id = ? AND left_at IS NULL", r.id);
  for (const s of [...(rooms.get(r.code)?.seats.values() || []), ...(rooms.get(r.code)?.lobby.values() || [])]) s.client.conn.send({ type: 'call', op: 'ended', code: r.code });
  for (const s of rooms.get(r.code)?.seats.values() || []) s.client.seat = null;
  rooms.delete(r.code);
  for (const k of [...ringing.keys()]) if (k.startsWith(`${r.code}|`)) stopRing(k, false);
}
export function endRoom({ user, room }) {
  const r = roomRow(room) || refuse('that call is over', 404);
  if (r.created_by !== user.username) refuse('whoever opened the room closes it', 403);
  finish(r);
  audit({ actorType: 'human', actorId: `human:${user.username}`, action: 'calls.closed', subjectType: 'call', subjectId: r.code });
  return { ok: true };
}
export function overview({ user }) {
  const mine = q('SELECT * FROM call_rooms ORDER BY id DESC LIMIT 300').filter((r) => (r.kind === 'direct' ? mayJoin(r, user.username) : r.created_by === user.username || J(r.invited, []).includes(user.username) || one('SELECT 1 AS x FROM call_visits WHERE room_id = ? AND who = ?', r.id, user.username)));
  return {
    open: mine.filter((r) => r.state === 'open').map((r) => shape(r, user)).slice(0, 40),
    past: mine.filter((r) => r.state === 'ended').slice(0, 40).map((r) => ({ ...shape(r, user), who: q('SELECT DISTINCT who, guest FROM call_visits WHERE room_id = ?', r.id), missed: !one('SELECT 1 AS x FROM call_visits WHERE room_id = ? AND who = ?', r.id, user.username) })),
    people: q("SELECT username, display_name AS name, role FROM users WHERE status = 'active' AND username != ? ORDER BY display_name", user.username).map((p) => ({ ...p, here: isHere(p.username) })),
    seats: SEATS, relay: Boolean(getSetting('TURN_URL')),
  };
}

/**
 * How two browsers find each other. On one network they need nobody. Across
 * the internet they ask this server for their own address (src/stun.js), and
 * where both sides sit behind strict firewalls a relay of the company's
 * choosing carries the sealed traffic — with a password that dies in a day.
 */
export function iceServers({ host, who }) {
  const out = [];
  const port = Number(getSetting('STUN_PORT') || 0);
  const name = String(getSetting('STUN_HOST') || host || '').replace(/:\d+$/, '');
  if (port && name) out.push({ urls: `stun:${name}:${port}` });
  const turn = getSetting('TURN_URL'); let secret = null;
  try { secret = getSecret('TURN_SECRET'); } catch { /* the page says there is no relay */ }
  if (turn && secret) { const username = `${Math.floor(Date.now() / 1000) + 86400}:${who}`; out.push({ urls: turn.split(',').map((s) => s.trim()), username, credential: createHmac('sha1', secret).update(username).digest('base64') }); }
  return { iceServers: out };
}

// ----------------------------------------------------------------- ringing --

function ring({ code: c, to, by, title, video }) {
  const k = `${c}|${to}`;
  if (ringing.has(k)) return;
  sendTo(to, { type: 'call', op: 'ring', code: c, from: { username: by.username, name: nameOf(by.username) }, title, video });
  const timer = setTimeout(() => stopRing(k, true), RING_MS); timer.unref?.();
  ringing.set(k, { timer, by: by.username });
  if (!isHere(to)) stopRing(k, true);
}
function stopRing(k, missed) {
  const r = ringing.get(k);
  if (!r) return;
  clearTimeout(r.timer); ringing.delete(k);
  const [c, to] = k.split('|');
  sendTo(to, { type: 'call', op: 'ring-over', code: c });
  if (missed) {
    tell(to, { source: 'calls', title: `Missed call: ${nameOf(r.by)}`, href: '#/calls', ring: true });
    sendTo(r.by, { type: 'call', op: 'no-answer', code: c, who: nameOf(to) });
  }
}
export function invite({ user, room, to }) {
  const r = roomRow(room) || refuse('that call is over', 404);
  if (![...(rooms.get(r.code)?.seats.values() || [])].some((s) => s.client.username === user.username)) refuse('join the call before inviting others', 403);
  if (!one("SELECT id FROM users WHERE username = ? AND status = 'active'", to)) refuse(`${to} is not a colleague`);
  exec('UPDATE call_rooms SET invited = ? WHERE id = ?', JSON.stringify([...new Set([...J(r.invited, []), to])]), r.id);
  ring({ code: r.code, to, by: user, title: r.title, video: true });
  return { ok: true };
}

// ------------------------------------------------------------------ guests --

/** An outsider with a link gives a name and gets a pass to the lobby of that one room. */
export function guestPass({ room, key, name }) {
  const r = roomRow(room);
  const good = r?.guest_hash && timingSafeEqual(Buffer.from(hash(key)), Buffer.from(r.guest_hash));
  if (!good) refuse('this link is not valid any more — ask for a new one', 404);
  const n = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 60) || refuse('please say who you are');
  const token = randomBytes(24).toString('base64url');
  for (const [t, p] of passes) if (p.until < Date.now()) passes.delete(t);
  if (passes.size > 500) refuse('too many guests at the door — try again shortly', 429);
  passes.set(token, { name: n, code: r.code, until: Date.now() + PASS_MS });
  return { pass: token, title: r.title, code: r.code };
}
export const passFor = (t) => { const p = t && passes.get(t); return p && p.until > Date.now() ? p : null; };
admitGuests(passFor);

// ----------------------------------------------------------- the switchboard --

const seatView = (s) => ({ peer: s.peer, name: s.name, username: s.client.username, guest: Boolean(s.client.guest), ...s.state });
function everyone(r, obj, except = null) { for (const s of r.seats.values()) if (s.peer !== except) s.client.conn.send(obj); }

function sit(client, r, row) {
  if (r.seats.size >= SEATS) { client.conn.send({ type: 'call', op: 'full', code: row.code }); return; }
  const seat = { peer: code(8), client, name: client.who, state: { mic: true, cam: true, hand: false, screen: false } };
  const others = [...r.seats.values()].map(seatView);
  r.seats.set(seat.peer, seat); client.seat = { code: row.code, peer: seat.peer };
  seat.visit = Number(exec('INSERT INTO call_visits (room_id, who, guest) VALUES (?,?,?)', row.id, client.username || client.who, client.guest ? 1 : 0).lastInsertRowid);
  client.conn.send({ type: 'call', op: 'joined', code: row.code, title: row.title, you: seat.peer, peers: others, recording: r.recording || null, lobby: client.guest ? [] : [...r.lobby.values()].map((l) => ({ peer: l.peer, name: l.name })) });
  everyone(r, { type: 'call', op: 'came', code: row.code, peer: seatView(seat) }, seat.peer);
}
function stand(client) {
  const at = client.seat; client.seat = null;
  for (const [c, r] of rooms) for (const [p, l] of r.lobby) if (l.client === client) { r.lobby.delete(p); everyone(r, { type: 'call', op: 'lobby', code: c, lobby: [...r.lobby.values()].map((x) => ({ peer: x.peer, name: x.name })) }); }
  if (!at) return;
  const r = rooms.get(at.code); const s = r?.seats.get(at.peer);
  if (!s) return;
  r.seats.delete(at.peer);
  if (r.recording === at.peer) r.recording = null;
  exec("UPDATE call_visits SET left_at = datetime('now') WHERE id = ?", s.visit);
  everyone(r, { type: 'call', op: 'went', code: at.code, peer: at.peer });
  // Nobody left inside a direct call: it is over. A room stays for next time.
  if (!r.seats.size) { const row = roomRow(at.code); if (row?.kind === 'direct') finish(row); else if (!r.lobby.size) rooms.delete(at.code); }
  // One of two hung up. The other is not left talking to nobody — but a dropped line gets a moment to come back.
  else if (r.seats.size === 1) { const row = roomRow(at.code); if (row?.kind === 'direct' && J(row.invited, []).length === 1) setTimeout(() => { if (rooms.get(at.code) === r && r.seats.size === 1) finish(roomRow(at.code)); }, 6000).unref(); }
}

const OPS = {
  join(client, m) {
    const row = roomRow(m.code);
    if (!row || !mayJoin(row, client.username)) return client.conn.send({ type: 'call', op: 'ended', code: m.code });
    stopRing(`${row.code}|${client.username}`, false);
    if (client.seat) stand(client);
    sit(client, live(row.code), row);
  },
  knock(client) {
    const row = roomRow(client.guest.code);
    if (!row) return client.conn.send({ type: 'call', op: 'ended' });
    const r = live(row.code); const peer = code(8);
    if (r.lobby.size >= 20) return client.conn.send({ type: 'call', op: 'full' });
    r.lobby.set(peer, { peer, client, name: client.who });
    client.conn.send({ type: 'call', op: 'waiting', title: row.title });
    const lobby = [...r.lobby.values()].map((x) => ({ peer: x.peer, name: x.name }));
    for (const s of r.seats.values()) if (!s.client.guest) s.client.conn.send({ type: 'call', op: 'lobby', code: row.code, lobby });
    if (!r.seats.size) tell(row.created_by, { source: 'calls', title: `${client.who} is waiting to be let in`, body: row.title, href: `#/calls?room=${row.code}` });
  },
  admit(client, m, r) {
    const l = r.lobby.get(m.peer);
    if (!l || client.guest) return;
    r.lobby.delete(m.peer);
    if (m.yes) sit(l.client, r, roomRow(client.seat.code)); else { l.client.conn.send({ type: 'call', op: 'turned-away' }); l.client.conn.close(); }
    const lobby = [...r.lobby.values()].map((x) => ({ peer: x.peer, name: x.name }));
    for (const s of r.seats.values()) if (!s.client.guest) s.client.conn.send({ type: 'call', op: 'lobby', code: client.seat.code, lobby });
  },
  signal(client, m, r) { r.seats.get(m.to)?.client.conn.send({ type: 'call', op: 'signal', from: client.seat.peer, data: m.data }); },
  state(client, m, r) {
    const s = r.seats.get(client.seat.peer);
    for (const k of ['mic', 'cam', 'hand', 'screen']) if (typeof m[k] === 'boolean') s.state[k] = m[k];
    everyone(r, { type: 'call', op: 'state', peer: seatView(s) }, s.peer);
  },
  say(client, m, r) { const text = String(m.text || '').slice(0, 2000); if (text.trim()) everyone(r, { type: 'call', op: 'say', from: client.who, text }, client.seat.peer); },
  // Everybody is told, and told by the server: the person recording cannot forget to.
  record(client, m, r) {
    if (client.guest || (r.recording && r.recording !== client.seat.peer)) return;
    r.recording = m.on ? client.seat.peer : null;
    everyone(r, { type: 'call', op: 'recording', by: m.on ? client.who : null, peer: client.seat.peer });
    audit({ actorType: 'human', actorId: `human:${client.username}`, action: m.on ? 'calls.recording_started' : 'calls.recording_stopped', subjectType: 'call', subjectId: client.seat.code });
  },
  leave(client) { stand(client); },
  decline(client, m) { const k = `${m.code}|${client.username}`; const r = ringing.get(k); if (r) { stopRing(k, false); sendTo(r.by, { type: 'call', op: 'declined', code: m.code, who: client.who }); } },
};
onLive('call', (client, m) => {
  const op = Object.hasOwn(OPS, m.op) ? OPS[m.op] : null;
  if (!op) return;
  if (client.guest ? ['join', 'admit', 'record', 'decline'].includes(m.op) || (m.op === 'knock' && client.knocked) : m.op === 'knock' || !hasPerm(client.user, 'desk.use')) return;
  if (m.op === 'knock') client.knocked = true;
  const r = client.seat ? rooms.get(client.seat.code) : null;
  if (!r && !['join', 'knock', 'leave', 'decline'].includes(m.op)) return;
  op(client, m, r);
});
onGone(stand);
/** After a restart nobody is in any room, whatever the table remembers. */
export function sweepRooms() {
  exec("UPDATE call_visits SET left_at = datetime('now') WHERE left_at IS NULL");
  exec("UPDATE call_rooms SET state = 'ended', ended_at = datetime('now') WHERE state = 'open' AND kind = 'direct'");
}
