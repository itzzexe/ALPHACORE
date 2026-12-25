// Live presence — the company as it happens, not as it was five seconds ago.
//
// Every page polls today: a timer, a fetch, a re-render, whether or not
// anything changed. That is fine for a dashboard and wrong for a room where
// people and employees work together. This is a WebSocket server written
// against the raw protocol, because adding a dependency to send a few hundred
// bytes a second would be a poor trade.
//
// It broadcasts three things: what just landed on the audit chain, who is
// looking at what, and when an employee starts or finishes a piece of work.
// Nothing here is authoritative — the database is. A dropped socket costs a
// nicety, never a fact.
import { q, one } from './db.js';
import { userForToken } from './auth.js';
import { accept, refuseUpgrade } from './ws.js';

const clients = new Set();
let lastSeq = 0;

const send = (client, obj) => client.conn?.send(obj);

/** Guests are let into one call. The company's feed is not theirs to hear. */
const staff = () => [...clients].filter((c) => !c.guest);

// Other modules speak over the same socket (calls do); each registers a type.
const listeners = new Map();
const goneHooks = [];
let guestFor = () => null;
export const onLive = (type, fn) => listeners.set(type, fn);
export const onGone = (fn) => goneHooks.push(fn);
export const admitGuests = (fn) => { guestFor = fn; };

/** Say something to one person, on every screen they have open. Returns how many heard. */
export function sendTo(username, obj) {
  const mine = staff().filter((c) => c.username === username);
  for (const c of mine) send(c, obj);
  return mine.length;
}
export const isHere = (username) => staff().some((c) => c.username === username);

/** Who is here and what they are looking at. */
function presence() {
  const seen = new Map();
  for (const c of staff()) {
    const key = `${c.kind}:${c.who}`;
    const at = seen.get(key) || { who: c.who, username: c.username, kind: c.kind, pages: new Set() };
    if (c.page) at.pages.add(c.page);
    seen.set(key, at);
  }
  return [...seen.values()].map((x) => ({ who: x.who, username: x.username, kind: x.kind, pages: [...x.pages] }));
}

function broadcastPresence() {
  const who = presence();
  for (const c of staff()) send(c, { type: 'presence', who });
}

export function broadcast(obj) {
  for (const c of staff()) send(c, obj);
}

/** Upgrade an HTTP request into a socket, once it proves who it is. */
export function handleUpgrade(req, socket, head) {
  const url = new URL(req.url, 'http://localhost');
  const token = url.searchParams.get('token');
  const user = token ? userForToken(token) : null;
  const guest = user ? null : guestFor(url.searchParams.get('guest'));
  if ((!user && !guest) || user?.locked) return refuseUpgrade(socket);

  const client = {
    user, guest, token, username: user?.username || null,
    who: user ? user.displayName || user.username : guest.name, kind: user ? 'human' : 'guest', page: null,
  };
  client.conn = accept(req, socket, head, {
    onText(text) {
      const msg = JSON.parse(text);
      if (msg.type === 'at' && !guest) { client.page = String(msg.page || '').slice(0, 60); broadcastPresence(); return; }
      if (guest && msg.type !== 'call') return;
      // A socket outlives the click that opened it: signing out, locking or
      // losing a permission has to reach the line that is already open.
      if (user) { client.user = userForToken(token); if (!client.user || client.user.locked) { client.conn.close(); return; } }
      listeners.get(msg.type)?.(client, msg);
    },
    onClose() {
      clients.delete(client);
      for (const fn of goneHooks) { try { fn(client); } catch { /* the rest still hear it */ } }
      broadcastPresence();
    },
  });
  clients.add(client);

  if (guest) { send(client, { type: 'hello', you: client.who }); listeners.get('call')?.(client, { type: 'call', op: 'knock' }); return; }
  // Say hello with enough state that the page does not need a first fetch.
  send(client, {
    type: 'hello',
    you: client.who,
    who: presence(),
    tip: one('SELECT seq FROM audit_log ORDER BY seq DESC LIMIT 1')?.seq || 0,
  });
  broadcastPresence();
}

/** Locking or signing out ends the open lines too. */
export function dropToken(token) { for (const c of [...clients]) if (c.token === token) c.conn.close(); }

/**
 * The chain is the event source: anything worth telling anyone about was
 * written there first. Reading forward from the last sequence number means the
 * feed can never invent an event that did not happen.
 */
export function liveTick() {
  if (!staff().length) {
    lastSeq = one('SELECT seq FROM audit_log ORDER BY seq DESC LIMIT 1')?.seq || lastSeq;
    return 0;
  }
  const rows = q(
    'SELECT seq, occurred_at, actor_type, actor_id, action, subject_type, subject_id FROM audit_log WHERE seq > ? ORDER BY seq ASC LIMIT 40',
    lastSeq,
  );
  if (!rows.length) return 0;
  lastSeq = rows[rows.length - 1].seq;
  broadcast({ type: 'chain', entries: rows });
  return rows.length;
}

export const liveStats = () => ({ connected: staff().length, watching: presence(), tip: lastSeq });
