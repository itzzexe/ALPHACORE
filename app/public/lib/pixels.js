// What is done to the pixels of a picture. Every function takes an ImageData
// and changes it in place; none of them knows about a page, so all of them can
// be tested without one.
const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const each = (d, fn) => { for (let i = 0; i < d.length; i += 4) if (d[i + 3]) fn(d, i); };
const table = (d, fn) => { const m = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) m[i] = fn(i); each(d, (p, i) => { p[i] = m[p[i]]; p[i + 1] = m[p[i + 1]]; p[i + 2] = m[p[i + 2]]; }); };

export function light(img, { light: b = 0, contrast: c = 0 }) { const k = (259 * (c * 1.27 + 255)) / (255 * (259 - c * 1.27)); table(img.data, (v) => k * (v + b * 1.275 - 128) + 128); }
export function levels(img, { black = 0, white = 255, mid = 100 }) { const g = 100 / Math.max(10, mid); const w = Math.max(black + 1, white); table(img.data, (v) => 255 * (Math.max(0, Math.min(1, (v - black) / (w - black))) ** g)); }
/** A turn of the colour wheel, done in a way that keeps greys grey. */
export function hue(img, { hue: h = 0, sat = 0, lit = 0 }) {
  const a = (h * Math.PI) / 180; const co = Math.cos(a); const si = Math.sin(a); const s = 1 + sat / 100; const l = lit * 1.275;
  const m = [0.213 + co * 0.787 - si * 0.213, 0.715 - co * 0.715 - si * 0.715, 0.072 - co * 0.072 + si * 0.928, 0.213 - co * 0.213 + si * 0.143, 0.715 + co * 0.285 + si * 0.14, 0.072 - co * 0.072 - si * 0.283, 0.213 - co * 0.213 - si * 0.787, 0.715 - co * 0.715 + si * 0.715, 0.072 + co * 0.928 + si * 0.072];
  each(img.data, (d, i) => { const r = d[i]; const g = d[i + 1]; const b = d[i + 2]; const x = m[0] * r + m[1] * g + m[2] * b; const y = m[3] * r + m[4] * g + m[5] * b; const z = m[6] * r + m[7] * g + m[8] * b; const q = lum(x, y, z); d[i] = q + (x - q) * s + l; d[i + 1] = q + (y - q) * s + l; d[i + 2] = q + (z - q) * s + l; });
}
export function warmth(img, { warm = 0, tint = 0 }) { each(img.data, (d, i) => { d[i] += warm * 0.6; d[i + 2] -= warm * 0.6; d[i + 1] += tint * 0.5; }); }
export const grey = (img) => each(img.data, (d, i) => { d[i] = d[i + 1] = d[i + 2] = lum(d[i], d[i + 1], d[i + 2]); });
export const sepia = (img) => each(img.data, (d, i) => { const l = lum(d[i], d[i + 1], d[i + 2]); d[i] = l * 1.07 + 18; d[i + 1] = l * 0.95 + 8; d[i + 2] = l * 0.76; });
export const invert = (img) => table(img.data, (v) => 255 - v);
export const poster = (img, { steps = 5 }) => table(img.data, (v) => (Math.round((v / 255) * (steps - 1)) / (steps - 1)) * 255);
export const threshold = (img, { at = 128 }) => each(img.data, (d, i) => { d[i] = d[i + 1] = d[i + 2] = lum(d[i], d[i + 1], d[i + 2]) >= at ? 255 : 0; });
export const noise = (img, { amount = 20 }) => each(img.data, (d, i) => { const n = (Math.random() - 0.5) * amount * 2.55; d[i] += n; d[i + 1] += n; d[i + 2] += n; });
export function vignette(img, { amount = 50 }) { const { data: d, width: w, height: h } = img; const R = w * w + h * h; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { const q = ((2 * x - w) ** 2 + (2 * y - h) ** 2) / R; const k = 1 - (amount / 100) * q * q * 1.2 - (amount / 400) * q; d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; } }
export function pixelate(img, { size = 12 }) {
  const { data: d, width: w, height: h } = img;
  for (let y = 0; y < h; y += size) for (let x = 0; x < w; x += size) {
    let r = 0; let g = 0; let b = 0; let a = 0; let n = 0; const X = Math.min(w, x + size); const Y = Math.min(h, y + size);
    for (let j = y; j < Y; j++) for (let i = x; i < X; i++) { const p = (j * w + i) * 4; const q = d[p + 3]; r += d[p] * q; g += d[p + 1] * q; b += d[p + 2] * q; a += q; n++; }
    for (let j = y; j < Y; j++) for (let i = x; i < X; i++) { const p = (j * w + i) * 4; if (a) { d[p] = r / a; d[p + 1] = g / a; d[p + 2] = b / a; } d[p + 3] = a / n; }
  }
}
/** Three box blurs are a Gaussian to the eye, and cost the same at any radius. Colour is weighed by opacity, or edges go dark. */
export function blur(img, { size = 6 }) {
  const { data: d, width: w, height: h } = img; const n = w * h; const r = Math.max(1, Math.round(size)); let a = new Float32Array(n * 4); let b = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i += 4) { const q = d[i + 3] / 255; a[i] = d[i] * q; a[i + 1] = d[i + 1] * q; a[i + 2] = d[i + 2] * q; a[i + 3] = d[i + 3]; }
  const pass = (from, to, len, lines, step, line) => { const k = 1 / (2 * r + 1); for (let l = 0; l < lines; l++) { const o = l * line; for (let c = 0; c < 4; c++) { let s = from[o + c] * (r + 1); for (let i = 1; i <= r; i++) s += from[o + Math.min(i, len - 1) * step + c]; for (let i = 0; i < len; i++) { to[o + i * step + c] = s * k; s += from[o + Math.min(i + r + 1, len - 1) * step + c] - from[o + Math.max(i - r, 0) * step + c]; } } } };
  for (let i = 0; i < 3; i++) { pass(a, b, w, h, 4, w * 4); pass(b, a, h, w, w * 4, 4); }
  for (let i = 0; i < n * 4; i += 4) { const q = a[i + 3] / 255; if (q > 0.001) { d[i] = a[i] / q; d[i + 1] = a[i + 1] / q; d[i + 2] = a[i + 2] / q; } d[i + 3] = a[i + 3]; }
}
export function sharpen(img, { amount = 60, size = 2 }) { const { data: d } = img; const soft = { data: new Uint8ClampedArray(d), width: img.width, height: img.height }; blur(soft, { size }); const k = amount / 50; for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) d[i + c] += (d[i + c] - soft.data[i + c]) * k; }
export function edges(img) {
  const { data: d, width: w, height: h } = img; const g = new Float32Array(w * h); for (let i = 0; i < w * h; i++) g[i] = lum(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); const at = (x, y) => g[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const gx = at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1); const gy = at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1); const p = (y * w + x) * 4; d[p] = d[p + 1] = d[p + 2] = 255 - Math.hypot(gx, gy); }
}
/**
 * The pixels like the ones at the seeds: 1 where chosen. `touching` keeps to
 * what is joined to them; without it, everything of that colour is taken.
 */
export function alike(img, seeds, { spread = 32, touching = true } = {}) {
  const { data: d, width: w, height: h } = img; const out = new Uint8Array(w * h); const lim = spread * spread * 3; const near = (i, c) => { const p = i * 4; if (c[3] < 8 || d[p + 3] < 8) return Math.abs(c[3] - d[p + 3]) <= spread; return (d[p] - c[0]) ** 2 + (d[p + 1] - c[1]) ** 2 + (d[p + 2] - c[2]) ** 2 <= lim; };
  for (const [sx, sy] of seeds) {
    if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue; const s = Math.floor(sy) * w + Math.floor(sx); if (out[s]) continue; const c = d.slice(s * 4, s * 4 + 4);
    if (!touching) { for (let i = 0; i < w * h; i++) if (near(i, c)) out[i] = 1; continue; }
    const stack = [s]; out[s] = 1;
    while (stack.length) { const i = stack.pop(); const x = i % w; const go = (j) => { if (!out[j] && near(j, c)) { out[j] = 1; stack.push(j); } }; if (x) go(i - 1); if (x < w - 1) go(i + 1); if (i >= w) go(i - w); if (i < w * (h - 1)) go(i + w); }
  }
  return out;
}
/**
 * What somebody means by "make it look better": the darkest and lightest half
 * per cent become black and white, the middle is brought towards the middle,
 * and the colours are lifted a little. A picture that already fills the range
 * is left nearly alone, so asking twice does not ruin it.
 */
export function auto(img) {
  const h = new Uint32Array(256); let n = 0; each(img.data, (d, i) => { h[Math.round(lum(d[i], d[i + 1], d[i + 2]))]++; n++; }); if (!n) return; const edge = n * 0.005;
  let lo = 0; let hi = 255; for (let s = 0; lo < 255 && (s += h[lo]) < edge;) lo++; for (let s = 0; hi > 0 && (s += h[hi]) < edge;) hi--; lo = Math.min(lo, 70); hi = Math.max(hi, 170); if (hi - lo < 40) return;
  let s = 0; let mid = lo; while (mid < hi && (s += h[mid]) < n / 2) mid++; const m = Math.min(0.75, Math.max(0.25, (mid - lo) / (hi - lo))); const g = Math.min(1.25, Math.max(0.75, Math.log(0.5) / Math.log(m)));
  levels(img, { black: lo, white: hi, mid: 100 / (1 + (g - 1) * 0.6) }); const stretch = (255 / (hi - lo) - 1) * 40; hue(img, { sat: Math.min(14, 4 + stretch) });
}
