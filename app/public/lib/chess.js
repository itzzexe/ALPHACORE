// The rules of chess, and somebody to play against.
//
// One file for both ends: the board in the console and the referee on the
// server (src/play.js) run the same rules, so a move the browser allows is a
// move the server accepts, and one it does not cannot be sent around it.
export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const ON = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
const LINES = { b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] };
LINES.q = LINES.k = [...LINES.b, ...LINES.r];
const HOPS = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
export const name = (i) => 'abcdefgh'[i % 8] + (8 - Math.floor(i / 8));
const index = (s) => 'abcdefgh'.indexOf(s[0]) + (8 - Number(s[1])) * 8;
const white = (p) => p >= 'A' && p <= 'Z';

export function setup(fen = START) {
  const [rows, turn, castle, ep, half] = fen.split(' ');
  const b = []; for (const ch of rows.replace(/\//g, '')) if (ch > '0' && ch < '9') for (let i = 0; i < +ch; i++) b.push(''); else b.push(ch);
  return { b, w: turn === 'w', castle: castle === '-' ? '' : castle, ep: ep === '-' ? -1 : index(ep), half: Number(half) || 0, seen: {} };
}
const key = (g) => `${g.b.map((p) => p || '.').join('')}${g.w ? 'w' : 'b'}${g.castle}${g.ep}`;

export function attacked(g, sq, byWhite) {
  const r = sq >> 3; const c = sq & 7; const is = (rr, cc, set) => { if (!ON(rr, cc)) return false; const p = g.b[rr * 8 + cc]; return p && white(p) === byWhite && set.includes(p.toLowerCase()); };
  const d = byWhite ? 1 : -1;
  if (is(r + d, c - 1, 'p') || is(r + d, c + 1, 'p')) return true;
  if (HOPS.some(([a, e]) => is(r + a, c + e, 'n'))) return true;
  for (const kind of ['b', 'r']) for (const [a, e] of LINES[kind]) {
    if (is(r + a, c + e, 'k')) return true;
    for (let k = 1; k < 8; k++) { const rr = r + a * k; const cc = c + e * k; if (!ON(rr, cc)) break; if (g.b[rr * 8 + cc]) { if (is(rr, cc, `${kind}q`)) return true; break; } }
  }
  return false;
}
export const inCheck = (g, w = g.w) => attacked(g, g.b.indexOf(w ? 'K' : 'k'), !w);

function loose(g, takesOnly = false) {
  const out = [];
  for (let i = 0; i < 64; i++) {
    const p = g.b[i]; if (!p || white(p) !== g.w) continue;
    const r = i >> 3; const c = i & 7; const k = p.toLowerCase();
    const add = (t, x = {}) => out.push({ from: i, to: t, ...x });
    if (k === 'p') {
      const d = g.w ? -1 : 1; const last = g.w ? 0 : 7;
      const put = (t, x) => { if ((t >> 3) === last) for (const q of 'qrbn') add(t, { ...x, promo: q }); else add(t, x); };
      if (!takesOnly && !g.b[i + 8 * d]) { put(i + 8 * d); if (r === (g.w ? 6 : 1) && !g.b[i + 16 * d]) add(i + 16 * d, { two: true }); }
      for (const s of [-1, 1]) if (ON(r + d, c + s)) { const t = (r + d) * 8 + c + s; if (g.b[t] && white(g.b[t]) !== g.w) put(t); else if (t === g.ep) add(t, { ep: true }); }
    } else {
      const step = (a, e, far) => { for (let n = 1; n <= far; n++) { const rr = r + a * n; const cc = c + e * n; if (!ON(rr, cc)) return; const t = rr * 8 + cc; if (g.b[t]) { if (white(g.b[t]) !== g.w) add(t); return; } if (!takesOnly) add(t); } };
      if (k === 'n') HOPS.forEach(([a, e]) => step(a, e, 1)); else LINES[k].forEach(([a, e]) => step(a, e, k === 'k' ? 1 : 7));
      if (k === 'k' && !takesOnly && !inCheck(g)) {
        const [K, Q] = g.w ? ['K', 'Q'] : ['k', 'q'];
        if (g.castle.includes(K) && !g.b[i + 1] && !g.b[i + 2] && !attacked(g, i + 1, !g.w)) add(i + 2, { side: 1 });
        if (g.castle.includes(Q) && !g.b[i - 1] && !g.b[i - 2] && !g.b[i - 3] && !attacked(g, i - 1, !g.w)) add(i - 2, { side: -1 });
      }
    }
  }
  return out;
}
export function apply(g, m, track = true) {
  const b = g.b.slice(); const p = b[m.from]; const took = b[m.to] || m.ep;
  b[m.to] = m.promo ? (g.w ? m.promo.toUpperCase() : m.promo) : p; b[m.from] = '';
  if (m.ep) b[m.to + (g.w ? 8 : -8)] = '';
  if (m.side) { const y = m.from & 56; b[y + (m.side > 0 ? 5 : 3)] = b[y + (m.side > 0 ? 7 : 0)]; b[y + (m.side > 0 ? 7 : 0)] = ''; }
  let castle = g.castle;
  for (const [sq, flags] of [[60, 'KQ'], [4, 'kq'], [63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']]) if (m.from === sq || m.to === sq) castle = [...castle].filter((x) => !flags.includes(x)).join('');
  const n = { b, w: !g.w, castle, ep: m.two ? (m.from + m.to) / 2 : -1, half: took || p.toLowerCase() === 'p' ? 0 : g.half + 1, seen: track ? { ...g.seen } : {} };
  if (track) { const k = key(n); n.seen[k] = (n.seen[k] || 0) + 1; }
  return n;
}
export const moves = (g) => loose(g).filter((m) => !inCheck({ ...apply(g, m, false), w: g.w }, g.w));
export const text = (m) => name(m.from) + name(m.to) + (m.promo || '');
/** The legal move written as "e2e4", or null. */
export const find = (g, s) => moves(g).find((m) => text(m) === s) || null;
/** null while it is being played; otherwise white, black or draw, and why. */
export function result(g) {
  if (!moves(g).length) return inCheck(g) ? { won: g.w ? 'black' : 'white', why: 'Checkmate' } : { won: 'draw', why: 'Stalemate' };
  if (g.half >= 100) return { won: 'draw', why: 'Fifty moves without a capture' };
  if (Object.values(g.seen).some((n) => n >= 3)) return { won: 'draw', why: 'The same position three times' };
  const left = g.b.filter((p) => p && !'kK'.includes(p));
  if (!left.length || (left.length === 1 && 'bnBN'.includes(left[0]))) return { won: 'draw', why: 'Not enough pieces to win' };
  return null;
}
export function replay(list) { let g = setup(); for (const s of list) { const m = find(g, s); if (!m) throw new Error(`${s} is not a legal move`); g = apply(g, m); } return g; }

// ---------------------------------------------------------------- the opponent --
const WORTH = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
function score(g) {
  let s = 0;
  for (let i = 0; i < 64; i++) {
    const p = g.b[i]; if (!p) continue;
    const w = white(p); const k = p.toLowerCase(); const r = w ? 7 - (i >> 3) : i >> 3; const c = i & 7;
    const mid = 3.5 - Math.max(Math.abs(3.5 - c), Math.abs(3.5 - (i >> 3)));
    const v = WORTH[k] + (k === 'p' ? r * r * 2 + (c > 2 && c < 5 ? r * 5 : 0) : k === 'n' || k === 'b' ? mid * 12 + (r ? 10 : 0) : k === 'k' ? (r ? -30 : 0) + (c > 5 || c < 3 ? 15 : 0) : k === 'q' ? mid * 2 : 0);
    s += w ? v : -v;
  }
  return g.w ? s : -s;
}
const order = (g, l) => l.sort((x, y) => (WORTH[g.b[y.to]?.toLowerCase()] || 0) - (WORTH[g.b[x.to]?.toLowerCase()] || 0));
function calm(g, a, z, until) { const s = score(g); if (s >= z) return z; if (s > a) a = s; for (const m of order(g, loose(g, true))) { if (g.b[m.to]?.toLowerCase() === 'k') return 99999; const v = -calm(apply(g, m, false), -z, -a, until); if (v >= z) return z; if (v > a) a = v; if (Date.now() > until) break; } return a; }
function search(g, d, a, z, until) {
  if (!d) return calm(g, a, z, until);
  let any = false;
  for (const m of order(g, loose(g))) { const n = apply(g, m, false); if (inCheck({ ...n, w: g.w }, g.w)) continue; any = true; const v = -search(n, d - 1, -z, -a, until); if (v >= z) return z; if (v > a) a = v; if (Date.now() > until) return a; }
  return any ? a : inCheck(g) ? -90000 - d : 0;
}
/** Level 1 plays like somebody on a break; 3 thinks for up to two seconds. */
export function think(g, level = 2) {
  const all = order(g, moves(g)); if (!all.length) return null;
  const until = Date.now() + [150, 700, 2000][level - 1]; let best = all[0];
  for (let d = 1; d <= [1, 3, 5][level - 1]; d++) {
    let top = -1e9; let pick = best;
    for (const m of [best, ...all.filter((x) => x !== best)]) { const v = -search(apply(g, m), d - 1, -1e9, -top, until) + (level === 1 ? Math.random() * 90 : Math.random()); if (v > top) { top = v; pick = m; } if (Date.now() > until) break; }
    if (Date.now() > until && d > 1) break;
    best = pick;
  }
  return best;
}
