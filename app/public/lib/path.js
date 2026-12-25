// Paths, as the drawing program thinks of them: every curve a cubic, every
// point an anchor with up to two handles. SVG allows ten ways of writing the
// same line; they are all read, and one is written.
const r2 = (n) => Math.round(n * 100) / 100;

function arc(x0, y0, rx, ry, rot, big, sweep, x, y) {
  rx = Math.abs(rx); ry = Math.abs(ry); if (!rx || !ry || (x0 === x && y0 === y)) return [[x0, y0, x, y, x, y]];
  const f = (rot * Math.PI) / 180; const co = Math.cos(f); const si = Math.sin(f); const dx = (x0 - x) / 2; const dy = (y0 - y) / 2; const X = co * dx + si * dy; const Y = -si * dx + co * dy;
  const l = (X * X) / (rx * rx) + (Y * Y) / (ry * ry); if (l > 1) { rx *= Math.sqrt(l); ry *= Math.sqrt(l); }
  const q = Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * Y * Y - ry * ry * X * X) / (rx * rx * Y * Y + ry * ry * X * X))) * (big === sweep ? -1 : 1); const cX = (q * rx * Y) / ry; const cY = (-q * ry * X) / rx; const cx = co * cX - si * cY + (x0 + x) / 2; const cy = si * cX + co * cY + (y0 + y) / 2;
  const a0 = Math.atan2((Y - cY) / ry, (X - cX) / rx); let da = Math.atan2((-Y - cY) / ry, (-X - cX) / rx) - a0; if (sweep && da < 0) da += 2 * Math.PI; if (!sweep && da > 0) da -= 2 * Math.PI;
  const n = Math.max(1, Math.ceil(Math.abs(da) / (Math.PI / 2) - 1e-9)); const s = da / n; const k = (4 / 3) * Math.tan(s / 4); const at = (c, d) => [cx + co * rx * c - si * ry * d, cy + si * rx * c + co * ry * d]; const out = [];
  for (let i = 0; i < n; i++) { const a = a0 + i * s; const b = a + s; const ca = Math.cos(a); const sa = Math.sin(a); const cb = Math.cos(b); const sb = Math.sin(b); out.push([...at(ca - k * sa, sa + k * ca), ...at(cb + k * sb, sb - k * cb), ...at(cb, sb)]); }
  return out;
}
/** d → [{ closed, pts: [{ x, y, a: [x,y]|null, b: [x,y]|null }] }] — `a` the handle before the point, `b` the one after. */
export function parse(d) {
  const subs = []; let cur = null; let x = 0; let y = 0; let sx = 0; let sy = 0; let last = ''; let hx = 0; let hy = 0; const N = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
  const start = () => { if (!cur) { cur = { closed: false, pts: [{ x, y, a: null, b: null }] }; subs.push(cur); } }; const line = (nx, ny) => { start(); cur.pts.push({ x: nx, y: ny, a: null, b: null }); x = nx; y = ny; }; const cubic = (x1, y1, x2, y2, nx, ny) => { start(); cur.pts.at(-1).b = [x1, y1]; cur.pts.push({ x: nx, y: ny, a: [x2, y2], b: null }); x = nx; y = ny; };
  for (const m of String(d || '').matchAll(/([MLHVCSQTAZ])([^MLHVCSQTAZ]*)/gi)) {
    let c = m[1]; const rel = c === c.toLowerCase(); let k = c.toUpperCase(); const nums = [];
    // An arc's two flags may be written without anything between them, or after them.
    const re = /[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/iy; let i = 0; const s = m[2]; while (i < s.length) { if (/[\s,]/.test(s[i])) { i++; continue; } if (k === 'A' && [3, 4].includes(nums.length % 7) && /[01]/.test(s[i])) { nums.push(Number(s[i++])); continue; } re.lastIndex = i; const q = re.exec(s); if (!q) break; nums.push(Number(q[0])); i = re.lastIndex; }
    if (k === 'Z') { if (cur) { const f = cur.pts[0]; const e = cur.pts.at(-1); if (cur.pts.length > 1 && Math.hypot(f.x - e.x, f.y - e.y) < 0.005) { f.a = e.a; cur.pts.pop(); } cur.closed = true; } x = sx; y = sy; cur = null; last = 'Z'; continue; }
    for (let j = 0; j + N[k] <= nums.length; j += N[k]) {
      const v = nums.slice(j, j + N[k]); const X = (n) => n + (rel ? x : 0); const Y = (n) => n + (rel ? y : 0);
      if (k === 'M') { x = X(v[0]); y = Y(v[1]); sx = x; sy = y; cur = null; start(); k = 'L'; c = rel ? 'l' : 'L'; last = 'M'; continue; }
      if (k === 'L') line(X(v[0]), Y(v[1])); else if (k === 'H') line(X(v[0]), y); else if (k === 'V') line(x, Y(v[0]));
      else if (k === 'C') { const p = [X(v[0]), Y(v[1]), X(v[2]), Y(v[3]), X(v[4]), Y(v[5])]; hx = p[2]; hy = p[3]; cubic(...p); } else if (k === 'S') { const f = /[CS]/.test(last) ? [2 * x - hx, 2 * y - hy] : [x, y]; const p = [...f, X(v[0]), Y(v[1]), X(v[2]), Y(v[3])]; hx = p[2]; hy = p[3]; cubic(...p); }
      else if (k === 'Q' || k === 'T') { const c1 = k === 'Q' ? [X(v[0]), Y(v[1])] : /[QT]/.test(last) ? [2 * x - hx, 2 * y - hy] : [x, y]; const e = k === 'Q' ? [X(v[2]), Y(v[3])] : [X(v[0]), Y(v[1])]; [hx, hy] = c1; cubic(x + ((c1[0] - x) * 2) / 3, y + ((c1[1] - y) * 2) / 3, e[0] + ((c1[0] - e[0]) * 2) / 3, e[1] + ((c1[1] - e[1]) * 2) / 3, ...e); }
      else if (k === 'A') { const e = [X(v[5]), Y(v[6])]; for (const p of arc(x, y, v[0], v[1], v[2], v[3], v[4], ...e)) cubic(...p); }
      last = k;
    }
  }
  return subs.filter((s) => s.pts.length > 1 || s.closed);
}
export function text(subs) {
  return subs.map((s) => { const p = s.pts; let d = `M${r2(p[0].x)} ${r2(p[0].y)}`; const seg = (a, b) => (a.b || b.a ? `C${[...(a.b || [a.x, a.y]), ...(b.a || [b.x, b.y]), b.x, b.y].map(r2).join(' ')}` : `L${r2(b.x)} ${r2(b.y)}`); for (let i = 1; i < p.length; i++) d += seg(p[i - 1], p[i]); if (s.closed) d += `${p.length > 1 && (p.at(-1).b || p[0].a) ? seg(p.at(-1), p[0]) : ''}Z`; return d; }).join('');
}
/** m: [a, b, c, d, e, f], as SVG writes a matrix. */
export const bend = (subs, m) => { const f = ([x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; return subs.map((s) => ({ ...s, pts: s.pts.map((p) => { const [x, y] = f([p.x, p.y]); return { ...p, x, y, a: p.a && f(p.a), b: p.b && f(p.b) }; }) })); };
/** Put a point on the curve after point i, a fraction t along, without changing its shape. */
export function split(sub, i, t) {
  const p = sub.pts[i]; const q = sub.pts[(i + 1) % sub.pts.length]; const m = (a, b) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; const P = [p.x, p.y]; const Q = [q.x, q.y];
  if (!p.b && !q.a) { const [x, y] = m(P, Q); sub.pts.splice(i + 1, 0, { x, y, a: null, b: null }); return; }
  const c1 = p.b || P; const c2 = q.a || Q; const a = m(P, c1); const b = m(c1, c2); const c = m(c2, Q); const d = m(a, b); const e = m(b, c); const [x, y] = m(d, e); p.b = a; q.a = c; sub.pts.splice(i + 1, 0, { x, y, a: d, b: e });
}
export const on = (p, q, t) => { const u = 1 - t; const a = p.b || [p.x, p.y]; const b = q.a || [q.x, q.y]; return [u ** 3 * p.x + 3 * u * u * t * a[0] + 3 * u * t * t * b[0] + t ** 3 * q.x, u ** 3 * p.y + 3 * u * u * t * a[1] + 3 * u * t * t * b[1] + t ** 3 * q.y]; };
/** The nearest place on a path: { sub, i, t, d }. */
export function nearest(subs, x, y) { let best = null; subs.forEach((s, k) => { const n = s.closed ? s.pts.length : s.pts.length - 1; for (let i = 0; i < n; i++) for (let j = 0; j <= 24; j++) { const t = j / 24; const [a, b] = on(s.pts[i], s.pts[(i + 1) % s.pts.length], t); const d = Math.hypot(a - x, b - y); if (!best || d < best.d) best = { sub: k, i, t, d }; } }); return best; }
/** A hand is never steady: keep the points that matter, then pass a smooth curve through them. */
export function smooth(points, slack = 2, closed = false) {
  const keep = new Set([0, points.length - 1]); const walk = (a, b) => { let far = 0; let at = -1; const [ax, ay] = points[a]; const [bx, by] = points[b]; const l = Math.hypot(bx - ax, by - ay) || 1; for (let i = a + 1; i < b; i++) { const [x, y] = points[i]; const d = Math.hypot(bx - ax, by - ay) < 1e-6 ? Math.hypot(x - ax, y - ay) : Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / l; if (d > far) { far = d; at = i; } } if (far > slack) { keep.add(at); walk(a, at); walk(at, b); } }; if (points.length > 2) walk(0, points.length - 1);
  const p = [...keep].sort((a, b) => a - b).map((i) => points[i]); if (closed && p.length > 3) p.pop(); const n = p.length;
  return { closed, pts: p.map(([x, y], i) => { const b = p[i - 1] || (closed ? p[n - 1] : null); const a = p[i + 1] || (closed ? p[0] : null); if (!a || !b) return { x, y, a: null, b: null }; const dx = a[0] - b[0]; const dy = a[1] - b[1]; const l = Math.hypot(dx, dy) || 1; const la = Math.hypot(a[0] - x, a[1] - y) / 3; const lb = Math.hypot(b[0] - x, b[1] - y) / 3; return { x, y, a: [x - (dx / l) * lb, y - (dy / l) * lb], b: [x + (dx / l) * la, y + (dy / l) * la] }; }) };
}
export const regular = (cx, cy, r, n, inner = 0, turn = -90) => { const m = inner ? n * 2 : n; return { closed: true, pts: Array.from({ length: m }, (_x, i) => { const a = ((turn + (i * 360) / m) * Math.PI) / 180; const q = inner && i % 2 ? r * inner : r; return { x: cx + Math.cos(a) * q, y: cy + Math.sin(a) * q, a: null, b: null }; }) }; };
