// PLAY — the break room. Five games to play alone, a table of the best scores,
// and chess against a colleague, refereed here: the board in the console is a
// convenience, and this file decides whether a move happened.
import { q, one, exec } from './db.js';
import { sendTo } from './live.js';
import { tell } from './notices.js';
import { replay, find, apply, result } from '../public/lib/chess.js';

const refuse = (m, status = 400) => { const e = new Error(m); e.status = status; throw e; };
// The highest a score can honestly be. A game played in a browser can be told anything; this stops the silly ones, and says so on the page.
export const GAMES = { twenty48: 4e6, snake: 400, blocks: 1e6, mines: 999, memory: 1000 };
const nameOf = (u) => one('SELECT display_name FROM users WHERE username = ?', u)?.display_name || u;

export function overview({ user }) {
  return {
    best: Object.fromEntries(Object.keys(GAMES).map((g) => [g, q('SELECT username, MAX(score) AS score FROM play_scores WHERE game = ? GROUP BY username ORDER BY score DESC LIMIT 5', g).map((r) => ({ name: nameOf(r.username), score: r.score, me: r.username === user.username }))])),
    mine: Object.fromEntries(q('SELECT game, MAX(score) AS s FROM play_scores WHERE username = ? GROUP BY game', user.username).map((r) => [r.game, r.s])),
    matches: q('SELECT * FROM play_matches WHERE white = ?1 OR black = ?1 ORDER BY updated_at DESC LIMIT 20', user.username).map((m) => shape(m, user)),
    people: q("SELECT username, display_name AS name FROM users WHERE status = 'active' AND username != ? ORDER BY display_name", user.username),
  };
}
export function score({ user, game, points }) {
  const n = Math.floor(Number(points));
  if (!GAMES[game] || !(n >= 0) || n > GAMES[game]) refuse('that is not a score');
  const best = one('SELECT MAX(score) AS s FROM play_scores WHERE game = ? AND username = ?', game, user.username)?.s ?? -1;
  if (n > best) { exec('DELETE FROM play_scores WHERE game = ? AND username = ?', game, user.username); exec('INSERT INTO play_scores (game, username, score) VALUES (?,?,?)', game, user.username, n); }
  return { best: Math.max(n, best), record: n > best };
}
const shape = (m, user) => ({ id: m.id, white: m.white, black: m.black, names: { white: nameOf(m.white), black: nameOf(m.black) }, moves: JSON.parse(m.moves), state: m.state, me: m.white === user.username ? 'white' : 'black', at: m.updated_at });
const mine = (user, id) => { const m = one('SELECT * FROM play_matches WHERE id = ?', Number(id)); if (!m || ![m.white, m.black].includes(user.username)) refuse('no such game', 404); return m; };
const other = (m, user) => (m.white === user.username ? m.black : m.white);
export const match = ({ user, id }) => shape(mine(user, id), user);
export function challenge({ user, to }) {
  if (to === user.username || !one("SELECT id FROM users WHERE username = ? AND status = 'active'", to)) refuse('pick a colleague');
  // Whoever is asked moves first: they did not choose the moment.
  const id = Number(exec('INSERT INTO play_matches (white, black) VALUES (?,?)', to, user.username).lastInsertRowid);
  tell(to, { source: 'play', title: `${nameOf(user.username)} challenges you to chess`, href: `#/play?match=${id}` });
  return match({ user, id });
}
export function answer({ user, id, yes }) {
  const m = mine(user, id);
  if (m.state !== 'offered' || m.white !== user.username) refuse('there is nothing to answer');
  exec("UPDATE play_matches SET state = ?, updated_at = datetime('now') WHERE id = ?", yes ? 'playing' : 'declined', m.id);
  sendTo(m.black, { type: 'play', id: m.id });
  return match({ user, id });
}
export function move({ user, id, text }) {
  const m = mine(user, id);
  if (m.state !== 'playing') refuse('that game is not being played');
  const moves = JSON.parse(m.moves); let g = replay(moves);
  if ((g.w ? m.white : m.black) !== user.username) refuse('it is the other side\'s turn');
  const legal = find(g, String(text)) || refuse('that move is not legal');
  g = apply(g, legal); moves.push(String(text));
  const over = result(g);
  exec("UPDATE play_matches SET moves = ?, state = ?, updated_at = datetime('now') WHERE id = ?", JSON.stringify(moves), over?.won || 'playing', m.id);
  sendTo(other(m, user), { type: 'play', id: m.id });
  return { ...match({ user, id }), why: over?.why || null };
}
export function resign({ user, id }) {
  const m = mine(user, id);
  if (!['playing', 'offered'].includes(m.state)) refuse('that game is over');
  exec("UPDATE play_matches SET state = ?, updated_at = datetime('now') WHERE id = ?", m.state === 'offered' ? 'declined' : m.white === user.username ? 'black' : 'white', m.id);
  sendTo(other(m, user), { type: 'play', id: m.id });
  return match({ user, id });
}
