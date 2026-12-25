// What every one of the deputy's hands needs.
export const refuse = (m, status = 400) => { const e = new Error(m); e.status = status; throw e; };
export const isRtl = (s) => /[\u0590-\u08ff]/.test(String(s ?? ''));
export const line = (s, most = 300) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, most);
export const xesc = (s) => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const between = (v, lo, hi, otherwise) => { const n = Number(v); return v == null || v === '' || !Number.isFinite(n) ? otherwise : Math.min(hi, Math.max(lo, n)); };
export const okImage = (s) => typeof s === 'string' && /^data:image\/(png|jpeg|gif|webp|bmp);base64,[A-Za-z0-9+/=]+$/.test(s);
const NAMED = { black: '#0a1324', white: '#ffffff', red: '#bd2639', green: '#1f7a4d', blue: '#0a6a93', yellow: '#fff3a3', orange: '#e0762b', purple: '#6a4bb0', grey: '#8a94a6', gray: '#8a94a6', pink: '#e58aa5', brown: '#7a4a24', navy: '#16224a', gold: '#c9982f', اسود: '#0a1324', ابيض: '#ffffff', احمر: '#bd2639', اخضر: '#1f7a4d', ازرق: '#0a6a93', اصفر: '#fff3a3', برتقالي: '#e0762b', بنفسجي: '#6a4bb0', رمادي: '#8a94a6', وردي: '#e58aa5', بني: '#7a4a24', كحلي: '#16224a', ذهبي: '#c9982f' };
/** A colour by code or by name; what is neither is left to the caller. */
export const colour = (s, otherwise = null) => { const v = String(s ?? '').trim().toLowerCase(); if (/^#[0-9a-f]{6}$/.test(v)) return v; if (/^#[0-9a-f]{3}$/.test(v)) return `#${[...v.slice(1)].map((c) => c + c).join('')}`; return NAMED[v.replace(/[أإآ]/g, 'ا').replace(/^ال/, '')] || otherwise; };
export const list = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]);
