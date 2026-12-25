// The deputy, on every page: an orb in the corner, and a conversation behind
// it. The full page (#/deputy) mounts the same conversation, so there is one
// of it and it is in the same place wherever it is opened from.
//
// The orb wears the console's two colours for what they already mean. The
// cyan arc moves when the machine is speaking, the amber one when the person
// is, and the whole orb turns amber when it is waiting for a yes.
import { $, esc, toast } from './dom.js';
import { api } from '../services/api.js';
import { currentUser, hasPermC } from '../state/session.js';
import { earFor, listen, speak, hush, voiceFor } from '../services/voice.js';
import { t, lang } from '/i18n.js';

const S = { ready: false, messages: [], actions: new Map(), waiting: [], turn: null, unseen: 0, profile: {}, hearing: {}, brain: {}, open: false, mode: 'idle', partial: '', hands: false, busy: false };
const views = new Set();
let ear = null; let hearingNow = null; let pollTimer = 0; let spokenUpTo = 0; let voiceTurn = false;

export const deputyState = () => S;
export const orbSvg = () => `<svg class="dp-orb-svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
  <circle class="dp-core" cx="50" cy="50" r="25"/><circle class="dp-glint" cx="42" cy="41" r="6"/>
  <path class="dp-arc ai" d="M50 12a38 38 0 0 0 0 76"/><path class="dp-arc me" d="M50 12a38 38 0 0 1 0 76"/></svg>`;
export const nameOf = () => S.profile.name || (lang === 'ar' ? 'نور' : 'Noor');
const uiLang = () => (lang === 'ar' ? 'ar' : 'en');

const MODE_TEXT = { idle: 'Ready', listening: 'Listening…', hearing: 'Writing down what you said…', thinking: 'Thinking…', speaking: 'Speaking — tap to interrupt', waiting: 'Waiting for your yes' };
function mode(m) { S.mode = m; paintOrbs(); }
const shown = () => (S.mode === 'idle' && S.turn?.state === 'thinking' ? 'thinking' : S.mode === 'idle' && S.waiting.length ? 'waiting' : S.mode);
function level(v) { document.querySelectorAll('.dp-orb').forEach((o) => o.style.setProperty('--lv', v.toFixed(2))); }
function paintOrbs() {
  const m = shown();
  document.querySelectorAll('.dp-orb').forEach((o) => { o.dataset.mode = m; });
  document.querySelectorAll('[data-dp-mode]').forEach((e) => { e.textContent = m === 'thinking' && S.turn?.doing ? S.turn.doing : t(MODE_TEXT[m]); });
  document.querySelectorAll('[data-dp-mic]').forEach((b) => {
    const on = ['listening', 'speaking'].includes(S.mode);
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.setAttribute('aria-label', t(S.mode === 'listening' ? 'Stop listening' : S.mode === 'speaking' ? 'Interrupt and speak' : 'Speak'));
  });
  const dot = $('#dp-unseen');
  if (dot) { const n = S.unseen + (S.open ? 0 : S.waiting.length); dot.textContent = n || ''; dot.hidden = !n; }
}

// ------------------------------------------------------------- the messages --

const tone = (x) => (x === 'bad' ? 't-bad' : x === 'warn' ? 't-human' : x === 'ok' ? 't-ok' : '');
const go = (href, label) => (href ? `<a class="dp-go" href="${esc(href)}">${esc(t(label))}</a>` : '');
const STATE_TEXT = { waiting: 'Waiting for your yes', doing: 'Doing it…', done: 'Done', failed: 'Did not happen', cancelled: 'Cancelled', expired: 'Expired unanswered', undone: 'Taken back' };
const RISK_TEXT = { everyday: 'everyday', weighty: 'weighty', grave: 'always takes your yes' };

function actCard(id) {
  const a = S.actions.get(id);
  if (!a) return '';
  const fields = Object.entries(a.body || {}).filter(([, v]) => v != null && v !== '');
  return `<div class="dp-act ${esc(a.state)}">
    <div class="dp-act-top"><b dir="auto">${esc(a.title)}</b><span class="dp-act-state">${esc(t(STATE_TEXT[a.state] || a.state))}</span></div>
    ${a.state === 'failed' && a.result ? `<p class="dp-why" dir="auto">${esc(a.result)}</p>` : ''}
    <details><summary>${esc(t('Exactly what'))}${RISK_TEXT[a.risk] ? ` · ${esc(t(RISK_TEXT[a.risk]))}` : ''}</summary>
      <div class="mono dp-call">${esc(a.method)} ${esc(a.path)}</div>
      ${fields.length ? `<dl class="dp-fields">${fields.map(([k, v]) => `<dt class="mono">${esc(k)}</dt><dd dir="auto">${esc(typeof v === 'object' ? JSON.stringify(v) : v)}</dd>`).join('')}</dl>` : ''}</details>
    ${a.state === 'waiting' ? `<div class="dp-yesno"><button type="button" class="btn btn-human" data-yes="${a.id}">${esc(t('Yes, do it'))}</button><button type="button" class="btn" data-no="${a.id}">${esc(t('No'))}</button></div>` : ''}
    ${a.undoable ? `<button type="button" class="btn btn-sm btn-ghost" data-undo="${a.id}">${esc(t('Take it back'))}</button>` : ''}</div>`;
}
function cards(d) {
  if (!d) return '';
  const out = [];
  if (d.facts?.length) out.push(`<div class="dp-facts">${d.facts.map((f) => `<a href="${esc(f.href || '#/')}"><b class="${tone(f.tone)} ltr">${esc(f.value)}</b><span>${esc(t(f.label))}</span></a>`).join('')}</div>`);
  if (d.items?.length) out.push(`<ol class="dp-items">${d.items.map((i) => `<li><a href="${esc(i.href)}" dir="auto">${esc(i.title)}</a>${i.sub ? `<small dir="auto">${esc(i.sub)}</small>` : ''}</li>`).join('')}</ol>`);
  if (d.findings?.length) out.push(`<ul class="dp-finds">${d.findings.map((f) => `<li class="${esc(f.level)}"><a href="${esc(f.href)}"><b>${esc(t(f.title))}</b><span dir="auto">${esc(f.what)}</span></a></li>`).join('')}</ul>`);
  if (d.rows?.length) out.push(`<ul class="dp-rows">${d.rows.map((r) => `<li>${r.href ? `<a href="${esc(r.href)}" dir="auto">${esc(r.name)}</a>` : `<b dir="auto">${esc(r.name)}</b>`}<span dir="auto">${esc(r.note)}</span><em class="${tone(r.tone)}">${esc(t(r.side))}</em></li>`).join('')}</ul>`);
  if (d.report) out.push(`<div class="dp-report"><div><b>${esc(t(d.report.title))}</b><div class="dp-facts">${d.report.facts.map((f) => `<a href="${esc(f.href)}"><b class="${tone(f.tone)} ltr">${esc(f.value)}</b><span>${esc(t(f.label))}</span></a>`).join('')}</div></div><a class="btn btn-primary btn-sm" href="#/deputy?report=${d.report.id}">${esc(t('Read the report'))}</a></div>`);
  if (d.acts?.length) out.push([...new Set(d.acts)].map(actCard).join(''));
  if (d.suggest?.length) out.push(`<div class="dp-chips">${d.suggest.map((s) => `<button type="button" data-say="${esc(s)}" dir="auto">${esc(s)}</button>`).join('')}</div>`);
  if (d.href && !d.open) out.push(go(d.href, 'Open the page'));
  if (d.outside) out.push(`<p class="dp-note">${esc(t('I read something written outside the company for this, so I asked before acting on it.'))}</p>`);
  return out.join('');
}
const STARTERS = { ar: ['شنو الوضع؟', 'منو متأخر؟', 'افحص النظام', 'سوّي تقرير عن الشركة'], en: ['What is the situation?', 'Who is late?', 'Check the system', 'Make a company report'] };
function logHtml() {
  if (!S.messages.length) {
    return `<div class="dp-first"><div class="dp-orb big" data-mode="idle">${orbSvg()}</div><h3 dir="auto">${esc(lang === 'ar' ? `أنا ${nameOf()}، نائبك.` : `I am ${nameOf()}, your deputy.`)}</h3>
      <p>${esc(t('Tell me what you want, in writing or aloud. I look things up, hand out work, chase it, write reports and run the console for you.'))}</p>
      <div class="dp-chips">${STARTERS[uiLang()].map((s) => `<button type="button" data-say="${esc(s)}">${esc(s)}</button>`).join('')}</div></div>`;
  }
  return S.messages.map((m) => `<div class="dp-msg ${m.who}">${m.body.split('\n').map((l) => `<p dir="auto">${esc(l)}</p>`).join('')}${m.who === 'deputy' ? cards(m.data) : ''}</div>`).join('')
    + (S.turn?.state === 'thinking' ? `<div class="dp-msg deputy dp-thinking"><i></i><i></i><i></i></div>` : '');
}

function paint() {
  for (const v of views) {
    const log = v.querySelector('.dp-log');
    if (!log) { views.delete(v); continue; }
    const html = logHtml();
    if (log.dataset.last !== html) {
      const near = log.scrollHeight - log.scrollTop - log.clientHeight < 160 || !log.dataset.last;
      log.dataset.last = html;
      log.innerHTML = html;
      if (near) log.scrollTop = log.scrollHeight;
    }
    const p = v.querySelector('.dp-partial');
    p.textContent = S.partial; p.hidden = !S.partial;
    const h = v.querySelector('[data-dp-hands]');
    if (h) h.checked = S.hands;
  }
  paintOrbs();
}

function take(d, { fresh = false } = {}) {
  const have = new Map(S.messages.map((m) => [m.id, m]));
  const news = d.messages.filter((m) => !have.has(m.id));
  for (const m of news) have.set(m.id, m);
  S.messages = [...have.values()].sort((a, b) => a.id - b.id).slice(-120);
  if (d.actions) for (const a of d.actions) S.actions.set(a.id, a);
  S.waiting = d.waiting || []; S.turn = d.turn; S.unseen = d.unseen ?? S.unseen;
  // Read the moment it is drawn in front of somebody, so it is never counted at them.
  if (S.unseen && !document.hidden && [...views].some((v) => v.isConnected)) { S.unseen = 0; api('/api/deputy/seen', { method: 'POST', body: {} }).catch(() => {}); }
  if (fresh) {
    for (const m of news) if (m.who === 'deputy' && m.data?.open) location.hash = m.data.open.slice(1);
    const say = news.filter((m) => m.who === 'deputy' && m.id > spokenUpTo).at(-1);
    if (say && voiceTurn) { spokenUpTo = say.id; aloud(say.body); }
  }
  paint();
}

// ------------------------------------------------------------- talking to it --

const lastId = () => S.messages.at(-1)?.id || 0;
async function pull() {
  if (!S.ready || document.hidden) return;
  try {
    take(await api(`/api/deputy/since?after=${lastId()}`), { fresh: S.turn?.state === 'thinking' });
  } catch { /* the next one tries again */ }
}
function schedule() {
  clearTimeout(pollTimer);
  pollTimer = setTimeout(async () => { await pull(); schedule(); }, S.turn?.state === 'thinking' ? 900 : 20_000);
}
export async function sayTo(text, { spoken = false } = {}) {
  const words = String(text || '').trim();
  if (!words || S.busy) return;
  S.busy = true; voiceTurn = spoken;
  if (!spoken) hush();
  mode('thinking');
  try {
    const d = await api('/api/deputy/say', { method: 'POST', body: { text: words, spoken, place: location.hash.replace(/^#\/?/, '').split('?')[0] || 'home', lang: uiLang() } });
    S.busy = false;
    if (S.mode === 'thinking') mode('idle');
    take(d, { fresh: true });
  } catch (e) { S.busy = false; mode('idle'); toast(e.message, true); }
  schedule();
}
async function settle(path) {
  try { take(await api(path, { method: 'POST', body: {} })); await pull(); } catch (e) { toast(e.message, true); await pull(); }
}

// --------------------------------------------------------------------- voice --

async function aloud(text) {
  if (!S.profile.voice) { afterSpeech(); return; }
  const l = /[\u0600-\u06FF]/.test(text) ? 'ar' : 'en';
  if (!voiceFor(l, S.profile.cloudVoice)) { afterSpeech(); return; }
  mode('speaking');
  const whole = await speak(text, { lang: l, rate: S.profile.rate || 1, cloudOk: S.profile.cloudVoice, onLevel: level });
  if (S.mode === 'speaking') mode('idle');
  if (whole) afterSpeech();
}
/** Hands-free: when it has finished talking, it is the person's turn again. */
function afterSpeech() { if (S.hands && S.open && S.turn?.state !== 'thinking') setTimeout(() => { if (S.mode === 'idle') talk(); }, 250); }

export function silence() { S.hands = false; hush(); hearingNow?.cancel(); mode('idle'); S.partial = ''; paint(); }

const WHY = { 'not-allowed': 'The microphone is blocked for this site. Allow it in the browser and try again.', 'service-not-allowed': 'The microphone is blocked for this site. Allow it in the browser and try again.', NotAllowedError: 'The microphone is blocked for this site. Allow it in the browser and try again.', NotFoundError: 'No microphone was found on this device.', 'audio-capture': 'No microphone was found on this device.', network: 'The speech service could not be reached.', 'language-not-supported': 'This browser cannot recognise this language.' };
export async function talk() {
  if (S.mode === 'listening') { hearingNow?.stop(); return; }
  if (S.mode === 'speaking') { hush(); mode('idle'); }
  if (S.busy || S.mode !== 'idle') return;
  if (!S.open && !views.size) openDeputy();
  if (!window.isSecureContext) { toast(t('A browser gives the microphone only to a secure address (https, or localhost).'), true); return; }
  ear = await earFor({ server: S.hearing.server, cloudOk: S.profile.cloudVoice, lang: uiLang() });
  if (ear.kind === null) { toast(t('This browser cannot listen, and the server has no speech model. Set WHISPER_MODEL, or use Chrome, Edge or Safari.'), true); return; }
  if (ear.kind === 'ask') { askConsent(); return; }
  mode('listening');
  let words = '';
  try {
    hearingNow = listen({ ear, lang: uiLang(), onLevel: level, onPartial: (p) => { S.partial = p; paint(); }, onHeard: () => mode('hearing') });
    words = await hearingNow.done;
  } catch (e) { S.hands = false; toast(t(WHY[e.name] || WHY[e.message] || 'I could not hear that.') , true); }
  hearingNow = null; S.partial = ''; level(0); mode('idle'); paint();
  if (words) await sayTo(words, { spoken: true });
  // Silence ends hands-free, or a room with nobody in it would be listened to all day.
  else { S.hands = false; paint(); }
}
function askConsent() {
  const v = [...views].at(-1);
  const box = v?.querySelector('.dp-consent');
  if (!box) return;
  box.hidden = false;
  box.innerHTML = `<b>${esc(t('Before I can hear you'))}</b><p>${esc(t('This server has no speech model yet, and this browser cannot recognise speech on its own. It can use its maker’s service instead: what you say to me would be sent to them (Google, Microsoft or Apple). Typing never leaves the company.'))}</p>
    <div class="dp-yesno"><button type="button" class="btn btn-primary btn-sm" data-c="y">${esc(t('Allow it'))}</button><button type="button" class="btn btn-sm" data-c="n">${esc(t('No, I will type'))}</button></div>`;
  box.querySelector('[data-c="y"]').addEventListener('click', async () => {
    box.hidden = true;
    try { S.profile = await api('/api/deputy/profile', { method: 'POST', body: { cloudVoice: true } }); talk(); } catch (e) { toast(e.message, true); }
  });
  box.querySelector('[data-c="n"]').addEventListener('click', () => { box.hidden = true; v.querySelector('textarea')?.focus(); });
  box.querySelector('button').focus();
}

// ----------------------------------------------------------------- the views --

/** Put the conversation inside `host`. The panel and the full page both use this. */
export function mountTalk(host) {
  const id = `dp-in-${Math.random().toString(36).slice(2, 7)}`;
  host.innerHTML = `<div class="dp-log" role="log" aria-live="polite" aria-label="${esc(t('Conversation'))}" tabindex="0"></div>
    <div class="dp-consent" hidden></div><p class="dp-partial" dir="auto" hidden></p>
    <form class="dp-form"><label class="sr-only" for="${id}">${esc(t('Tell your deputy'))}</label>
      <textarea id="${id}" rows="1" maxlength="4000" dir="auto" placeholder="${esc(t('Tell me what you need…'))}"></textarea>
      <button type="button" class="dp-mic" data-dp-mic aria-pressed="false" aria-label="${esc(t('Speak'))}"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg></button>
      <button type="submit" class="dp-send" aria-label="${esc(t('Send'))}"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button></form>
    <label class="dp-hands"><input type="checkbox" data-dp-hands> ${esc(t('Hands-free: keep listening after each answer'))}</label>`;
  views.add(host);
  const box = host.querySelector('textarea');
  const form = host.querySelector('form');
  const grow = () => { box.style.height = 'auto'; box.style.height = `${Math.min(150, box.scrollHeight)}px`; };
  // dir=auto on an empty box reads left to right, whatever its placeholder says.
  const side = () => { box.dir = box.value ? 'auto' : document.documentElement.dir; };
  side();
  box.addEventListener('input', () => { grow(); side(); });
  // Enter sends, as in every chat; an input method choosing a word is not Enter.
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
  form.addEventListener('submit', (e) => { e.preventDefault(); const w = box.value; if (!w.trim() || S.busy) return; box.value = ''; grow(); side(); sayTo(w); });
  host.querySelector('[data-dp-mic]').addEventListener('click', () => talk());
  host.querySelector('[data-dp-hands]').addEventListener('change', (e) => { S.hands = e.target.checked; if (S.hands) talk(); else silence(); });
  host.addEventListener('click', (e) => {
    const b = e.target.closest('[data-yes],[data-no],[data-undo],[data-say]');
    if (!b) return;
    b.disabled = true;
    if (b.dataset.yes) settle(`/api/deputy/actions/${b.dataset.yes}/confirm`);
    else if (b.dataset.no) settle(`/api/deputy/actions/${b.dataset.no}/cancel`);
    else if (b.dataset.undo) settle(`/api/deputy/actions/${b.dataset.undo}/undo`);
    else sayTo(b.dataset.say);
  });
  paint();
  return host;
}

export function openDeputy() {
  if (location.hash.startsWith('#/deputy')) { $('#view textarea')?.focus(); return; }
  if (!S.ready) return;
  S.open = true;
  let p = $('#dp-panel');
  if (!p) {
    p = document.createElement('section');
    p.id = 'dp-panel'; p.className = 'dp-panel';
    p.setAttribute('role', 'dialog');
    p.innerHTML = `<header><div class="dp-orb" data-mode="idle">${orbSvg()}</div><div><b dir="auto">${esc(nameOf())}</b><small data-dp-mode aria-live="polite"></small></div>
      <a class="dp-hbtn" href="#/deputy" aria-label="${esc(t('Open the full page'))}" title="${esc(t('Open the full page'))}"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14 4h6v6M20 4l-8 8M10 4H4v16h16v-6"/></svg></a>
      <button type="button" class="dp-hbtn" data-dp-close aria-label="${esc(t('Close'))}"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header><div class="dp-talk"></div>`;
    p.setAttribute('aria-label', t('Your deputy'));
    document.body.appendChild(p);
    p.querySelector('[data-dp-close]').addEventListener('click', closeDeputy);
    p.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); if (S.mode !== 'idle') silence(); else closeDeputy(); } });
    mountTalk(p.querySelector('.dp-talk'));
  }
  $('#dp-fab')?.setAttribute('aria-expanded', 'true');
  document.documentElement.classList.add('dp-open');
  requestAnimationFrame(() => { p.classList.add('in'); p.querySelector('.dp-log').scrollTop = 1e6; p.querySelector('textarea').focus({ preventScroll: true }); });
  pull();
}
export function closeDeputy() {
  silence();
  S.open = false;
  const p = $('#dp-panel');
  if (p) { views.delete(p.querySelector('.dp-talk')); p.remove(); }
  document.documentElement.classList.remove('dp-open');
  $('#dp-fab')?.setAttribute('aria-expanded', 'false');
  $('#dp-fab')?.focus({ preventScroll: true });
  paintOrbs();
}
export function setProfileLocal(p) { S.profile = p; paint(); }
export function resetTalk(d) { S.messages = []; S.actions.clear(); take(d); }

/** Called at sign-in, and again when the language changes. */
export async function startDeputy() {
  if (!currentUser || !hasPermC('deputy.view') || !hasPermC('deputy.use')) return;
  let d;
  try { d = await api('/api/deputy'); } catch { return; }
  S.profile = d.profile; S.hearing = d.hearing; S.brain = d.brain; S.ready = true;
  // It speaks first some mornings, so it has to know in which language.
  if (!d.profile.lang) api('/api/deputy/profile', { method: 'POST', body: { lang: uiLang() } }).catch(() => {});
  spokenUpTo = d.messages.at(-1)?.id || 0;
  take(d);
  schedule();
  if ($('#dp-fab')) return;
  const b = document.createElement('button');
  b.type = 'button'; b.id = 'dp-fab'; b.className = 'dp-fab';
  b.setAttribute('aria-expanded', 'false');
  b.setAttribute('aria-label', `${t('Your deputy')} (D)`);
  b.title = `${t('Your deputy')} (D)`;
  b.innerHTML = `<span class="dp-orb" data-mode="idle">${orbSvg()}</span><span class="dp-unseen" id="dp-unseen" hidden></span>`;
  b.addEventListener('click', () => (S.open ? closeDeputy() : openDeputy()));
  document.body.appendChild(b);
  const place = () => { const here = location.hash.startsWith('#/deputy'); document.documentElement.classList.toggle('dp-here', here); if (here && S.open) { const hands = S.hands; closeDeputy(); S.hands = hands; } };
  window.addEventListener('hashchange', place); place();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pull(); });
  paintOrbs();
}
