// Pictures. The server has no eyes and no brush: pixels are worked on in the
// console, by the photo editor's own code (public/os/retouch.js). What is
// written here is the recipe — checked, in order, kept inside the picture —
// and the first console page to see it carries it out and saves the result.
import { between, colour, line, list, refuse } from './kit.js';

export const LOOKS = { auto: [], light: ['light', 'contrast'], levels: ['black', 'mid', 'white'], hue: ['hue', 'sat', 'lit'], warmth: ['warm', 'tint'], grey: [], sepia: [], invert: [], blur: ['size'], sharpen: ['amount', 'size'], pixelate: ['size'], noise: ['amount'], vignette: ['amount'], poster: ['steps'], threshold: ['at'], edges: [] };
const PLACES = ['top', 'middle', 'bottom']; const SHAPES = { square: 1, portrait: 0.8, story: 9 / 16, wide: 16 / 9, landscape: 1.5, a4: 210 / 297 };
const px = (v, d) => (v == null ? d : Math.round(between(v, 1, 6000, d)));

const STEPS = {
  look(o) { const name = o.name || o.look; if (!Object.hasOwn(LOOKS, name)) refuse(`the looks are: ${Object.keys(LOOKS).join(', ')}`); const values = {}; for (const k of LOOKS[name]) { const v = o.values?.[k] ?? o[k]; if (v != null) values[k] = between(v, -300, 300, 0); } return { name, values }; },
  resize: (o) => (o.w || o.h ? { w: px(o.w, null), h: px(o.h, null) } : { scale: between(o.scale, 0.02, 10, null) ?? refuse('to what size? w, h or scale') }),
  crop: (o) => (o.w && o.h ? { x: Math.max(0, Math.round(Number(o.x) || 0)), y: Math.max(0, Math.round(Number(o.y) || 0)), w: px(o.w), h: px(o.h) } : { ratio: SHAPES[o.shape] || (/^\d+:\d+$/.test(o.shape || '') ? between(o.shape.split(':')[0] / o.shape.split(':')[1], 0.1, 10, 1) : refuse(`crop to: ${Object.keys(SHAPES).join(', ')}, 4:5, or x, y, w, h`)) }),
  rotate: (o) => ({ quarters: ((Math.round(between(o.turn ?? o.degrees, -360, 360, 90) / 90) % 4) + 4) % 4 }),
  flip: (o) => ({ across: !/down|vertical/.test(String(o.way || '')) }),
  text: (o) => ({ s: String(o.text || refuse('which words?')).slice(0, 600), place: PLACES.includes(o.place) ? o.place : 'bottom', size: o.size ? between(o.size, 6, 1200, null) : null, color: colour(o.color ?? o.colour, '#ffffff'), align: ['left', 'center', 'right'].includes(o.align) ? o.align : 'center' }),
  cutout: (o) => ({ spread: between(o.spread, 4, 120, 32), bg: colour(o.bg) }),
  background: (o) => ({ color: colour(o.color ?? o.colour) || refuse('which colour?') }),
  frame: (o) => ({ color: colour(o.color ?? o.colour, '#ffffff'), width: Math.round(between(o.width, 1, 600, 40)) }),
  picture: (o) => ({ id: Number(o.picture ?? o.id) || refuse('which picture?'), place: ['top-left', 'top-right', 'bottom-left', 'bottom-right', 'middle'].includes(o.place) ? o.place : 'bottom-right', share: between(o.share, 0.05, 1, 0.25), opacity: between(o.opacity, 0.05, 1, 1) }),
  collage: (o) => { const ids = [...new Set(list(o.pictures).map(Number))].filter(Boolean).slice(0, 36); if (!ids.length) refuse('which pictures?'); return { ids, layout: ['grid', 'row', 'column', 'feature'].includes(o.layout) ? o.layout : 'grid', gap: Math.round(between(o.gap, 0, 200, 20)), bg: colour(o.bg, '#ffffff'), whole: Boolean(o.whole), title: line(o.title, 120) }; },
};
export const PHOTO_OPS = Object.keys(STEPS);
/** Any look may be asked for by its own name: { op: 'grey' }. */
export const step = (o) => { const op = Object.hasOwn(LOOKS, o.op) ? 'look' : o.op; if (!Object.hasOwn(STEPS, op)) refuse(`to a picture I can: ${PHOTO_OPS.join(', ')}, rename`); return { op, ...STEPS[op](op === o.op ? o : { ...o, name: o.op }) }; };

export function make(spec = {}, { mine }) {
  const pictures = list(spec.pictures).map((x) => Number(typeof x === 'object' ? x?.id : x)); const steps = list(spec.ops).map(step);
  if (pictures.length) { for (const id of pictures) mine(id); const w = px(spec.w, 1600); const h = px(spec.h, spec.layout === 'row' ? 700 : spec.layout === 'column' ? 2000 : 1600); const c = step({ ...spec, op: 'collage', pictures }); return { body: { w, h, layers: [{ name: 'Background', colour: c.bg }], todo: [c, ...steps] } }; }
  const w = px(spec.w, 1200); const h = px(spec.h, 1200); return { body: { w, h, layers: [{ name: 'Background', colour: colour(spec.bg, '#ffffff') }], ...(steps.length ? { todo: steps } : {}) } };
}
export function change(body, op, { mine }) { const s = step(op); for (const id of [s.op === 'picture' ? s.id : null, ...(s.ids || [])]) if (id) mine(id); const todo = [...(body.todo || []), s]; if (todo.length > 60) refuse('that is a long recipe; open the picture so the first part of it can be done'); body.todo = todo; return {}; }
export const look = (b) => ({ size: `${b.w} × ${b.h}`, layers: (b.layers || []).map((l) => line(l.text?.s || l.name, 80)), waiting: (b.todo || []).map((s) => (s.op === 'look' ? s.name : s.op)), note: 'I cannot see what is in a picture; I know its name, its size and its layers' });
/** What a slide or a drawing shows of a picture: its layers, one on another. */
export const showing = (p) => ({ w: Number(p.body.w) || 1200, h: Number(p.body.h) || 800, title: p.title, srcs: (p.body.layers || []).filter((l) => l.on !== false && l.src).map((l) => l.src) });
