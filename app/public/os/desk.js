// The desktop: every department and every program in windows of one tab.
//
// A window is a page of this same console in a frame, so nothing had to be
// written twice: whatever has a route has a window. What is drawn here is what
// an operating system draws — the windows, the dock, the launcher, the tray —
// and the ground they stand on, which is the planet's edge under the light of
// the hour it is.
import { $, esc, toast, view } from '/core/dom.js';
import { api, setUnauthorizedHandler } from '/services/api.js';
import { currentUser, hasPermC, navPerm } from '/state/session.js';
import { CATALOG, SURFACE_LABEL, SURFACE_ORDER, CORE2_SURFACE_ORDER, routeOf } from '/core/shell.js';
import { routes } from '/router/registry.js';
import { t, lang, sectionName, told } from '/i18n.js';
import { ago } from '/components/ui.js';
import { attempt, drag, fmt, ico, menu, post, rtl, say, debounce } from './kit.js';
import { hear, root } from './bus.js';
import { lock } from './lock.js';
import { APPS, badge } from './apps.js';
import { openDeputy } from '/core/deputy.js';

void setUnauthorizedHandler;
const SPACES = 4; const wide = () => innerWidth > 900;
let S = null;   // the desktop now on the page: { el, wins, z, space, prefs }
const nameOf = (route) => { const k = route.split(/[/?]/)[0]; const a = APPS.find((x) => x.id === k); if (a) return t(a.name); const s = CATALOG.sections.find((x) => routeOf(x.href) === k); return s ? sectionName(s.id, s.label) : k === '' ? t('Home') : t(routes[k]?.title || k); };
const may = (k) => !navPerm[k] || hasPermC(navPerm[k]);
const programs = () => APPS.filter((a) => may(a.id));
const tile = (id) => badge(APPS.find((a) => a.id === id.split(/[/?]/)[0]) || null, nameOf(id));

export async function renderDesktop() {
  const d = await api('/api/desk'); const prefs = { dock: ['mail', 'calls', 'agenda', 'chat', 'surf', 'papers', 'writer', 'sheets', 'slides', 'photo', 'draw', 'bi', 'tools', 'play'], wallpaper: 'horizon', widgets: true, ...d.prefs };
  if (!Array.isArray(prefs.dock)) prefs.dock = []; prefs.dock = prefs.dock.filter((x) => typeof x === 'string' && may(x.split(/[/?]/)[0]));
  document.documentElement.classList.add('desk-on');
  const off = () => { if (!location.hash.startsWith('#/desktop')) { document.documentElement.classList.remove('desk-on'); window.removeEventListener('hashchange', off); if (S) { for (const w of S.wins) w.frame.contentWindow?.deskFlush?.(); S = null; } root.deskOpen = null; root.deskFront = null; root.deskFlushAll = null; } }; window.addEventListener('hashchange', off);
  view.innerHTML = `<div class="desk" data-no-i18n data-keys data-wall="${esc(prefs.wallpaper)}"><canvas class="desk-sky" aria-hidden="true"></canvas>
    <div class="desk-face"></div><div class="desk-wins"></div><div class="snap-ghost" hidden></div>
    <nav class="dock" aria-label="${say('Dock')}"><button type="button" class="dock-start" data-do="start" aria-label="${say('All programs')}" title="${say('All programs')} (Ctrl K)"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3 29 16 16 29 3 16z"/><circle cx="16" cy="16" r="4"/></svg></button><div class="dock-apps"></div><span class="dock-gap"></span>
      <div class="dock-tray"><div class="spaces" role="group" aria-label="${say('Spaces')}">${Array.from({ length: SPACES }, (_x, i) => `<button type="button" data-space="${i}" aria-label="${say('Space')} ${i + 1}" title="${say('Space')} ${i + 1}"></button>`).join('')}</div><button type="button" class="ib" data-do="all" title="${say('Every window')}" aria-label="${say('Every window')}">${ico('windows')}</button><button type="button" class="ib" data-do="bell" title="${say('Notices')}" aria-label="${say('Notices')}">${ico('bell')}<i class="pip" hidden></i></button><button type="button" class="ib" data-do="quick" title="${say('Quick settings')}" aria-label="${say('Quick settings')}">${ico('tune')}</button><button type="button" class="dock-clock" data-do="agenda" aria-label="${say('My calendar')}"><b></b><span></span></button></div></nav></div>`;
  const el = view.firstElementChild; const old = S; S = { el, wins: [], z: 10, space: Number(prefs.space) || 0, prefs, desk: d }; void old;
  root.deskOpen = (r) => open(r); root.deskFront = () => top()?.route || ''; root.deskFlushAll = () => Promise.all((S?.wins || []).map((w) => w.frame.contentWindow?.deskFlush?.())); root.deskLock = (shown) => (shown ? import('./lock.js').then((m) => m.showLock()) : lock());
  if (wide() && Array.isArray(prefs.windows)) for (const w of prefs.windows.slice(0, 12)) if (w && typeof w.route === 'string' && may(w.route.split(/[/?]/)[0])) open(w.route, { ...w, quiet: true });
  paintDock(); face(); sky(); toSpace(S.space); tray(d);
  el.addEventListener('click', (e) => { const b = e.target.closest('[data-do],[data-space]'); if (!b) return; if (b.dataset.space) toSpace(Number(b.dataset.space)); else ({ start: launcher, all: overview, bell: notices, quick, agenda: () => open('agenda') })[b.dataset.do]?.(b); });
  el.addEventListener('contextmenu', (e) => { if (!e.target.closest('.desk-sky,.desk-face') || e.target.closest('a,button,input,textarea')) return; e.preventDefault(); menu({ x: e.clientX, y: e.clientY }, [...['writer', 'sheets', 'slides', 'draw'].filter(may).map((k) => ({ raw: `${t('New')}: ${nameOf(k)}`, icon: APPS.find((a) => a.id === k).icon, run: () => open(k) })), '-', { label: 'Every window', icon: 'windows', run: overview }, { label: 'Minimise all', icon: 'down', run: () => S.wins.forEach((w) => min(w, true)) }, { label: 'Wallpaper', icon: 'image', run: walls }, { label: 'Lock the screen', icon: 'lock', run: lock }]); });
  hear('notice', el, (m) => { S.desk.unseen++; S.desk.notices.unshift(m.notice); tray(S.desk); pop(m.notice); refresh(); });
  hear('presence', el, () => {});
  const clock = () => { if (!el.isConnected) return clearInterval(tick); const now = new Date(); $('.dock-clock b', el).textContent = fmt(now, { hour: '2-digit', minute: '2-digit' }); $('.dock-clock span', el).textContent = fmt(now, { weekday: 'short', day: 'numeric', month: 'short' }); const big = $('.face-time', el); if (big) big.textContent = $('.dock-clock b', el).textContent; return undefined; }; const tick = setInterval(clock, 5000); clock();
  const minute = setInterval(() => { if (!el.isConnected) { clearInterval(minute); return; } sky(); refresh(); }, 60_000);
  const size = () => { if (!el.isConnected) { window.removeEventListener('resize', size); return; } sky(); for (const w of S.wins) { if (w.max) place(w); else { w.x = Math.min(w.x, innerWidth - 80); w.y = Math.min(w.y, innerHeight - 120); place(w); } } }; window.addEventListener('resize', size);
  if (!onKeys) { onKeys = true; document.addEventListener('keydown', keys); }
}
let onKeys = false;
function keys(e) {
  if (!S?.el.isConnected || document.documentElement.classList.contains('is-locked')) return;
  const c = e.ctrlKey || e.metaKey;
  if (c && e.altKey && e.key.startsWith('Arrow')) { e.preventDefault(); const f = top(); if (e.key === 'ArrowUp') overview(); else if (e.key === 'ArrowDown') f && min(f, true); else toSpace((S.space + ((e.key === 'ArrowRight') !== rtl() ? 1 : SPACES - 1)) % SPACES); } else if (c && e.altKey && e.code === 'KeyL') { e.preventDefault(); lock(); } else if (e.key === 'Escape' && S.el.classList.contains('spread')) overview();
}
const refresh = debounce(attempt(async () => { if (!S) return; const s = S; s.desk = await api('/api/desk'); if (S === s) tray(s.desk); }), 400);
const keep = debounce(() => { if (S) post('/api/desk/prefs', { dock: S.prefs.dock, space: S.space, wallpaper: S.prefs.wallpaper, widgets: S.prefs.widgets, windows: wide() ? S.wins.map(({ route, x, y, w, h, max: m, small, space }) => ({ route, x, y, w, h, max: m, small, space })) : S.prefs.windows }).catch(() => {}); }, 1200);

// ------------------------------------------------------------------ windows --

const top = () => S.wins.filter((w) => !w.small && w.space === S.space).sort((a, b) => b.z - a.z)[0] || null;
export function open(route, o = {}) {
  route = String(route).replace(/^#?\//, ''); const id = route.split(/[/?]/)[0];
  if (!wide()) { location.hash = `#/${route}`; return null; }
  if (id === 'desktop') return null; if (S.el.classList.contains('spread')) overview();
  // A program already open comes forward; asked for something in particular, it goes there.
  const there = !o.quiet && !o.fresh && S.wins.find((w) => w.route.split(/[/?]/)[0] === id && (route === id || w.route === route));
  if (there) { if (there.space !== S.space) toSpace(there.space); min(there, false); front(there); return there; }
  const n = S.wins.length; const a = APPS.find((x) => x.id === id); const w = { route, w: Math.min(innerWidth - 40, a?.w || 1080), h: Math.min(innerHeight - 110, a?.h || 700), space: S.space, max: false, small: false, ...o };
  w.x = o.x ?? Math.max(10, (innerWidth - w.w) / 2 + ((n % 6) - 2) * 28); w.y = o.y ?? Math.max(8, (innerHeight - 80 - w.h) / 2 + ((n % 6) - 2) * 24);
  const el = document.createElement('section'); w.el = el; el.className = 'win'; el.setAttribute('aria-label', nameOf(route));
  el.innerHTML = `<header class="win-bar"><span class="win-ico">${tile(id)}</span><h2>${esc(nameOf(route))}</h2><button type="button" class="wb" data-w="min" aria-label="${say('Minimise')}" title="${say('Minimise')}"><svg viewBox="0 0 12 12"><path d="M2 9h8"/></svg></button><button type="button" class="wb" data-w="max" aria-label="${say('Fill the screen')}" title="${say('Fill the screen')}"><svg viewBox="0 0 12 12"><path d="M2.5 2.5h7v7h-7z"/></svg></button><button type="button" class="wb x" data-w="shut" aria-label="${say('Close')}" title="${say('Close')}"><svg viewBox="0 0 12 12"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7"/></svg></button></header><iframe title="${esc(nameOf(route))}" src="/?frame=1#/${esc(route)}" allow="fullscreen; clipboard-read; clipboard-write; microphone; camera; display-capture"></iframe>${['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map((k) => `<i class="rz ${k}" data-rz="${k}"></i>`).join('')}<i class="win-veil"></i>`;
  w.frame = el.querySelector('iframe'); $('.desk-wins', S.el).append(el); S.wins.push(w);
  const follow = () => { try { const c = w.frame.contentWindow; const h = c.location.hash.replace(/^#\/?/, ''); if (h) w.route = h; const ttl = c.document.querySelector('.paper-title')?.value; const name = `${ttl ? `${ttl} — ` : ''}${nameOf(w.route)}`; el.querySelector('h2').textContent = name; el.querySelector('.win-ico').innerHTML = tile(w.route || 'home'); keep(); paintDock(); } catch { /* it is on its way somewhere */ } };
  w.frame.addEventListener('load', () => { const c = w.frame.contentWindow; c.addEventListener('hashchange', () => setTimeout(follow, 700)); c.addEventListener('pointerdown', () => front(w), true); c.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && (e.altKey || e.key.toLowerCase() === 'k')) { if (e.key.toLowerCase() === 'k') { e.preventDefault(); e.stopImmediatePropagation(); launcher(); } else keys(e); } }, true); setTimeout(follow, 900); });
  el.addEventListener('pointerdown', () => front(w), true);
  el.querySelector('.win-bar').addEventListener('pointerdown', (e) => { if (e.button || e.target.closest('button')) return; grab(w, e); });
  el.querySelector('.win-bar').addEventListener('dblclick', (e) => { if (!e.target.closest('button')) max(w); });
  el.addEventListener('click', (e) => { const k = e.target.closest('[data-w]')?.dataset.w; if (k) ({ min: () => min(w, true), max: () => max(w), shut: () => shut(w) })[k](); else if (S.el.classList.contains('spread')) { overview(); front(w); } });
  el.querySelectorAll('[data-rz]').forEach((r) => r.addEventListener('pointerdown', (e) => stretch(w, e, r.dataset.rz)));
  place(w); if (w.small) el.classList.add('small'); front(w, o.quiet); el.hidden = w.space !== S.space; if (!o.quiet) { paintDock(); keep(); } return w;
}
function place(w) { const s = w.el.style; const r = w.max ? { x: 0, y: 0, w: innerWidth, h: innerHeight - 66 } : w; s.left = `${r.x}px`; s.top = `${r.y}px`; s.width = `${r.w}px`; s.height = `${r.h}px`; w.el.classList.toggle('max', Boolean(w.max)); }
function front(w, quiet) { w.z = ++S.z; w.el.style.zIndex = w.z; S.wins.forEach((x) => x.el.classList.toggle('on', x === w)); if (!quiet) paintDock(); }
function min(w, yes) { w.small = yes; w.el.classList.toggle('small', yes); w.frame.contentWindow?.dispatchEvent(new CustomEvent('desk-rest', { detail: yes })); if (!yes) front(w); else { const f = top(); if (f) front(f); } face(); paintDock(); keep(); }
function max(w) { w.max = !w.max; place(w); front(w); keep(); }
async function shut(w) { try { await w.frame.contentWindow?.deskFlush?.(); } catch { /* it said so itself */ } if (!S) return; w.el.classList.add('going'); setTimeout(() => w.el.remove(), 160); S.wins = S.wins.filter((x) => x !== w); const f = top(); if (f) front(f); face(); paintDock(); keep(); }
function toSpace(n) { if (!S) return; S.space = n; for (const w of S.wins) w.el.hidden = w.space !== n; S.el.querySelectorAll('[data-space]').forEach((b) => { const i = Number(b.dataset.space); b.classList.toggle('on', i === n); b.classList.toggle('has', S.wins.some((w) => w.space === i)); b.setAttribute('aria-pressed', i === n); }); const f = top(); if (f) front(f, true); face(); keep(); }
const half = (e) => { const W = innerWidth; const H = innerHeight - 66; const l = e.clientX < 8; const r = e.clientX > W - 8; const up = e.clientY < 60; const dn = e.clientY > H - 60; if (l || r) return { x: l ? 0 : W / 2, w: W / 2, y: dn ? H / 2 : 0, h: up || dn ? H / 2 : H }; return e.clientY < 6 ? { x: 0, y: 0, w: W, h: H, max: true } : null; };
function grab(w, e) {
  const g = $('.snap-ghost', S.el); let hit = null; let sx = e.clientX; let sy = e.clientY; let x0 = w.x; let y0 = w.y; let moved = false; S.el.classList.add('busy');
  drag(e, (m) => { if (!moved && Math.hypot(m.clientX - sx, m.clientY - sy) < 4) return; if (!moved && (w.max || w.snap)) { const k = w.snap || { w: w.w, h: w.h }; w.max = false; w.snap = null; w.w = k.w; w.h = k.h; w.x = m.clientX - w.w / 2; w.y = 0; x0 = w.x; y0 = w.y; sx = m.clientX; sy = m.clientY; } moved = true; w.x = Math.min(innerWidth - 60, Math.max(60 - w.w, x0 + m.clientX - sx)); w.y = Math.min(innerHeight - 100, Math.max(0, y0 + m.clientY - sy)); place(w); hit = half(m); g.hidden = !hit; if (hit) Object.assign(g.style, { left: `${hit.x + 6}px`, top: `${hit.y + 6}px`, width: `${hit.w - 12}px`, height: `${hit.h - 12}px` }); }, () => { S.el.classList.remove('busy'); g.hidden = true; if (hit) { if (hit.max) w.max = true; else { w.snap = { w: w.w, h: w.h }; Object.assign(w, hit); } place(w); } if (moved) keep(); });
}
function stretch(w, e, k) { e.preventDefault(); if (w.max) return; const o = { ...w }; const sx = e.clientX; const sy = e.clientY; S.el.classList.add('busy'); drag(e, (m) => { const dx = m.clientX - sx; const dy = m.clientY - sy; if (k.includes('e')) w.w = Math.max(340, o.w + dx); if (k.includes('s')) w.h = Math.max(220, o.h + dy); if (k.includes('w')) { w.w = Math.max(340, o.w - dx); w.x = o.x + o.w - w.w; } if (k.includes('n')) { w.h = Math.max(220, Math.min(o.h + o.y, o.h - dy)); w.y = o.y + o.h - w.h; } place(w); }, () => { S.el.classList.remove('busy'); keep(); }); }
function overview() {
  const on = !S.el.classList.contains('spread'); const list = S.wins.filter((w) => w.space === S.space); if (on && !list.length) { toast(t('No window is open here')); return; }
  S.el.classList.toggle('spread', on); const cols = Math.ceil(Math.sqrt(list.length)); const rows = Math.ceil(list.length / cols); const cw = innerWidth / cols; const ch = (innerHeight - 90) / rows;
  list.forEach((w, i) => { if (!on) { w.el.style.transform = ''; return; } if (w.small) min(w, false); const W = w.max ? innerWidth : w.w; const H = w.max ? innerHeight - 66 : w.h; const k = Math.min((cw - 40) / W, (ch - 40) / H, 1); const cx = (i % cols) * cw + (cw - W * k) / 2; const cy = Math.floor(i / cols) * ch + (ch - H * k) / 2; w.el.style.transform = `translate(${cx - (w.max ? 0 : w.x)}px,${cy - (w.max ? 0 : w.y)}px) scale(${k})`; });
}

// ----------------------------------------------------- the dock and the tray --

function paintDock() {
  if (!S) return; const host = $('.dock-apps', S.el); const running = S.wins.map((w) => w.route.split(/[/?]/)[0]); const ids = [...new Set([...S.prefs.dock, ...(wide() ? running : [])])]; const f = wide() && top(); const b = S.desk.badges || {};
  host.innerHTML = ids.map((id) => `<button type="button" data-app="${esc(id)}" class="${running.includes(id) ? 'run' : ''} ${f && f.route.split(/[/?]/)[0] === id ? 'on' : ''}" aria-label="${esc(nameOf(id))}" title="${esc(nameOf(id))}">${tile(id)}${b[id] ? `<em>${b[id] > 99 ? '99+' : b[id]}</em>` : ''}</button>`).join('');
  host.querySelectorAll('[data-app]').forEach((x) => { const id = x.dataset.app;
    x.addEventListener('click', () => { const mine = S.wins.filter((w) => w.route.split(/[/?]/)[0] === id); const f2 = top(); if (!mine.length) open(id); else if (mine.length === 1) { if (f2 === mine[0]) min(mine[0], true); else { if (mine[0].space !== S.space) toSpace(mine[0].space); min(mine[0], false); } } else menu(x, mine.map((w) => ({ raw: w.el.querySelector('h2').textContent, icon: 'windows', run: () => { if (w.space !== S.space) toSpace(w.space); min(w, false); } }))); });
    x.addEventListener('contextmenu', (e) => { e.preventDefault(); const pinned = S.prefs.dock.includes(id); menu(x, [{ label: 'New window', icon: 'new', run: () => open(id, { fresh: true }) }, { label: pinned ? 'Take off the dock' : 'Keep on the dock', icon: 'mark', run: () => { S.prefs.dock = pinned ? S.prefs.dock.filter((k) => k !== id) : [...S.prefs.dock, id]; paintDock(); keep(); } }, ...(running.includes(id) ? ['-', { label: 'Close', icon: 'close', danger: true, run: () => S.wins.filter((w) => w.route.split(/[/?]/)[0] === id).forEach(shut) }] : [])]); });
  });
  S.el.querySelectorAll('[data-space]').forEach((q) => q.classList.toggle('has', S.wins.some((w) => w.space === Number(q.dataset.space))));
}
function tray(d) { const p = $('.dock-tray .pip', S.el); p.hidden = !d.unseen; paintDock(); const m = $('[data-face="mail"]', S.el); if (m) m.textContent = d.badges.mail; }
function sheet(cls, label, html, at) {
  S.el.querySelectorAll('.sheet').forEach((x) => x.dismiss()); const s = document.createElement('div'); s.className = `sheet ${cls}`; s.setAttribute('role', 'dialog'); s.setAttribute('aria-label', t(label)); s.innerHTML = html; S.el.append(s);
  const out = (e) => { if (!s.contains(e.target) && !at?.contains(e.target)) s.dismiss(); }; const esc2 = (e) => { if (e.key === 'Escape') { e.stopPropagation(); s.dismiss(); at?.focus?.(); } };
  s.dismiss = () => { s.remove(); document.removeEventListener('pointerdown', out, true); window.removeEventListener('blur', blur); }; const blur = () => setTimeout(() => { if (document.activeElement?.tagName === 'IFRAME') s.dismiss(); }); s.addEventListener('keydown', esc2); document.addEventListener('pointerdown', out, true); window.addEventListener('blur', blur); return s;
}
function notices(at) {
  const d = S.desk; const s = sheet('notices', 'Notices', `<header><h2>${say('Notices')}</h2></header><div class="ntc">${d.notices.length ? d.notices.map((n) => `<button type="button" data-href="${esc(n.href || '')}" class="${n.seen ? '' : 'new'}">${tile(n.source === 'papers' ? 'papers' : n.source)}<span><b dir="auto">${esc(told(n.title))}</b>${n.body ? `<small dir="auto">${esc(n.body)}</small>` : ''}<time>${esc(ago(n.created_at))}</time></span></button>`).join('') : `<p class="quiet">${say('Nothing new. Letters, calls and reminders arrive here.')}</p>`}</div>`, at);
  s.addEventListener('click', (e) => { const h = e.target.closest('[data-href]')?.dataset.href; if (h) { s.dismiss(); open(h.replace(/^#\//, '')); } }); post('/api/desk/notices/seen').then((r) => { if (S) { S.desk.unseen = r.unseen; S.desk.notices = r.notices; tray(S.desk); } }).catch(() => {});
}
function pop(n) { const p = document.createElement('button'); p.type = 'button'; p.className = 'told'; p.innerHTML = `${tile(n.source)}<span><b dir="auto">${esc(told(n.title))}</b>${n.body ? `<small dir="auto">${esc(n.body)}</small>` : ''}</span>`; p.onclick = () => { p.remove(); if (n.href) open(n.href.replace(/^#\//, '')); }; S.el.append(p); setTimeout(() => p.remove(), 7000); }
function quick(at) {
  const dark = document.documentElement.dataset.theme === 'dark'; const first = S.prefs.start !== 'console'; const q = (id, icon, label, on) => `<button type="button" data-q="${id}" aria-pressed="${Boolean(on)}" class="${on ? 'on' : ''}">${ico(icon)}<span>${say(label)}</span></button>`;
  const s = sheet('quick', 'Quick settings', `<header><div><b>${esc(currentUser.displayName || currentUser.username)}</b><small>${esc(t(currentUser.title || ''))}</small></div></header><div class="qs">${q('theme', 'sun', 'Dark', dark)}${q('lang', 'text', lang === 'ar' ? 'English' : 'العربية')}${q('wall', 'image', 'Wallpaper')}${q('wid', 'grid', 'Widgets', S.prefs.widgets)}${q('full', 'screen', 'Full screen', document.fullscreenElement)}${hasPermC('deputy.use') ? q('dep', 'spark', 'Your deputy') : ''}${q('lock', 'lock', 'Lock')}${q('start', 'windows', 'Start here', first)}</div><footer>${hasPermC('desk.manage') ? `<button type="button" class="btn btn-ghost" data-q="set">${say('Mail, calls and browsing')}</button>` : ''}<a class="btn btn-ghost" href="#/">${say('Classic console')}</a></footer>`, at);
  s.addEventListener('click', (e) => { const k = e.target.closest('[data-q]')?.dataset.q; if (!k) return; ({ theme: () => { $('#theme-toggle').click(); for (const w of S.wins) w.frame.contentDocument.documentElement.dataset.theme = document.documentElement.dataset.theme; sky(); quick(at); }, lang: () => $('#lang-toggle').click(), wall: () => { s.dismiss(); walls(); }, wid: () => { S.prefs.widgets = !S.prefs.widgets; face(); keep(); quick(at); }, full: () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); s.dismiss(); }, dep: () => { s.dismiss(); openDeputy(); }, lock: () => { s.dismiss(); lock(); }, start: attempt(async () => { S.prefs.start = first ? 'console' : 'desktop'; await post('/api/desk/prefs', { start: S.prefs.start }); toast(t(first ? 'The classic console opens first from now on' : 'The desktop opens first from now on')); quick(at); }), set: () => { s.dismiss(); open('desksettings'); } })[k]?.(); });
}

// ------------------------------------------------------------- the launcher --

function launcher() {
  if (S.el.querySelector('.launch')) { S.el.querySelector('.launch').dismiss(); return; }
  const seen = new Set(APPS.map((a) => a.id)); const depts = CATALOG.sections.filter((s) => { const k = routeOf(s.href); return may(k) && !seen.has(k); }); const surf = new Map((CATALOG.surfaces || []).flatMap((s) => (s.departments || []).map((d) => [d.id, s.id])));
  const app = (id, name, hint = '') => `<button type="button" class="la" data-go="${esc(id)}" data-hay="${esc(`${id} ${name} ${hint}`.toLowerCase())}">${tile(id)}<span>${esc(name)}</span></button>`;
  const order = [...SURFACE_ORDER, ...CORE2_SURFACE_ORDER];
  const s = sheet('launch', 'All programs', `<label class="la-find">${ico('find')}<input type="search" placeholder="${say('A program, a department, or a question for your deputy')}" aria-label="${say('Search')}" autocomplete="off"></label><div class="la-list"><section><div class="la-grid big">${programs().map((a) => app(a.id, t(a.name), a.name)).join('')}</div></section>${order.map((g) => { const l = depts.filter((d) => surf.get(d.id) === g); return l.length ? `<section><h3>${say(SURFACE_LABEL[g] || g)}</h3><div class="la-grid">${l.map((d) => app(routeOf(d.href), sectionName(d.id, d.label), d.label)).join('')}</div></section>` : ''; }).join('')}</div><button type="button" class="la-ask" hidden>${ico('spark')}<span></span></button>`, $('[data-do="start"]', S.el));
  const i = s.querySelector('input'); const go = (id) => { s.dismiss(); open(id); }; const askIt = s.querySelector('.la-ask'); const vis = () => [...s.querySelectorAll('.la')].filter((x) => !x.hidden); let at = 0; const mark = () => vis().forEach((x, n) => x.classList.toggle('sel', n === at && i.value));
  const ask = async () => { const q = i.value.trim(); s.dismiss(); openDeputy(); (await import('/core/deputy.js')).sayTo(q); };
  i.addEventListener('input', () => { const q = i.value.trim().toLowerCase(); at = 0; s.querySelectorAll('.la').forEach((x) => { x.hidden = Boolean(q) && !x.dataset.hay.includes(q); }); s.querySelectorAll('section').forEach((x) => { x.hidden = !x.querySelector('.la:not([hidden])'); }); askIt.hidden = q.length < 3 || !hasPermC('deputy.use'); askIt.querySelector('span').textContent = `${t('Ask your deputy')}: “${i.value.trim()}”`; at = Math.max(0, vis().findIndex((x) => x.innerText.toLowerCase().split(/\s+/).some((w) => w.startsWith(q)))); mark(); });
  s.addEventListener('click', (e) => { const g = e.target.closest('[data-go]')?.dataset.go; if (g) go(g); else if (e.target.closest('.la-ask')) ask(); });
  i.addEventListener('keydown', (e) => { const v = vis(); if (e.key === 'Enter') { if (v[at]) go(v[at].dataset.go); else if (!askIt.hidden) ask(); } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : v.length - 1)) % Math.max(1, v.length); mark(); v[at]?.scrollIntoView({ block: 'nearest' }); } });
  i.focus();
}
document.addEventListener('keydown', (e) => { if (S?.el.isConnected && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); e.stopImmediatePropagation(); launcher(); } }, true);

// ---------------------------------------------------- what is on the ground --

let faceTurn = 0;
async function face() {
  const host = $('.desk-face', S.el); const phone = !wide(); const turn = ++faceTurn; const show = S.prefs.widgets || phone; host.classList.toggle('dimmed', !phone && S.wins.some((w) => !w.small && w.space === S.space));
  if (!show) { host.innerHTML = ''; return; }
  if (!host.firstElementChild || host.dataset.kind !== (phone ? 'p' : 'w')) {
    host.dataset.kind = phone ? 'p' : 'w';
    host.innerHTML = `<div class="face-clock"><b class="face-time">${esc(fmt(new Date(), { hour: '2-digit', minute: '2-digit' }))}</b><span>${esc(fmt(new Date(), { weekday: 'long', day: 'numeric', month: 'long' }))}</span></div><div class="face-cards"><button type="button" class="fc" data-go="approvals"><b data-face="wait">—</b><span>${say('Waiting on you')}</span></button><button type="button" class="fc" data-go="mail"><b data-face="mail">${S.desk.badges.mail}</b><span>${say('Unread letters')}</span></button></div><div class="face-day"><h3>${say('Today')}</h3><div data-face="day"></div></div>${phone ? `<div class="face-apps">${programs().map((a) => `<button type="button" class="la" data-go="${a.id}">${badge(a, '')}<span>${say(a.name)}</span></button>`).join('')}</div>` : ''}`;
    host.onclick = (e) => { const g = e.target.closest('[data-go]')?.dataset.go; if (g) open(g); };
  }
  const from = new Date(); const to = new Date(); from.setHours(0, 0, 0, 0); to.setHours(23, 59, 59, 0);
  const [a, w] = await Promise.all([api(`/api/agenda?from=${from.toISOString()}&to=${to.toISOString()}`).catch(() => ({ events: [] })), api('/api/approvals').catch(() => null)]);
  if (turn !== faceTurn || !S || !host.isConnected) return; const n = Array.isArray(w) ? w.length : w?.items?.length ?? w?.count ?? w?.mine?.length; const wt = $('[data-face="wait"]', host); if (wt) wt.textContent = n ?? 0;
  const day = $('[data-face="day"]', host); if (day) day.innerHTML = a.events.length ? a.events.slice(0, 6).map((e) => `<button type="button" data-go="agenda"><time>${e.allDay ? say('All day') : esc(fmt(e.starts, { hour: '2-digit', minute: '2-digit' }))}</time><span dir="auto">${esc(t(e.title))}</span></button>`).join('') : `<p>${say('Nothing on your calendar today.')}</p>`;
}
const WALLS = [['horizon', 'Horizon'], ['aurora', 'Aurora'], ['dunes', 'Dunes'], ['grid', 'Blueprint'], ['calm', 'Plain']];
function walls() { const s = sheet('walls', 'Wallpaper', `<header><h2>${say('Wallpaper')}</h2></header><div class="wl">${WALLS.map(([id, n]) => `<button type="button" data-wl="${id}" aria-pressed="${S.prefs.wallpaper === id}"><canvas width="200" height="120"></canvas><span>${say(n)}</span></button>`).join('')}</div>`); s.querySelectorAll('[data-wl]').forEach((b) => { paintSky(b.querySelector('canvas'), b.dataset.wl); b.onclick = () => { S.prefs.wallpaper = b.dataset.wl; sky(); keep(); s.querySelectorAll('[data-wl]').forEach((x) => x.setAttribute('aria-pressed', x === b)); }; }); }
function sky() { if (!S) return; const c = $('.desk-sky', S.el); const k = Math.min(2, devicePixelRatio || 1); c.width = innerWidth * k; c.height = innerHeight * k; paintSky(c, S.prefs.wallpaper); }
const mix = (a, b, f) => a.map((v, i) => Math.round(v + (b[i] - v) * f)); const rgb = (c, a = 1) => `rgba(${c.join(',')},${a})`;
/** Repeatable noise: the same stars are out every night. */
const dice = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
function paintSky(c, kind) {
  const g = c.getContext('2d'); const W = c.width; const H = c.height; const dark = document.documentElement.dataset.theme === 'dark'; const d = new Date(); const hour = d.getHours() + d.getMinutes() / 60; const r = dice(42);
  const sun = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI)); const edge = Math.max(0, 1 - Math.abs(Math.sin(((hour - 6) / 12) * Math.PI)) * 2.6);   // how near dawn or dusk it is
  const base = dark ? [[4, 7, 16], [12, 22, 48]] : [mix([150, 178, 214], [196, 218, 242], sun), mix([214, 222, 238], [236, 243, 251], sun)]; const lg = g.createLinearGradient(0, 0, 0, H); lg.addColorStop(0, rgb(base[0])); lg.addColorStop(1, rgb(base[1])); g.fillStyle = lg; g.fillRect(0, 0, W, H);
  if (kind === 'horizon') {
    if (dark) for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(220,235,255,${r() * 0.7})`; const s = r() * 1.4 * (W / 1400) + 0.4; g.fillRect(r() * W, r() * H * 0.8, s, s); }
    const R = W * 1.15; const cx = W * 0.5; const cy = H * 0.7 + R; const lit = cx + ((hour - 12) / 12) * W * 0.62; const ion = dark ? [79, 227, 255] : [60, 140, 190]; const solar = [255, 181, 71];
    for (let i = 0; i < 26; i++) { const a = (1 - i / 26) ** 3 * (dark ? 0.16 : 0.1); g.strokeStyle = rgb(mix(ion, solar, edge * 0.8), a); g.lineWidth = H * 0.012; g.beginPath(); g.arc(cx, cy, R + i * H * 0.0085, 0, 7); g.stroke(); }
    g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip(); const pg = g.createRadialGradient(lit, H * 0.7, 0, lit, H * 0.7, W * 0.75); const day = dark ? [26, 74, 122] : [92, 142, 190]; const night = dark ? [5, 10, 24] : [58, 86, 128]; pg.addColorStop(0, rgb(mix(day, solar, edge * 0.45))); pg.addColorStop(0.45, rgb(mix(day, night, 0.55))); pg.addColorStop(1, rgb(night)); g.fillStyle = pg; g.fillRect(0, 0, W, H);
    // Cities: they show where the light has gone.
    for (let i = 0; i < 420; i++) { const x = r() * W; const y = H * 0.71 + r() * r() * H * 0.3; const far = Math.min(1, Math.abs(x - lit) / (W * 0.5)); g.fillStyle = rgb(solar, far * far * r() * (dark ? 0.85 : 0.5)); const s = (r() * 1.7 + 0.5) * (W / 1400); g.fillRect(x, y, s, s); } g.restore();
    const lg2 = g.createRadialGradient(lit, H * 0.7, 0, lit, H * 0.7, H * 0.5); lg2.addColorStop(0, rgb(mix([255, 255, 255], solar, edge), (dark ? 0.3 : 0.55) * Math.max(sun, edge))); lg2.addColorStop(1, rgb(solar, 0)); g.fillStyle = lg2; g.fillRect(0, 0, W, H);
  } else if (kind === 'aurora') for (let b = 0; b < 3; b++) { const col = [[79, 227, 255], [78, 240, 164], [255, 181, 71]][b]; for (let x = 0; x < W; x += Math.max(2, W / 500)) { const f = x / W; const y = H * (0.28 + b * 0.12) + Math.sin(f * 7 + b * 2 + hour / 4) * H * 0.09 + Math.sin(f * 17 + b) * H * 0.02; const v = g.createLinearGradient(0, y - H * 0.24, 0, y + H * 0.05); v.addColorStop(0, rgb(col, 0)); v.addColorStop(0.85, rgb(col, (dark ? 0.16 : 0.2) * (0.5 + 0.5 * Math.sin(f * 23 + b * 3)))); v.addColorStop(1, rgb(col, 0)); g.fillStyle = v; g.fillRect(x, y - H * 0.24, Math.max(2, W / 500) + 1, H * 0.3); } } else if (kind === 'dunes') for (let i = 0; i < 6; i++) { const f = i / 5; const y0 = H * (0.45 + i * 0.1); const col = dark ? mix([64, 48, 60], [16, 14, 28], f) : mix([238, 206, 168], [190, 134, 92], f); const v = g.createLinearGradient(0, y0 - H * 0.1, 0, H); v.addColorStop(0, rgb(mix(col, [255, 214, 160], dark ? 0.12 : 0.3))); v.addColorStop(1, rgb(col)); g.fillStyle = v; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 6) g.lineTo(x, y0 + Math.sin((x / W) * (3 + i) + i * 1.7) * H * 0.05 + Math.sin((x / W) * 9 + i) * H * 0.012); g.lineTo(W, H); g.fill(); } else if (kind === 'grid') { g.strokeStyle = dark ? 'rgba(79,227,255,.09)' : 'rgba(10,106,147,.12)'; g.lineWidth = 1; const st = W / 40; for (let x = 0; x < W; x += st) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y < H; y += st) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } }
}
