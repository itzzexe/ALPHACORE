// Telling one person something. The notifications table belongs to the whole
// company and anybody with the page may read it; "Sara is calling you" and
// "a letter from the bank" are for one pair of eyes, so they live apart.
import { q, one, exec } from './db.js';
import { sendTo, isHere } from './live.js';
import { pushToUser } from './push.js';

const clip = (s, n) => (s == null ? null : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

export function tell(username, { source, title, body = null, href = null, ring = false }) {
  if (!one("SELECT id FROM users WHERE username = ? AND status = 'active'", username)) return null;
  const id = Number(exec('INSERT INTO desk_notices (username, source, title, body, href) VALUES (?,?,?,?,?)', username, source, clip(title, 200), clip(body, 300), href).lastInsertRowid);
  const n = one('SELECT * FROM desk_notices WHERE id = ?', id);
  sendTo(username, { type: 'notice', notice: n });
  // A phone's lock screen gets who and what kind, never the words themselves.
  if (ring || !isHere(username)) pushToUser(username, { title: 'AlphaCore', body: n.title, route: href || '#/desktop', tag: `${source}` }).catch(() => {});
  return n;
}
export const noticesFor = (user) => ({
  unseen: one('SELECT COUNT(*) AS n FROM desk_notices WHERE username = ? AND seen = 0', user.username).n,
  notices: q('SELECT * FROM desk_notices WHERE username = ? ORDER BY id DESC LIMIT 60', user.username),
});
export function seeNotices(user, id = null) {
  exec('UPDATE desk_notices SET seen = 1 WHERE username = ? AND (? IS NULL OR id = ?)', user.username, id, id);
  return noticesFor(user);
}
