// Pictures side by side without cutting any: rows of one height each, every
// row exactly as wide as the page. Arithmetic only; whoever draws passes the
// proportions in and gets boxes back.

/** Rows as even as they can be while the pictures keep their order. */
function rowsOf(ratios, k) {
  const n = ratios.length; const sum = [0]; for (const r of ratios) sum.push(sum.at(-1) + r); const cost = Array.from({ length: k + 1 }, () => new Array(n + 1).fill(Infinity)); const cut = Array.from({ length: k + 1 }, () => new Array(n + 1).fill(0)); cost[0][0] = 0; const even = sum[n] / k;
  for (let i = 1; i <= k; i++) for (let j = i; j <= n; j++) for (let m = i - 1; m < j; m++) { const c = cost[i - 1][m] + (sum[j] - sum[m] - even) ** 2; if (c < cost[i][j]) { cost[i][j] = c; cut[i][j] = m; } }
  const out = []; for (let i = k, j = n; i > 0; i--) { out.unshift([cut[i][j], j]); j = cut[i][j]; } return out;
}
/** ratios: width over height of each. → { h, boxes: [{ x, y, w, h }] } for a page `w` wide. */
export function arrange(ratios, { w = 1600, gap = 20, layout = 'grid', top = 0, want = 1 } = {}) {
  const n = ratios.length; if (!n) return { h: top + gap * 2, boxes: [] }; const safe = ratios.map((r) => Math.min(6, Math.max(1 / 6, r || 1)));
  const lay = (rows) => { const boxes = []; let y = top + gap; for (const [a, b] of rows) { const sum = safe.slice(a, b).reduce((x, r) => x + r, 0); const h = (w - gap * (b - a + 1)) / sum; let x = gap; for (let i = a; i < b; i++) { boxes.push({ x: Math.round(x), y: Math.round(y), w: Math.round(safe[i] * h), h: Math.round(h) }); x += safe[i] * h + gap; } y += h + gap; } return { h: Math.round(y), boxes }; };
  if (layout === 'row') return lay([[0, n]]); if (layout === 'column') return lay(safe.map((_r, i) => [i, i + 1]));
  const tries = (from) => { let best = null; const rest = safe.slice(from); if (!rest.length) return lay([[0, 1]]); for (let k = 1; k <= Math.min(rest.length, 12); k++) { const p = lay([...(from ? [[0, 1]] : []), ...rowsOf(rest, k).map(([a, b]) => [a + from, b + from])]); const off = Math.abs(Math.log((w / p.h) / want)); if (!best || off < best.off) best = { ...p, off }; } return { h: best.h, boxes: best.boxes }; };
  return tries(layout === 'feature' && n > 1 ? 1 : 0);
}
