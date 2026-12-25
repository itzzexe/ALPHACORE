// Documents and slides, from plain writing. A document is HTML the Writer
// cleans again when it opens (public/lib/clean.js); here it is only ever built
// from escaped words, so nothing a model writes becomes markup it did not mean.
import { between, colour, isRtl, line, list, refuse, xesc } from './kit.js';

// ---------------------------------------------------------------- documents --

const link = (u) => (/^(https?:|mailto:)/i.test(u) ? u : '#');
const inline = (s) => xesc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^\w*])\*([^*\s][^*]*?)\*(?![\w*])/g, '$1<i>$2</i>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, t, u) => `<a href="${link(u)}">${t}</a>`);
const cellsOf = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
/** Lines with #, -, 1., >, | and --- as people already write them. The first # is the document's title. */
export function toHtml(text, { titled = true } = {}) {
  const lines = String(text ?? '').replace(/\r/g, '').slice(0, 400_000).split('\n'); let h = ''; let open = ''; let title = titled; const shut = () => { if (open) h += `</li></${open}>`; open = ''; };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]; let m;
    if ((m = /^\s{0,3}(#{1,4})\s+(.*)/.exec(l))) { shut(); const n = Math.min(3, m[1].length); h += n === 1 && title ? `<h1 class="title">${inline(m[2])}</h1>` : `<h${n}>${inline(m[2])}</h${n}>`; if (n === 1) title = false; } else if ((m = /^\s*(?:[-*•]|(\d+)[.)])\s+(.*)/.exec(l))) { const tag = m[1] ? 'ol' : 'ul'; if (open !== tag) { shut(); h += `<${tag}>`; open = tag; } else h += '</li>'; h += `<li>${inline(m[2])}`; } else if (/^\s*\|.*\|\s*$/.test(l)) {
      shut(); const rows = []; for (; i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i]); i++) if (!/^[\s|:-]+$/.test(lines[i])) rows.push(cellsOf(lines[i])); i--; h += `<table><tbody>${rows.map((r, k) => `<tr>${r.map((c) => `<td>${k ? inline(c) : `<b>${inline(c)}</b>`}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    } else if (/^\s*(-{3,}|\*{3,})\s*$/.test(l)) { shut(); h += '<hr>'; } else if ((m = /^\s*>\s?(.*)/.exec(l))) { shut(); h += `<blockquote>${inline(m[1])}</blockquote>`; } else if (!l.trim()) shut(); else { shut(); h += `<p>${inline(l.trim())}</p>`; }
  }
  shut(); return h;
}
const HEAD = /<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1>/gi;
const entity = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&nbsp;': ' ', '&#39;': "'" };
const bare = (h) => String(h).replace(/<[^>]+>/g, '').replace(/&(amp|lt|gt|quot|nbsp|#39);/g, (m) => entity[m]).trim();
/** Back to the writing it could have come from, for reading. Pictures are named, not shown. */
export function toText(html) {
  return bare(String(html || '').replace(/<img[^>]*?(?:alt="([^"]*)")?[^>]*>/gi, (_m, a) => ` [picture${a ? `: ${a}` : ''}] `).replace(/<h([1-3])[^>]*>/gi, (_m, n) => `\n${'#'.repeat(n)} `).replace(/<li[^>]*>/gi, '\n- ').replace(/<\/t[dh]>/gi, ' | ').replace(/<\/?(p|div|tr|table|ul|ol|blockquote|pre|h[1-3]|hr)[^>]*>/gi, '\n').replace(/<br\s*\/?>/gi, '\n')).replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n');
}
const sectionAt = (html, want) => {
  const all = [...html.matchAll(HEAD)]; const w = line(want).toLowerCase(); const i = all.findIndex((m) => bare(m[2]).toLowerCase() === w) >= 0 ? all.findIndex((m) => bare(m[2]).toLowerCase() === w) : all.findIndex((m) => bare(m[2]).toLowerCase().includes(w));
  if (i < 0) refuse(`there is no heading "${want}"; there are: ${all.map((m) => bare(m[2])).join(' / ') || 'none'}`); const level = Number(all[i][1]); const next = all.slice(i + 1).find((m) => Number(m[1]) <= level);
  return { start: all[i].index, body: all[i].index + all[i][0].length, end: next ? next.index : html.length };
};
/** Words are changed where words are: between the tags, never inside one. */
const swapWords = (html, find, put) => { let n = 0; const a = xesc(find); const out = html.split(/(<[^>]*>)/).map((p) => (p.startsWith('<') ? p : p.split(a).map((x, i) => { if (i) n++; return x; }).join(xesc(put)))).join(''); return { out, n }; };

const DOC = {
  append(d, o) { d.html = `${d.html.replace(/(<p><br><\/p>\s*)+$/, '')}${toHtml(o.text || refuse('add what?'), { titled: false })}`; return {}; },
  insert(d, o) { const s = sectionAt(d.html, o.after || refuse('after which heading?')); d.html = d.html.slice(0, s.end) + toHtml(o.text, { titled: false }) + d.html.slice(s.end); return {}; },
  section(d, o) { const s = sectionAt(d.html, o.heading || refuse('which heading?')); d.html = d.html.slice(0, s.body) + toHtml(o.text ?? '', { titled: false }) + d.html.slice(s.end); return {}; },
  drop(d, o) { const s = sectionAt(d.html, o.heading || refuse('which heading?')); d.html = d.html.slice(0, s.start) + d.html.slice(s.end); return {}; },
  replace(d, o) { const { out, n } = swapWords(d.html, String(o.find || '') || refuse('replace what?'), o.with ?? ''); if (!n) refuse(`"${o.find}" is not in this document in one piece`); d.html = out; return { n }; },
  rewrite(d, o) { d.html = toHtml(o.text || refuse('with what?')); d.rtl = isRtl(o.text.slice(0, 600)); return {}; },
};
export const DOC_OPS = Object.keys(DOC);
const DOCS = {
  letter: (ar, on) => (ar ? `${on}\n\nالسيد / السيدة [ ] المحترم،\n\n**الموضوع:** [TITLE]\n\nتحية طيبة وبعد،\n\n[ ]\n\nمع التقدير،\n\n[NAME]` : `${on}\n\nDear [ ],\n\n**Subject:** [TITLE]\n\n[ ]\n\nWith respect,\n\n[NAME]`),
  report: (ar, on) => (ar ? `# [TITLE]\n${on} — [NAME]\n## الخلاصة\n[ ]\n## ما وجدناه\n- [ ]\n## ما نوصي به\n- [ ]` : `# [TITLE]\n${on} — [NAME]\n## Summary\n[ ]\n## What we found\n- [ ]\n## What we recommend\n- [ ]`),
  minutes: (ar, on) => (ar ? `# [TITLE]\n${on}\n## الحضور\n- [ ]\n## القرارات\n- [ ]\n## المهام\n| المهمة | المسؤول | الموعد |\n| [ ] | [ ] | [ ] |` : `# [TITLE]\n${on}\n## Present\n- [ ]\n## Decisions\n- [ ]\n## Tasks\n| Task | Who | By when |\n| [ ] | [ ] | [ ] |`),
  offer: (ar, on) => (ar ? `# [TITLE]\n${on} — [NAME]\n## ما سنقدمه\n[ ]\n## السعر\n| البند | الكمية | السعر | الإجمالي |\n| [ ] | [ ] | [ ] | [ ] |\n## الشروط\n- [ ]` : `# [TITLE]\n${on} — [NAME]\n## What we will do\n[ ]\n## Price\n| Item | Quantity | Price | Total |\n| [ ] | [ ] | [ ] | [ ] |\n## Terms\n- [ ]`),
  plan: (ar, on) => (ar ? `# [TITLE]\n${on} — [NAME]\n## الهدف\n[ ]\n## الخطوات\n1. [ ]\n2. [ ]\n3. [ ]\n## المخاطر\n- [ ]` : `# [TITLE]\n${on} — [NAME]\n## The goal\n[ ]\n## Steps\n1. [ ]\n2. [ ]\n3. [ ]\n## Risks\n- [ ]`),
};
export const DOC_KINDS = Object.keys(DOCS);
export function makeDoc(spec = {}, { ar = false, by = '', on = '', title = '' } = {}) {
  let text = spec.text ?? spec.markdown ?? spec.body; const gaps = text == null; if (gaps) text = (DOCS[spec.template || 'report'] || refuse(`a document starts from: ${DOC_KINDS.join(', ')}`))(ar, on).replaceAll('[TITLE]', () => title || '[ ]').replaceAll('[NAME]', () => by || '[ ]');
  const s = String(text); return { body: { html: toHtml(s) || '<p><br></p>', rtl: spec.rtl ?? (isRtl(s.slice(0, 600)) || (ar && !s.trim())) }, title: line(/^\s*#\s+(.+)$/m.exec(s)?.[1]?.replace(/[*`]/g, ''), 120) || null, gaps };
}
export function changeDoc(body, op) { body.html ||= ''; if (!Object.hasOwn(DOC, op.op)) refuse(`in a document I can: ${DOC_OPS.join(', ')}, rename`); return DOC[op.op](body, op); }
export function lookDoc(body) { const text = toText(body.html); return { headings: [...String(body.html || '').matchAll(HEAD)].map((m) => bare(m[2])), words: text.split(/\s+/).filter(Boolean).length, text: text.length > 9000 ? `${text.slice(0, 9000)}\n… (${text.length - 9000} letters more)` : text }; }

// ------------------------------------------------------------------- slides --

const W = 1280;
export const LOOKS = { Paper: ['#ffffff', '#0a1324', '#0a6a93'], Night: ['#070c18', '#e7eefb', '#4fe3ff'], Sand: ['#f3e9da', '#2c1f14', '#b4541c'], Forest: ['#0e2a22', '#eaf5ee', '#f2b84b'], Ink: ['#16224a', '#f4f6fb', '#ffb547'], Rose: ['#fbeff0', '#32131b', '#bd2639'] };
const lookOf = (s) => Object.keys(LOOKS).find((k) => k.toLowerCase() === String(s || '').toLowerCase());
/** Words that do not fit are made smaller rather than cut: the box is measured by eye, one letter as half its size. */
const fit = (text, w, h, size, least = 14) => { let s = size; const rows = (z) => String(text).split('\n').reduce((n, l) => n + Math.max(1, Math.ceil((l.length * z * 0.52) / w)), 0); while (s > least && rows(s) * s * 1.35 > h) s -= 2; return s; };
const points = (v) => (Array.isArray(v) ? v : String(v ?? '').split('\n')).map((x) => String(x).replace(/^\s*[-*•]\s*/, '').trim()).filter(Boolean).slice(0, 14).join('\n');

function slide(s, look, rtl, picture) {
  const [, ink, accent] = LOOKS[look]; const ground = LOOKS[look][0]; const els = [];
  const T = (role, x, y, w, h, text, size, o = {}) => { const t = String(text ?? '').slice(0, 4000); if (t.trim()) els.push({ type: 'text', role, x, y, w, h, rot: 0, text: t, size: fit(t, w, h, size), align: rtl ? 'right' : 'left', valign: 'top', color: ink, ...o }); };
  const B = (x, y, w, h, fill) => els.push({ type: 'shape', shape: 'rect', x, y, w, h, rot: 0, fill, text: '' });
  const pic = (id, x, y, w, h) => { const p = picture(id); if (!p) return; const k = Math.min(w / p.w, h / p.h); const pw = Math.round(p.w * k); const ph = Math.round(p.h * k); for (const src of p.srcs) els.push({ type: 'image', role: 'picture', x: Math.round(x + (w - pw) / 2), y: Math.round(y + (h - ph) / 2), w: pw, h: ph, rot: 0, src, alt: p.title }); };
  const pics = list(s.pictures ?? s.picture).slice(0, 6); const body = points(s.points ?? s.text); const kind = ['title', 'points', 'two', 'section', 'figure', 'picture', 'table', 'quote'].includes(s.layout) ? s.layout : s.table ? 'table' : s.figure ? 'figure' : s.left || s.right ? 'two' : pics.length && !body ? 'picture' : body ? 'points' : 'section';
  const head = () => { T('title', 80, 60, 1120, 90, s.title, 48, { b: true, valign: 'middle' }); if (s.title) B(80, 158, 90, 6, accent); };
  if (kind === 'title') { B(96, 300, 12, 180, accent); T('title', 140, 236, 1000, 182, s.title, 72, { b: true, valign: 'bottom' }); T('body', 140, 430, 1000, 90, s.subtitle ?? points(s.text), 28); } else if (kind === 'section') { B(0, 0, 400, 720, accent); T('title', 460, 230, 740, 240, s.title, 64, { b: true, valign: 'middle' }); T('body', 460, 480, 740, 120, s.subtitle ?? body, 24); } else if (kind === 'figure') { T('title', 80, 60, 1120, 80, s.figure ? s.title : '', 34, { align: 'center', valign: 'middle' }); T('figure', 80, 170, 1120, 260, s.figure ?? s.title, 220, { b: true, color: accent, align: 'center', valign: 'middle' }); T('body', 200, 460, 880, 140, s.caption ?? s.text ?? s.subtitle, 30, { align: 'center' }); } else if (kind === 'quote') { T('body', 140, 160, 1000, 320, s.text ?? s.title, 44, { i: true, valign: 'middle' }); T('title', 140, 510, 1000, 60, s.by ?? s.subtitle, 26, { color: accent }); } else if (kind === 'two') { head(); T('left', 80, 200, 540, 440, points(s.left), 26, { bullets: true }); if (pics.length) pic(pics[0], 660, 200, 540, 440); else T('right', 660, 200, 540, 440, points(s.right), 26, { bullets: true }); } else if (kind === 'picture') { head(); const n = pics.length; const top = s.title ? 190 : 60; const high = 660 - top; const across = n > 4 ? 3 : n > 1 ? 2 : 1; const down = Math.ceil(n / across); const w = (1120 - (across - 1) * 24) / across; const h = (high - (down - 1) * 24 - (s.caption ? 50 : 0)) / down; pics.forEach((p, i) => pic(p, 80 + (i % across) * (w + 24), top + Math.floor(i / across) * (h + 24), w, h)); T('body', 80, 640, 1120, 50, s.caption, 22, { align: 'center' }); } else if (kind === 'table') {
    head(); const rows = list(s.table).filter(Array.isArray).slice(0, 10); const n = Math.max(1, ...rows.map((r) => Math.min(6, r.length))); const w = 1120 / n; const h = Math.min(56, 440 / Math.max(1, rows.length)); rows.forEach((r, i) => { if (!i) B(80, 200, 1120, h, accent); r.slice(0, 6).forEach((c, j) => T('cell', 80 + j * w + 8, 200 + i * h, w - 16, h, line(c, 120), 22, { valign: 'middle', b: !i, color: i ? ink : ground })); });
  } else { head(); T('body', 80, 200, pics.length ? 600 : 1120, 440, body, 30, { bullets: true }); if (pics.length) pic(pics[0], 720, 180, 480, 470); }
  const colourBehind = colour(s.bg); return { bg: colourBehind || ground, notes: String(s.notes ?? '').slice(0, 4000), els: rtl ? els.map((e) => ({ ...e, x: W - e.x - e.w })) : els };
}
const roomFor = (d, n = 1) => { if (d.slides.length + n > 120) refuse('a hundred and twenty slides is enough for anybody'); };
const at = (d, n) => { const i = Number(n) - 1; return d.slides[i] ? i : refuse(`there is no slide ${n}; there are ${d.slides.length}`); };
const role = (s, r) => s.els.find((e) => e.role === r) || (r === 'title' ? s.els.filter((e) => e.type === 'text').sort((a, b) => a.y - b.y || b.size - a.size)[0] : r === 'body' ? s.els.filter((e) => e.type === 'text').sort((a, b) => b.w * b.h - a.w * a.h)[0] : null);
const isRight = (d) => isRtl(d.slides.map((s) => s.els.map((e) => e.text || '').join(' ')).join(' ').slice(0, 2000));

const DECK = {
  add(d, o, picture) { const given = list(o.slides ?? (o.title || o.points ? o : null)); if (!given.length) refuse('add which slides?'); roomFor(d, given.length); const look = lookOf(d.look) || 'Paper'; const rtl = isRtl(JSON.stringify(given)) || (!/[a-z]{4}/i.test(JSON.stringify(given).replace(/"\w+":/g, '')) && isRight(d)); d.slides.splice(o.at ? Math.min(d.slides.length, Math.max(0, Number(o.at) - 1)) : d.slides.length, 0, ...given.map((s) => slide(typeof s === 'string' ? { title: s } : s, look, rtl, picture))); return { n: given.length }; },
  slide(d, o, picture) { const i = at(d, o.slide ?? o.n); const s = d.slides[i]; if (o.layout || o.left || o.right || o.table || o.picture || o.pictures || o.figure) { const next = slide({ title: role(s, 'title')?.text, notes: s.notes, ...o }, lookOf(d.look) || 'Paper', isRtl(JSON.stringify(o)) || isRight(d), picture); d.slides[i] = next; return {}; } if (o.title != null) { const e = role(s, 'title') || refuse('that slide has no title'); e.text = String(o.title).slice(0, 400); e.size = fit(e.text, e.w, e.h, Math.max(e.size, 40)); } if (o.points != null || o.text != null) { const e = role(s, 'body') || refuse('that slide has nowhere for words; give it a layout'); e.text = points(o.points ?? o.text); e.size = fit(e.text, e.w, e.h, 30); } if (o.notes != null) s.notes = String(o.notes).slice(0, 4000); if (colour(o.bg)) s.bg = colour(o.bg); return {}; },
  drop(d, o) { const which = [...new Set(list(o.slides ?? o.slide).map((n) => at(d, n)))].sort((a, b) => b - a); if (which.length >= d.slides.length) refuse('a presentation keeps at least one slide'); for (const i of which) d.slides.splice(i, 1); return { n: which.length }; },
  move(d, o) { const [s] = d.slides.splice(at(d, o.slide), 1); d.slides.splice(Math.round(between(o.to, 1, d.slides.length + 1, 1)) - 1, 0, s); return {}; },
  look(d, o) { const to = lookOf(o.look) || refuse(`the looks are: ${Object.keys(LOOKS).join(', ')}`); const from = LOOKS[lookOf(d.look)]; const next = LOOKS[to]; const swap = (c) => { const i = from ? from.indexOf(c) : -1; return i >= 0 ? next[i] : c; }; for (const s of d.slides) { s.bg = from ? swap(s.bg) : next[0]; for (const e of s.els) { if (e.color) e.color = from ? swap(e.color) : next[1]; if (e.fill) e.fill = swap(e.fill); } } d.look = to; return { name: to }; },
  replace(d, o) { const f = String(o.find || '') || refuse('replace what?'); let n = 0; for (const s of d.slides) { for (const e of s.els) if (e.text?.includes(f)) { e.text = e.text.split(f).join(String(o.with ?? '')); n++; } if (s.notes?.includes(f)) { s.notes = s.notes.split(f).join(String(o.with ?? '')); n++; } } return n ? { n } : refuse(`"${f}" is not in these slides`); },
};
export const DECK_OPS = Object.keys(DECK);
export function makeDeck(spec = {}, { ar = false, title = '', by = '', picture = () => null } = {}) {
  let slides = list(spec.slides).map((s) => (typeof s === 'string' ? { title: s } : s)).filter((s) => s && typeof s === 'object').slice(0, 120); const gaps = !slides.length;
  if (gaps) slides = [{ layout: 'title', title: title || (ar ? 'العنوان' : 'Title'), subtitle: by }, ...(ar ? ['لماذا الآن', 'ما الذي نقترحه', 'الأرقام', 'الخطوة التالية'] : ['Why now', 'What we propose', 'The figures', 'What comes next']).map((t) => ({ layout: 'points', title: t, points: ['[ ]', '[ ]', '[ ]'] }))];
  const words = JSON.stringify(slides).replace(/"\w+":/g, ''); const rtl = spec.rtl ?? isRtl(words); const look = lookOf(spec.look) || 'Paper'; if (!slides[0].layout && !slides[0].points && !slides[0].text && !slides[0].pictures && !slides[0].picture) slides[0] = { layout: 'title', ...slides[0] };
  return { body: { look, slides: slides.map((s) => slide(s, look, rtl, picture)) }, title: line(slides[0].title, 120) || null, gaps };
}
export function changeDeck(body, op, picture) { body.slides ||= []; if (!Object.hasOwn(DECK, op.op)) refuse(`in slides I can: ${DECK_OPS.join(', ')}, rename`); return DECK[op.op](body, op, picture); }
export const lookDeck = (d) => ({ look: d.look || '', slides: (d.slides || []).slice(0, 60).map((s, i) => ({ slide: i + 1, words: s.els.filter((e) => e.text).map((e) => `${e.role ? `${e.role}: ` : ''}${e.text.slice(0, 400)}`), pictures: s.els.filter((e) => e.type === 'image').length || undefined, notes: s.notes ? s.notes.slice(0, 300) : undefined })) });
