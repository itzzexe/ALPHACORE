// The telephone, in the outer page: it rings whatever window is in front, and
// a call goes on while the windows under it come and go.
import { esc, toast } from '/core/dom.js';
import { api } from '/services/api.js';
import { currentUser, hasPermC } from '/state/session.js';
import { t } from '/i18n.js';
import { ask, asDataUrl, attempt, ico, post, say } from './kit.js';
import { deliver, hear, root, speak } from './bus.js';
import { Room } from './room.js';

let room = null; const rings = new Map();
const line = (code) => (o) => speak({ type: 'call', code, ...o });
const me = () => currentUser.displayName || currentUser.username;

export function startCalls() {
  if (!hasPermC('desk.use')) return;
  root.deskCall = { start, join, busy: () => Boolean(room) };
  hear('call', null, (m) => {
    if (m.op === 'ring') { ring(m); return; } if (m.op === 'ring-over') { unring(m.code); return; }
    if (room && (!m.code || m.code === room.code)) room.hear(m);
  });
  // The line dropped and came back: the server has already emptied our seat, so ask for it again.
  hear('hello', null, () => { if (room?.you) line(room.code)({ op: 'join' }); });
  window.addEventListener('pagehide', () => room?.leave());
  const old = root.deskWake; root.deskWake = () => old?.();
}
async function enter(code, title, video) {
  if (room) { if (room.code === code) return; room.leave(); }
  const r = new Room({ code, title, video, staff: true, me: me(), send: line(code), ice: () => api(`/api/calls/ice?host=${encodeURIComponent(location.host)}`), invite: () => bring(code), minutes: hasPermC('minutes.manage') ? kept : null, done: () => { if (room === r) room = null; deliver({ type: 'calls-changed' }); } });
  room = r; r.enter = () => line(code)({ op: 'join' }); await r.open();
}
/** o: { title, to, guests, video } → what the server made, with the guest link if one was asked for */
async function start(o) { const c = await post('/api/calls', o); enter(c.code, c.title, o.video !== false); if (c.unreachable?.length && !c.guestLink) toast(t('Nobody is at their desk there. They will see that you called.')); return c; }
const join = (code, title = '', video = true) => enter(code, title, video);
const bring = attempt(async (code) => { const { people } = await api('/api/calls'); await ask({ title: 'Bring somebody in', plain: true, ok: 'Done', body: `<div class="who-list">${people.map((p) => `<div class="who-row"><span>${esc(p.name)}${p.here ? ` <i class="here" title="${say('At their desk')}"></i>` : ''}</span><button type="button" class="btn btn-sm" data-u="${esc(p.username)}">${say('Ring')}</button></div>`).join('')}</div>`, ready: (d) => d.addEventListener('click', attempt(async (e) => { const u = e.target.dataset.u; if (!u) return; await post(`/api/calls/${code}/invite`, { to: u }); e.target.disabled = true; e.target.textContent = t('Ringing…'); })) }); });
async function kept(blob, title, names) {
  const yes = await ask({ title: 'The recording', ok: 'Write the minutes', body: `<p>${say('Hand it to the minutes secretary? It is written down on this server and nowhere else.')}</p><p><a class="btn btn-sm" download="${esc(title)}.webm" href="${URL.createObjectURL(blob)}">${say('Save the recording')}</a></p>` });
  if (yes) try { const data = (await asDataUrl(blob)).split(',')[1]; await post('/api/minutes', { title, attendees: names.join(', '), upload: { name: `call.${blob.type.split('/')[1]}`, mime: blob.type, data } }); toast(t('The recording is with the minutes secretary')); } catch (e) { toast(t(e.message), true); }
}

// ----------------------------------------------------------------- ringing --

let bell = null;
/** Two soft notes, made here: no file, and nothing plays until the person has touched the page. */
function chime(on) {
  if (!on) { clearInterval(bell?.h); bell?.ac.close().catch(() => {}); bell = null; return; } if (bell) return;
  const ac = new AudioContext(); const note = (f, at) => { const o = ac.createOscillator(); const g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.12, at + 0.03); g.gain.exponentialRampToValueAtTime(0.001, at + 0.7); o.connect(g).connect(ac.destination); o.start(at); o.stop(at + 0.75); }; const go = () => { note(660, ac.currentTime); note(880, ac.currentTime + 0.22); }; go(); bell = { ac, h: setInterval(go, 2200) };
}
function ring(m) {
  unring(m.code); if (document.documentElement.classList.contains('is-locked')) return; const d = document.createElement('div'); d.className = 'ringing'; d.dataset.noI18n = ''; d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-label', t('Incoming call'));
  d.innerHTML = `<i class="av" aria-hidden="true">${esc([...m.from.name][0])}</i><div><b dir="auto">${esc(m.from.name)}</b><span>${say(m.video ? 'Video call' : 'Voice call')}</span></div><button type="button" class="rb hang" data-a="no" aria-label="${say('Not now')}" title="${say('Not now')}">${ico('hang')}</button><button type="button" class="rb yes" data-a="yes" aria-label="${say('Answer')}" title="${say('Answer')}">${ico(m.video ? 'video' : 'phone')}</button>`;
  d.addEventListener('click', (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return; unring(m.code); if (a === 'yes') enter(m.code, m.title, m.video); else line(m.code)({ op: 'decline' }); }); document.body.append(d); rings.set(m.code, d); chime(true); d.querySelector('.yes').focus();
}
function unring(code) { rings.get(code)?.remove(); rings.delete(code); if (!rings.size) chime(false); }
