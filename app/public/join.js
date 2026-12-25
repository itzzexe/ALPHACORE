// The door for somebody outside: a name, a knock, and the one call the link
// is for. Nothing of the company is loaded or asked for here.
import { t, applyLang, lang, setLang } from '/i18n.js';
import { esc } from '/core/dom.js';
import { Room } from '/os/room.js';

applyLang(); const host = document.getElementById('join'); const say = (s) => esc(t(s));
const [room, key] = location.hash.slice(1).split('.');
// The key is a credential: it leaves the address bar, and so the history, at once. A reload still finds it.
try { if (key) { sessionStorage.setItem('join', `${room}.${key}`); history.replaceState(null, '', location.pathname); } } catch { /* it stays in the address */ }
const kept = (() => { try { return (sessionStorage.getItem('join') || '').split('.'); } catch { return []; } })();
const R = room || kept[0]; const K = key || kept[1];

function door(message = '') {
  document.title = t('Meeting');
  host.innerHTML = R && K ? `<form class="door"><h1>${say('You are invited to a meeting')}</h1><p>${say('Say who you are. Somebody inside will let you in.')}</p><label for="who">${say('Your name')}</label><input id="who" required maxlength="60" autocomplete="name"><div class="door-row"><label><input type="checkbox" id="cam" checked> ${say('With my camera')}</label></div><button class="btn btn-primary">${say('Knock')}</button><p role="alert">${esc(message)}</p><p class="quiet">${say('Sound and picture go straight between the browsers. If somebody records, you are told.')}</p><button type="button" class="btn btn-ghost" id="lng">${lang === 'ar' ? 'English' : 'العربية'}</button></form>` : `<div class="door"><h1>${say('This link is not complete')}</h1><p>${say('Ask whoever sent it for a new one.')}</p></div>`;
  document.getElementById('lng')?.addEventListener('click', () => { setLang(lang === 'ar' ? 'en' : 'ar'); door(); });
  host.querySelector('form')?.addEventListener('submit', (e) => { e.preventDefault(); knock(document.getElementById('who').value, document.getElementById('cam').checked).catch((x) => door(t(x.message))); });
}
async function knock(name, video) {
  const res = await fetch('/join-api/knock', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ room: R, key: K, name }) }); const p = await res.json(); if (!res.ok) throw new Error(p.error);
  host.innerHTML = ''; let ws = null; const send = (o) => { if (ws?.readyState === 1) ws.send(JSON.stringify({ type: 'call', ...o })); };
  const call = new Room({ code: p.code, title: p.title, video, staff: false, me: name, send, ice: async () => ({ iceServers: p.iceServers }), done: (why) => { ws?.close(); door(why ? t(why) : ''); } });
  // The camera is settled before the knock, so nobody is let in to a black square and a question from the browser.
  call.enter = () => { ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/live?guest=${encodeURIComponent(p.pass)}`); ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.type === 'call') call.hear(m); }; ws.onclose = () => call.close('The line dropped. Knock again.'); };
  await call.open();
}
door();
