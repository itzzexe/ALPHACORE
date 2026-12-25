// The deputy's darkroom. The server writes what should be done to a picture;
// this does it, with the photo editor's own tools, and saves the result as an
// ordinary picture. Whichever page sees the recipe first carries it out, once.
import { api } from '/services/api.js';
import { t } from '/i18n.js';
import { okImage } from '/lib/clean.js';
import * as px from '/lib/pixels.js';
import { arrange } from '/lib/collage.js';
import { root } from './bus.js';

export const MOST = 6000;
export const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
export const pen = (c) => c.getContext('2d', { willReadFrequently: false });
export const copy = (c) => { const n = sheet(c.width, c.height); pen(n).drawImage(c, 0, 0); return n; };
export const fill = (w, h, colour) => { const c = sheet(w, h); if (colour) { pen(c).fillStyle = colour; pen(c).fillRect(0, 0, w, h); } return c; };
export const over = (to, op, from, x = 0, y = 0, a = 1) => { const g = pen(to); g.save(); g.globalCompositeOperation = op; g.globalAlpha = a; g.drawImage(from, x, y); g.restore(); return to; };
export const loadImg = (src) => new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => j(new Error('That picture could not be read')); i.src = src; });
const read = (blob) => new Promise((r, j) => { const f = new FileReader(); f.onload = () => r(f.result); f.onerror = () => j(new Error('That picture could not be read')); f.readAsDataURL(blob); });
/** Words as a layer. The editor and the recipe write them the same way, so a caption the deputy put there can be edited. */
export function drawWords(x, w, h, edge = '#000000') {
  const c = sheet(w, h); const g = pen(c); const size = Math.max(4, Math.min(1200, Number(x.size) || 48)); g.font = fontOf(x, size); g.textAlign = ['left', 'center', 'right'].includes(x.align) ? x.align : 'left'; g.direction = /[\u0590-\u08ff]/.test(x.s) ? 'rtl' : 'ltr'; g.textBaseline = 'top'; g.fillStyle = /^#[0-9a-f]{6}$/i.test(x.color) ? x.color : '#000000';
  if (x.shadow) { g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = size * 0.12; g.shadowOffsetY = size * 0.05; } String(x.s).split('\n').forEach((l, i) => { if (x.edge) { g.lineJoin = 'round'; g.lineWidth = size * 0.09; g.strokeStyle = edge; g.strokeText(l, x.x, x.y + i * size * 1.25); } g.fillText(l, x.x, x.y + i * size * 1.25); }); return c;
}
const fontOf = (x, size) => `${x.i ? 'italic ' : ''}${x.b ? '700 ' : ''}${size}px "${String(x.font || 'Segoe UI').replace(/[^\p{L}\p{N} -]/gu, '')}", "Segoe UI", Tahoma, sans-serif`;

async function opened(body) {
  const w = Math.max(1, Math.min(MOST, Math.round(Number(body.w)) || 1200)); const h = Math.max(1, Math.min(MOST, Math.round(Number(body.h)) || 800)); const D = { w, h, layers: [] };
  const bring = async (src) => { const c = sheet(w, h); pen(c).drawImage(await loadImg(src), 0, 0); return c; };
  for (const l of body.layers || []) { const { src, mask, colour, ...rest } = l; D.layers.push({ ...rest, c: okImage(src) ? await bring(src) : fill(w, h, /^#[0-9a-f]{6}$/i.test(colour || '') ? colour : null), mask: okImage(mask) ? await bring(mask) : null, plain: !okImage(src) }); } return D;
}
function flat(D) { const out = sheet(D.w, D.h); const g = pen(out); for (const l of D.layers) { if (l.on === false) continue; g.globalAlpha = Number(l.opacity ?? 1); g.globalCompositeOperation = l.blend || 'source-over'; g.drawImage(l.mask ? over(copy(l.c), 'destination-in', l.mask) : l.c, 0, 0); } return out; }
/** Another picture of theirs, as it looks, with anything still waiting to be done to it done. */
async function other(id) { const p = await api(`/api/papers/${id}`); const D = await opened(p.body || {}); for (const s of p.body?.todo || []) if (s.op !== 'collage') await DO[s.op]?.(D, s, []); return flat(D); }

const base = (D) => D.layers.filter((l) => !l.plain && !l.text).sort((a, b) => b.c.width * b.c.height - a.c.width * a.c.height)[0] || D.layers[0];
function remade(D, w, h, fn, k = 0) { for (const l of D.layers) { const go = (c) => { const n = sheet(w, h); const g = pen(n); g.imageSmoothingQuality = 'high'; fn(g, c); return n; }; if (l.text && k) { l.text = { ...l.text, x: l.text.x * k, y: l.text.y * k, size: l.text.size * k }; l.c = drawWords(l.text, w, h); } else { l.c = go(l.c); l.text = null; } if (l.mask) l.mask = go(l.mask); } D.w = Math.round(w); D.h = Math.round(h); }
const DO = {
  look(D, s) { const fn = px[s.name]; for (const l of D.layers) { if (l.text) continue; const g = pen(l.c); const im = g.getImageData(0, 0, D.w, D.h); fn(im, s.values || {}); const n = sheet(D.w, D.h); pen(n).putImageData(im, 0, 0); l.c = n; } },
  resize(D, s) { let k = s.scale || (s.w && s.h ? Math.min(s.w / D.w, s.h / D.h) : s.w ? s.w / D.w : s.h / D.h); k = Math.min(k, MOST / D.w, MOST / D.h); const w = Math.max(1, Math.round(D.w * k)); const h = Math.max(1, Math.round(D.h * k)); remade(D, w, h, (g, c) => g.drawImage(c, 0, 0, w, h), k); },
  crop(D, s) { let { x, y, w, h } = s; if (s.ratio) { w = Math.min(D.w, D.h * s.ratio); h = w / s.ratio; x = (D.w - w) / 2; y = (D.h - h) / 2; } x = Math.min(D.w - 1, x); y = Math.min(D.h - 1, y); w = Math.min(D.w - x, w); h = Math.min(D.h - y, h); remade(D, Math.round(w), Math.round(h), (g, c) => g.drawImage(c, -Math.round(x), -Math.round(y))); },
  rotate(D, s) { for (let i = 0; i < s.quarters; i++) { const { w, h } = D; remade(D, h, w, (g, c) => { g.translate(h / 2, w / 2); g.rotate(Math.PI / 2); g.drawImage(c, -w / 2, -h / 2); }); } },
  flip(D, s) { const { w, h } = D; remade(D, w, h, (g, c) => { g.translate(s.across ? w : 0, s.across ? 0 : h); g.scale(s.across ? -1 : 1, s.across ? 1 : -1); g.drawImage(c, 0, 0); }); },
  text(D, s) {
    const g = pen(sheet(1, 1)); const room = D.w * 0.9; let size = s.size || Math.max(14, Math.round(Math.min(D.w / 11, D.h / 7))); let lines = [];
    const broken = () => { g.font = fontOf({ b: true }, size); lines = s.s.split('\n').flatMap((l) => { const out = []; let cur = ''; for (const w of l.split(/\s+/)) { if (cur && g.measureText(`${cur} ${w}`).width > room) { out.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w; } out.push(cur); return out; }); return lines.length * size * 1.25 > D.h * 0.45 || lines.some((l) => g.measureText(l).width > room); }; while (broken() && size > 10) size = Math.floor(size * 0.9);
    const tall = lines.length * size * 1.25; const y = s.place === 'top' ? D.h * 0.05 : s.place === 'middle' ? (D.h - tall) / 2 : D.h * 0.95 - tall; const x = s.align === 'left' ? D.w * 0.05 : s.align === 'right' ? D.w * 0.95 : D.w / 2; const text = { s: lines.join('\n'), x: Math.round(x), y: Math.round(y), size, color: s.color, align: s.align, b: true, i: false, font: 'Segoe UI', shadow: true, edge: false }; D.layers.push({ name: s.s.slice(0, 40), text, c: drawWords(text, D.w, D.h) });
  },
  cutout(D, s, notes) {
    const l = base(D); const im = pen(l.c).getImageData(0, 0, D.w, D.h); const [r, b] = [D.w - 1, D.h - 1]; const bits = px.alike(im, [[0, 0], [r, 0], [0, b], [r, b], [r / 2, 0], [0, b / 2], [r, b / 2]], { spread: s.spread, touching: true }); let gone = 0; for (const x of bits) gone += x;
    // Corners of five colours are a scene and not a background; taking pieces out of it would only spoil it.
    if (gone < bits.length * 0.03 || gone > bits.length * 0.985) { notes.push('The background is not one plain colour, so I left it. The magic wand in the photo editor can take it out piece by piece.'); return; }
    const m = new ImageData(D.w, D.h); for (let i = 0; i < bits.length; i++) { m.data[i * 4] = m.data[i * 4 + 1] = m.data[i * 4 + 2] = 255; m.data[i * 4 + 3] = bits[i] ? 0 : 255; } px.blur(m, { size: 1 }); const mask = sheet(D.w, D.h); pen(mask).putImageData(m, 0, 0); l.mask = l.mask ? over(mask, 'destination-in', l.mask) : mask; D.layers = D.layers.filter((x) => !x.plain || x === l); if (s.bg) DO.background(D, { color: s.bg });
  },
  background(D, s) { D.layers = D.layers.filter((l) => !(l.plain && !l.text)); D.layers.unshift({ name: t('Background'), c: fill(D.w, D.h, s.color), plain: true, colour: s.color }); },
  frame(D, s) { const c = sheet(D.w, D.h); const g = pen(c); const w = Math.min(s.width, D.w / 3, D.h / 3); g.strokeStyle = s.color; g.lineWidth = w; g.strokeRect(w / 2, w / 2, D.w - w, D.h - w); D.layers.push({ name: t('Frame'), c }); },
  async picture(D, s) { const p = await other(s.id); const w = D.w * s.share; const h = (w * p.height) / p.width; const gap = D.w * 0.03; const x = s.place === 'middle' ? (D.w - w) / 2 : /left/.test(s.place) ? gap : D.w - w - gap; const y = s.place === 'middle' ? (D.h - h) / 2 : /top/.test(s.place) ? gap : D.h - h - gap; const c = sheet(D.w, D.h); const g = pen(c); g.imageSmoothingQuality = 'high'; g.drawImage(p, x, y, w, h); D.layers.push({ name: t('Picture'), c, opacity: s.opacity }); },
  async collage(D, s, notes) {
    const list = []; for (const id of s.ids) { try { list.push(await other(id)); } catch { notes.push('One of the pictures could not be read, so it is not there.'); } } if (!list.length) return; const band = s.title ? Math.round(D.w * 0.09) : 0; const at = arrange(list.map((c) => c.width / c.height), { w: D.w, gap: s.gap, layout: s.layout, top: band }); const k = Math.min(1, MOST / at.h);
    D.h = Math.round(at.h * k); D.w = Math.round(D.w * k); const c = fill(D.w, D.h, s.bg); const g = pen(c); g.imageSmoothingQuality = 'high'; g.scale(k, k); list.forEach((p, i) => { const b = at.boxes[i]; g.drawImage(p, b.x, b.y, b.w, b.h); }); D.layers = [{ name: t('Pictures'), c }]; if (s.title) { const n = parseInt(s.bg.slice(1), 16); const dark = ((n >> 16) + ((n >> 8) & 255) + (n & 255)) / 3 < 128; const text = { s: s.title, x: D.w / 2, y: Math.round(band * k * 0.3), size: Math.round(band * k * 0.5), color: dark ? '#ffffff' : '#0a1324', align: 'center', b: true }; D.layers.push({ name: s.title, text, c: drawWords(text, D.w, D.h) }); }
  },
};
/** A photograph is kept as a photograph; anything one can see through has to be a PNG. */
async function kept(c) { const { data } = pen(c).getImageData(0, 0, c.width, c.height); let solid = true; for (let i = 3; i < data.length; i += 4) if (data[i] !== 255) { solid = false; break; } return read(await new Promise((r) => c.toBlob(r, solid ? 'image/jpeg' : 'image/png', 0.92))); }

/** The recipe carried out on a body. → { body, notes } */
export async function play(body) {
  const D = await opened(body); const notes = []; for (const s of body.todo || []) if (DO[s.op]) await DO[s.op](D, s, notes);
  const layers = []; for (const l of D.layers) { const { c, mask, plain, ...rest } = l; layers.push({ ...rest, ...(plain && !l.mask && l.colour ? { colour: l.colour } : { src: await kept(c) }), ...(mask ? { mask: await kept(mask) } : {}) }); } return { body: { w: D.w, h: D.h, layers }, notes };
}
root.deskDoing ||= new Map();
/** Finish a picture on the server. Two windows asking at once is one piece of work. */
export function finish(id) {
  const doing = root.deskDoing; if (doing.has(id)) return doing.get(id);
  const work = (async () => { const p = await api(`/api/papers/${id}`); if (!p.body?.todo?.length || p.right === 'read') return { notes: [] }; const r = await play(p.body); try { await api(`/api/papers/${id}`, { method: 'POST', body: { version: p.version, title: p.title, body: r.body } }); } catch (e) { if (!/while you had it open/.test(e.message)) throw e; } return r; })();
  doing.set(id, work); const end = () => doing.delete(id); work.then(end, end); return work;
}
/** A small picture of a file, for a card. Kinds with nothing to show answer null. */
export async function preview(id, most = 420) {
  const p = await api(`/api/papers/${id}`); if (p.kind === 'vector') return /^\s*<svg/.test(p.body?.svg || '') ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(p.body.svg)}` : null; if (p.kind !== 'image') return null;
  const c = flat(await opened(p.body || {})); const k = Math.min(1, most / Math.max(c.width, c.height)); const s = sheet(c.width * k, c.height * k); const g = pen(s); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, s.width, s.height); return s.toDataURL('image/png');
}
