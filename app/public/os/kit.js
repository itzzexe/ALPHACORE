// What the programs on the desk share: a page that fills its window, the look
// of a menu and a dialog, picking and saving files, and the whole life of a
// paper — opened, kept as you go, shared, gone back in, thrown away.
import { $, esc, toast, view } from '/core/dom.js';
import { api } from '/services/api.js';
import { hashParam, ago } from '/components/ui.js';
import { currentUser } from '/state/session.js';
import { t, lang } from '/i18n.js';
import { framed, hear } from './bus.js';

const P = {
  new: 'M12 5v14M5 12h14', open: 'M3 7h6l2 2h10v10H3z', save: 'M12 4v11M7 10l5 5 5-5M4 20h16', share: 'M16 8a3 3 0 1 0-3-3M6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M16 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6M8.6 10.6l5-3.6M8.6 13.6l5 3.8', history: 'M4 12a8 8 0 1 0 3-6.2M4 4v4h4M12 8v5l3 2', more: 'M5 12h.01M12 12h.01M19 12h.01', bin: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3', print: 'M7 9V4h10v5M7 17H4v-7h16v7h-3M7 14h10v6H7z',
  bold: 'M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z', italic: 'M10 5h7M7 19h7M14 5l-4 14', under: 'M7 4v7a5 5 0 0 0 10 0V4M5 20h14', strike: 'M4 12h16M16 7.5C15.5 5.8 14 5 12 5c-2.4 0-4 1.2-4 3.2 0 4 8.5 3 8.5 7.4 0 2.2-1.9 3.4-4.5 3.4-2.4 0-4.2-1-4.6-3', left: 'M4 6h16M4 11h10M4 16h16M4 21h8', center: 'M4 6h16M7 11h10M4 16h16M8 21h8', right: 'M4 6h16M10 11h10M4 16h16M12 21h8', full: 'M4 6h16M4 11h16M4 16h16M4 21h16', ul: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01', ol: 'M10 6h10M10 12h10M10 18h10M4 4.5L5.5 4v4M4 11h2.5L4 14h2.5M4 17h2.5v3H4', indent: 'M4 5h16M11 10h9M11 15h9M4 20h16M4 9l4 3.5L4 16', outdent: 'M4 5h16M11 10h9M11 15h9M4 20h16M8 9l-4 3.5L8 16', link: 'M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 6 6l1-1', image: 'M4 5h16v14H4zM4 16l5-5 5 5 2-2 4 4M15 9.5h.01', table: 'M4 5h16v14H4zM4 10h16M4 14.5h16M10 5v14', rule: 'M4 12h16', pagebreak: 'M6 3v6h12V3M6 21v-6h12v6M3 12h2M8 12h2M13 12h2M18 12h2', find: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M20 20l-4-4', spark: 'M12 3l2 6.5 6.5 2.5-6.5 2.5-2 6.5-2-6.5L3.5 12 10 9.5z', rtl: 'M9 4h9M13 4v11M17 4v11M9 4a3.5 3.5 0 0 0 0 7h4M7 17l-3 2.5L7 22M4 19.5h15', clear: 'M6 5h12M12 5l-2 14M4 21L20 9', sum: 'M17 5H7l6 7-6 7h10', chart: 'M4 20h16M7 16v-5M12 16V6M17 16V9', filter: 'M4 5h16l-6 8v6l-4-2v-4z', sortup: 'M7 20V5M3.5 8.5L7 5l3.5 3.5M13 7h4M13 12h6M13 17h8', sortdown: 'M7 4v15M3.5 15.5L7 19l3.5-3.5M13 7h8M13 12h6M13 17h4', play: 'M7 4l13 8-13 8z', text: 'M5 6V4h14v2M12 4v16M9 20h6', shape: 'M4 4h10v10H4zM20 15a5 5 0 1 1-10 0 5 5 0 0 1 10 0', dup: 'M8 8h12v12H8zM16 8V4H4v12h4', up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', front: 'M8 8h12v12H8zM4 16V4h12', back: 'M4 4h12v12H4zM20 8v12H8',
  move: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3', marquee: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4', lasso: 'M12 5c5 0 8 2 8 5s-3 5-8 5-8-2-8-5 3-5 8-5M7 14c-2 1-2 3 0 4s1 3-1 3', wand: 'M5 19L15 9M17 3v4M15 5h4M20 11v3M18.5 12.5h3M10 4v2M9 5h2', crop: 'M7 2v15h15M2 7h15v15', brush: 'M20 4c-4 1-9 6-11 10l2 2c4-2 9-7 9-12zM8 15c-3 0-3 3-5 5 3 1 7 0 7-3', eraser: 'M8 20l-4-4L14 6l6 6-8 8zM9 11l6 6M8 20h12', bucket: 'M10 3l9 9-7 7-8-8zM4 12h15M20 15c1.5 2 2 3 2 4a2 2 0 0 1-4 0c0-1 .5-2 2-4', gradient: 'M4 5h16v14H4zM8 5v14M11 5v14M13 8v2M13 13v2M16 6v2M16 11v2M16 16v2', dropper: 'M14 6l4 4M12 8l4 4M13 9L5 17v2h2l8-8M15 5a2.8 2.8 0 0 1 4 4l-2 2-4-4z', stamp: 'M9 14c1-3-1-4-1-7a4 4 0 0 1 8 0c0 3-2 4-1 7M5 14h14v3H5zM5 21h14', blur: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z', pointer: 'M5 3l14 8-6 2-2 6z', pen: 'M12 3l5 9-3 7h-4l-3-7zM12 3v9M9 21h6', pencil: 'M4 20l1-4L16 5l3 3L8 19z', line: 'M5 19L19 5', ellipse: 'M12 19a8 7 0 1 0 0-14 8 7 0 0 0 0 14', poly: 'M12 3l8 5v8l-8 5-8-5V8z', star: 'M12 3l2.7 5.9 6.3.7-4.7 4.3 1.3 6.3L12 17l-5.6 3.2 1.3-6.3L3 9.6l6.3-.7z', node: 'M4 18C8 4 16 4 20 18M9 5h6v4H9zM2 16h4v4H2zM18 16h4v4h-4z', group: 'M4 4h7v7H4zM13 13h7v7h-7zM13 4h7M20 4v7M4 13v7h7', eye: 'M3 12c3-5 6-7 9-7s6 2 9 7c-3 5-6 7-9 7s-6-2-9-7M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6', noeye: 'M3 12c3-5 6-7 9-7s6 2 9 7M5 19L19 5', lock: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3', mask: 'M4 5h16v14H4zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8', tune: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9V5M9 19v-4', flip: 'M12 3v18M9 7L3 17h6zM15 7l6 10h-6z', turn: 'M20 12a8 8 0 1 1-3-6.2M20 4v4h-4',
  back2: 'M15 6l-6 6 6 6', fwd: 'M9 6l6 6-6 6', reload: 'M20 12a8 8 0 1 1-2.5-5.8M20 4v5h-5', close: 'M6 6l12 12M18 6L6 18', mark: 'M6 4h12v17l-6-4-6 4z', phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1', video: 'M3 7h12v10H3zM15 10l6-3v10l-6-3', mic: 'M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3M6 12a6 6 0 0 0 12 0M12 18v3', nomic: 'M4 4l16 16M9 9v3a3 3 0 0 0 4.5 2.6M15 11V6a3 3 0 0 0-5.8-1M6 12a6 6 0 0 0 9 5.2M12 18v3', novideo: 'M4 4l16 16M3 7h2M10 7h5v5M15 14l6 3V7l-6 3M3 7v10h12', screen: 'M3 5h18v11H3zM9 20h6M12 16v4', hand: 'M7 13V7a1.5 1.5 0 0 1 3 0v4V5a1.5 1.5 0 0 1 3 0v6V6a1.5 1.5 0 0 1 3 0v6V9a1.5 1.5 0 0 1 3 0v6a6 6 0 0 1-6 6c-4 0-5-2-8-7a1.5 1.5 0 0 1 2.5-1.5z', chat: 'M4 5h16v11H9l-5 4z', rec: 'M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12', people: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M3 20c0-4 3-6 6-6s6 2 6 6M16 5.5a3 3 0 0 1 0 5.5M18 20c0-3-1-4.5-2.5-5.5', hang: 'M3 14c5-5 13-5 18 0l-2.5 3-4-1.5V13a10 10 0 0 0-5 0v2.5l-4 1.5z',
  inbox: 'M4 5h16v14H4zM4 13h5l1 2h4l1-2h5', starred: 'M12 3l2.7 5.9 6.3.7-4.7 4.3 1.3 6.3L12 17l-5.6 3.2 1.3-6.3L3 9.6l6.3-.7z', sent: 'M4 12L20 4l-5 16-4-6z', drafts: 'M4 20l1-4L16 5l3 3L8 19z', archive: 'M4 5h16v4H4zM5 9v10h14V9M10 13h4', reply: 'M9 7L4 12l5 5M4 12h9a7 7 0 0 1 7 7', forward: 'M15 7l5 5-5 5M20 12h-9a7 7 0 0 0-7 7', clip: 'M19 11l-8 8a5 5 0 0 1-7-7l8-8a3.5 3.5 0 0 1 5 5l-8 8a2 2 0 0 1-3-3l7-7', bell: 'M6 16V10a6 6 0 0 1 12 0v6l2 2H4zM10 21h4', gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2', grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', windows: 'M3 5h11v9H3zM10 14v5h11v-9h-7', sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19',
};
export const ico = (n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${P[n] || P.more}"/></svg>`;
export const ib = (id, icon, label, extra = '') => `<button type="button" class="ib" data-do="${id}" title="${esc(t(label))}" aria-label="${esc(t(label))}" ${extra}>${ico(icon)}</button>`;
export const say = (s) => esc(t(s));
export const rtl = () => lang === 'ar';
/** Digits stay Latin in both languages, as they do on every other page. */
export const fmt = (d, o) => new Date(d).toLocaleString(rtl() ? 'ar-IQ-u-nu-latn-hc-h23' : 'en-GB', o);

/** Put a program on the page. It fills the window it is in, whatever is above it. */
export function mount(html, cls = '', { keys = true } = {}) {
  view.innerHTML = `<div class="app ${cls}" data-no-i18n${keys ? ' data-keys' : ''}>${html}</div>`;
  const el = view.firstElementChild; const main = view.closest('.sx-main');
  // What stands above it fills in late and wraps on a phone, so it is measured again whenever it changes.
  const fit = () => { if (!el.isConnected) { seen.disconnect(); return; } el.style.setProperty('--app-top', `${Math.max(0, Math.round(view.getBoundingClientRect().top + main.scrollTop + window.scrollY))}px`); };
  const seen = new ResizeObserver(fit); if (!framed) { for (const x of main.querySelectorAll('.sx-top, .sx-duty')) seen.observe(x); fit(); }
  return el;
}
export const post = (p, body = {}) => api(p, { method: 'POST', body });
/** Say what went wrong and carry on. */
export const attempt = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { toast(t(e.message), true); return undefined; } };

export function pickFiles(accept = '', multiple = false) {
  return new Promise((r) => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = multiple; i.addEventListener('change', () => r([...i.files])); i.addEventListener('cancel', () => r([])); i.click(); });
}
export const asDataUrl = (blob) => new Promise((r, j) => { const f = new FileReader(); f.onload = () => r(f.result); f.onerror = () => j(new Error(t('That file could not be read'))); f.readAsDataURL(blob); });
export function saveAs(name, data, mime = 'application/octet-stream') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: mime })); a.download = name.replace(/[\\/:*?"<>|]/g, ' ').trim() || 'file'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
/** A picture no larger than it needs to be, as something a file here can carry. */
export async function takeImage(file, most = 1600) {
  const bmp = await createImageBitmap(file).catch(() => { throw new Error('That picture could not be read'); });
  const k = Math.min(1, most / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k)); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const lossy = file.type === 'image/jpeg'; return { src: c.toDataURL(lossy ? 'image/jpeg' : 'image/png', 0.88), w: c.width, h: c.height };
}
export const pickImage = async (most) => { const [f] = await pickFiles('image/*'); return f ? takeImage(f, most) : null; };

/** Resolves with the form's values, or null when it was closed. */
export function ask({ title, body, ok = 'OK', danger = false, wide = false, ready = null, plain = false }) {
  return new Promise((resolve) => {
    const d = document.createElement('dialog'); d.className = `ask${wide ? ' wide' : ''}`; d.dataset.noI18n = ''; d.setAttribute('aria-label', t(title));
    d.innerHTML = `<form method="dialog"><h2>${say(title)}</h2><div class="ask-body">${body}</div><menu>${plain ? '' : `<button class="btn btn-ghost" type="button" data-no>${say('Cancel')}</button>`}<button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" value="ok">${say(ok)}</button></menu></form>`;
    document.body.append(d); d.querySelector('[data-no]')?.addEventListener('click', () => d.close()); d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    d.addEventListener('close', () => { const v = d.returnValue === 'ok' ? Object.fromEntries(new FormData(d.firstElementChild)) : null; d.remove(); resolve(v); });
    d.showModal(); ready?.(d);
  });
}
export const sure = (title, text, ok = 'Yes') => ask({ title, body: `<p>${say(text)}</p>`, ok, danger: true }).then(Boolean);
export const fld = (name, label, html) => `<div class="fld"><label for="f-${name}">${say(label)}</label>${html.replace('<input', `<input id="f-${name}" name="${name}"`).replace('<select', `<select id="f-${name}" name="${name}"`).replace('<textarea', `<textarea id="f-${name}" name="${name}"`)}</div>`;

let openMenu = null;
/** items: [{ label, run, icon, danger, on }] or '-' */
export function menu(at, items) {
  openMenu?.(); const m = document.createElement('div'); m.className = 'mnu'; m.setAttribute('role', 'menu'); m.dataset.noI18n = '';
  m.innerHTML = items.map((x, i) => (x === '-' ? '<hr>' : `<button type="button" role="menuitem" data-i="${i}" class="${x.danger ? 'bad' : ''}">${ico(x.on ? 'mark' : x.icon || 'line').replace('class="ic"', `class="ic${x.icon || x.on ? '' : ' none'}"`)}<span>${esc(x.raw ?? t(x.label))}</span>${x.key ? `<kbd>${esc(x.key)}</kbd>` : ''}</button>`)).join('');
  (document.fullscreenElement || document.body).append(m); const b = at instanceof Element ? at.getBoundingClientRect() : { left: at.x, right: at.x, top: at.y, bottom: at.y };
  const x = rtl() ? b.right - m.offsetWidth : b.left; m.style.left = `${Math.max(6, Math.min(innerWidth - m.offsetWidth - 6, x))}px`; m.style.top = `${b.bottom + m.offsetHeight + 8 > innerHeight ? Math.max(6, b.top - m.offsetHeight - 4) : b.bottom + 4}px`;
  const close = () => { m.remove(); document.removeEventListener('pointerdown', out, true); window.removeEventListener('blur', close); openMenu = null; }; const out = (e) => { if (!m.contains(e.target)) close(); };
  openMenu = close; document.addEventListener('pointerdown', out, true); window.addEventListener('blur', close);
  const bs = [...m.querySelectorAll('button')]; m.addEventListener('click', (e) => { const i = e.target.closest('[data-i]')?.dataset.i; if (i !== undefined) { close(); items[i].run(); } });
  m.addEventListener('keydown', (e) => { const i = bs.indexOf(document.activeElement); if (e.key === 'ArrowDown') bs[(i + 1) % bs.length].focus(); else if (e.key === 'ArrowUp') bs[(i - 1 + bs.length) % bs.length].focus(); else if (e.key === 'Escape') { close(); if (at instanceof Element) at.focus(); } else return; e.preventDefault(); e.stopPropagation(); });
  bs[0]?.focus({ preventScroll: true });
}
/** Drag with the pointer until it is let go. */
export function drag(e, move, up = () => {}) {
  const el = e.currentTarget?.setPointerCapture ? e.currentTarget : e.target; try { el.setPointerCapture(e.pointerId); } catch { /* it still moves */ }
  const mv = (x) => { if (x.pointerId === e.pointerId) move(x); }; const end = (x) => { if (x.pointerId !== e.pointerId) return; el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', end); el.removeEventListener('pointercancel', end); up(x); };
  el.addEventListener('pointermove', mv); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}
export const debounce = (fn, ms) => { let h; const f = (...a) => { clearTimeout(h); h = setTimeout(() => fn(...a), ms); }; f.now = (...a) => { clearTimeout(h); return fn(...a); }; f.stop = () => clearTimeout(h); return f; };

/** Undo, for programs whose document is a value. */
export class Past { constructor(get, set, most = 80) { this.get = get; this.set = set; this.most = most; this.list = [get()]; this.at = 0; } mark() { const s = this.get(); if (s === this.list[this.at]) return false; this.list = this.list.slice(Math.max(0, this.at + 2 - this.most), this.at + 1); this.list.push(s); this.at = this.list.length - 1; return true; } go(n) { const i = this.at + n; if (!this.list[i]) return false; this.at = i; this.set(this.list[i]); return true; } }

/** Ask for help with words. Says plainly when nobody is there to help. */
export async function helpWrite(kind, text, wish) { const r = await post('/api/desk/assist', { kind, text, wish }); if (r.mock) { toast(t('No model is connected, so nobody can write yet. Connect one in Local AI.'), true); return null; } return r.text; }

// ------------------------------------------------------------------ papers --

const KIND = { doc: ['writer', 'text'], sheet: ['sheets', 'table'], deck: ['slides', 'screen'], image: ['photo', 'image'], vector: ['draw', 'pen'], dash: ['bi', 'chart'] };
export const routeFor = (p) => `${KIND[p.kind][0]}?id=${p.id}`;
export const iconFor = (kind) => KIND[kind]?.[1] || 'text';

export async function shareDialog(p) {
  const { people } = await api('/api/papers'); let shares = p.shares || [];
  const rows = () => [{ username: '*', name: t('Everybody in the company') }, ...people].map((u) => { const s = shares.find((x) => x.username === u.username); return `<label class="who-row"><span>${esc(u.name)}</span><select data-u="${esc(u.username)}" aria-label="${esc(u.name)}"><option value="none">—</option><option value="read" ${s && !s.canEdit ? 'selected' : ''}>${say('Can read')}</option><option value="edit" ${s?.canEdit ? 'selected' : ''}>${say('Can edit')}</option></select></label>`; }).join('');
  await ask({ title: 'Share', plain: true, ok: 'Done', body: `<div class="who-list">${rows()}</div>`, ready: (d) => d.addEventListener('change', attempt(async (e) => { const r = await post(`/api/papers/${p.id}/share`, { username: e.target.dataset.u, access: e.target.value }); shares = r.shares; p.shares = shares; })) });
}

/**
 * A program whose work is a paper.
 * spec: { kind, title, hint, blank(): body, starts: [{ label, body }], accept, load(file): {title, body}, edit(host, body, ctx): { get(), menu?: [] } }
 * ctx: { changed(), readOnly, title(), el, bar(html) }
 */
export async function paperPage(spec) {
  const id = hashParam('id'); const route = KIND[spec.kind][0];
  const go = (n) => { location.hash = `#/${route}?id=${n}`; };
  const make = async (title, body) => go((await post('/api/papers', { kind: spec.kind, title, body })).id);
  const bring = attempt(async (file) => { const r = await spec.load(file); await make(r.title || file.name.replace(/\.[^.]+$/, ''), r.body); });
  if (!id) return gallery(spec, make, bring);

  let p = await api(`/api/papers/${id}`);
  // What the deputy asked to have done to a picture is done before it is shown.
  if (p.body?.todo?.length && p.right !== 'read') { const { finish } = await import('./retouch.js'); const r = await finish(p.id); for (const n of r.notes || []) toast(t(n)); p = await api(`/api/papers/${id}`); }
  const el = mount(`<header class="app-bar paper-bar"><a class="ib" href="#/${route}" title="${say('All files')}" aria-label="${say('All files')}">${ico(rtl() ? 'fwd' : 'back2')}</a>
    <input class="paper-title" aria-label="${say('Name')}" value="${esc(p.title)}" maxlength="160" ${p.right === 'read' ? 'readonly' : ''}><span class="paper-state" role="status"></span><span class="grow"></span><span class="paper-extra"></span>
    ${ib('share', 'share', 'Share', p.mine ? '' : 'hidden')}${ib('history', 'history', 'Earlier versions')}${ib('menu', 'more', 'More')}</header><div class="paper-note" hidden></div><div class="paper-body"></div>`, `paper ${spec.cls || ''}`);
  const st = $('.paper-state', el); const ti = $('.paper-title', el); const note = $('.paper-note', el); const readOnly = p.right === 'read'; let dirty = false; let held = false; let busy = null; let ed = null;
  const state = (s) => { st.textContent = t(s); };
  const write = async () => {
    if (!dirty || held || readOnly || !ed) return; dirty = false; state('Saving…');
    try { const r = await post(`/api/papers/${p.id}`, { version: p.version, title: ti.value, body: await ed.get() }); p.version = r.version; if (!dirty) state('Saved'); } catch (e) {
      dirty = true; if (/while you had it open/.test(e.message)) { conflict(e.message); return; } state('Not saved'); note.hidden = false; note.innerHTML = `${esc(t(e.message))} <button class="btn btn-sm" type="button">${say('Try again')}</button>`; note.querySelector('button').onclick = () => { note.hidden = true; save.now(); };
    }
  };
  const save = debounce(() => { busy = (busy || Promise.resolve()).then(write); return busy; }, spec.every || 1200);
  function conflict() {
    held = true; state('Not saved'); note.hidden = false; note.innerHTML = `${say('Somebody changed this file while you had it open.')} <button class="btn btn-sm" data-c="theirs" type="button">${say('Show their version')}</button> <button class="btn btn-sm" data-c="copy" type="button">${say('Keep mine as a copy')}</button>`;
    note.onclick = attempt(async (e) => { const c = e.target.dataset.c; if (!c) return; if (c === 'copy') { const body = await ed.get(); dirty = false; await make(`${ti.value} (${t('copy')})`, body); return; } if (await sure('Show their version', 'What you changed since the last save will be lost.')) { dirty = false; again(); } });
  }
  const again = () => window.dispatchEvent(new HashChangeEvent('hashchange'));
  const changed = () => { if (readOnly) return; dirty = true; if (!held) { state('Editing…'); save(); } };
  ti.addEventListener('input', changed); ti.addEventListener('keydown', (e) => { if (e.key === 'Enter') ti.blur(); });
  const flush = () => { save.stop(); return dirty && !held ? save.now() : busy; };
  // Leaving the page is not a reason to lose the last sentence.
  window.addEventListener('hashchange', flush, { once: true }); window.deskFlush = flush; const warn = (e) => { if (!el.isConnected) { window.removeEventListener('beforeunload', warn); return; } if (dirty) { flush(); e.preventDefault(); } }; window.addEventListener('beforeunload', warn);
  hear('paper', el, (m) => { if (m.id !== p.id || m.version <= p.version) return; if (dirty) conflict(); else if (m.deputy) { p.version = m.version; again(); } else { note.hidden = false; note.innerHTML = `${say('Somebody changed this file.')} <button class="btn btn-sm" type="button">${say('Show their version')}</button>`; note.querySelector('button').onclick = again; held = true; } });
  el.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS') { e.preventDefault(); save.now(); } });
  $('[data-do="share"]', el).onclick = attempt(() => shareDialog(p));
  $('[data-do="history"]', el).onclick = attempt(async () => {
    await flush(); const { versions } = await api(`/api/papers/${p.id}/versions`);
    await ask({ title: 'Earlier versions', plain: true, ok: 'Close', body: versions.length ? versions.map((v) => `<div class="who-row"><span>${esc(ago(v.at))} · ${esc(v.by)}</span>${readOnly ? '' : `<button class="btn btn-sm" type="button" data-v="${v.id}">${say('Go back to this')}</button>`}</div>`).join('') : `<p>${say('Nothing earlier yet. A version is kept every ten minutes of work.')}</p>`, ready: (d) => d.addEventListener('click', attempt(async (e) => { const v = e.target.dataset.v; if (!v) return; await post(`/api/papers/${p.id}/restore`, { versionId: Number(v) }); dirty = false; d.close(); again(); })) });
  });
  $('[data-do="menu"]', el).onclick = (e) => menu(e.currentTarget, [...(ed?.menu || []), '-', { label: 'Make a copy', icon: 'dup', run: attempt(async () => make(`${ti.value} (${t('copy')})`, await ed.get())) }, ...(p.mine ? [{ label: 'Move to the bin', icon: 'bin', danger: true, run: attempt(async () => { await flush(); await post(`/api/papers/${p.id}/bin`); location.hash = `#/${route}`; }) }] : [])]);
  state(readOnly ? 'Read only' : 'Saved'); el.classList.toggle('locked', readOnly);
  ed = await spec.edit($('.paper-body', el), p.body, { changed, readOnly, el, title: () => ti.value, extra: (h) => { $('.paper-extra', el).innerHTML = h; return $('.paper-extra', el); }, id: p.id });
  // "Download" on a file in a conversation: the program that knows the format saves it, once.
  if (hashParam('save')) { history.replaceState(null, '', `${location.pathname}${location.search}#/${route}?id=${p.id}`); await ed.menu?.[0]?.run(); }
  return undefined;
}
async function gallery(spec, make, bring) {
  const { papers } = await api(`/api/papers?kind=${spec.kind}`);
  const el = mount(`<div class="gal"><header><h2>${say(spec.title)}</h2><p>${say(spec.hint)}</p></header>
    <div class="gal-new">${[{ label: 'Blank', body: spec.blank }, ...(spec.starts || [])].map((s, i) => `<button type="button" class="card-new" data-n="${i}"><i>${s.art || ico(i ? iconFor(spec.kind) : 'new')}</i><span>${say(s.label)}</span></button>`).join('')}${spec.accept ? `<button type="button" class="card-new" data-n="file"><i>${ico('open')}</i><span>${say('From this device')}</span></button>` : ''}</div>
    <h3>${say('Recent')}</h3><div class="gal-list">${papers.length ? papers.map((p) => `<a class="gal-item" href="#/${KIND[spec.kind][0]}?id=${p.id}">${ico(iconFor(p.kind))}<b dir="auto">${esc(p.title)}</b><span>${esc(ago(p.at))}${p.mine ? '' : ` · ${esc(p.owner)}`}</span></a>`).join('') : `<p class="quiet">${say('Nothing here yet.')}</p>`}</div></div>`, 'scroll', { keys: false });
  const all = [{ label: spec.untitled || 'Untitled', body: spec.blank }, ...(spec.starts || [])];
  el.querySelectorAll('[data-n]').forEach((b) => b.addEventListener('click', attempt(async () => { if (b.dataset.n === 'file') { const [f] = await pickFiles(spec.accept); if (f) await bring(f); return; } const s = all[b.dataset.n]; await make(t(s.label), await s.body()); })));
  if (spec.accept) { el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('drop'); }); el.addEventListener('dragleave', () => el.classList.remove('drop')); el.addEventListener('drop', (e) => { e.preventDefault(); el.classList.remove('drop'); if (e.dataTransfer.files[0]) bring(e.dataTransfer.files[0]); }); }
  void currentUser;
}
