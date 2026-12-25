// The telephone's own page: who can be rung, the rooms that stand open, and
// what was missed.
import { esc, toast } from '/core/dom.js';
import { api } from '/services/api.js';
import { ago, hashParam } from '/components/ui.js';
import { t } from '/i18n.js';
import { ask, attempt, fld, ico, mount, post, say, sure } from './kit.js';
import { hear, root } from './bus.js';

const full = (l) => `${location.origin}${l}`;
export const showLink = (link) => ask({ title: 'A link for somebody outside', plain: true, ok: 'Done', body: `<p>${say('Whoever has it can knock; you let them in. It is shown once.')}</p><div class="copy"><input readonly value="${esc(full(link))}" dir="ltr" aria-label="${say('Link')}"><button type="button" class="btn">${say('Copy')}</button></div>`, ready: (d) => { d.querySelector('.copy button').onclick = async () => { d.querySelector('input').select(); try { await navigator.clipboard.writeText(full(link)); toast(t('Copied')); } catch { document.execCommand('copy'); } }; } });
export async function render() {
  const el = mount(`<div class="calls"><header class="app-bar"><h2>${say('Calls')}</h2><span class="grow"></span><button type="button" class="btn" data-c="link">${ico('link')} ${say('Meet somebody outside')}</button><button type="button" class="btn btn-primary" data-c="room">${ico('video')} ${say('New meeting')}</button></header><div class="cl-cols"><section><h3>${say('Colleagues')}</h3><input type="search" class="cl-find" placeholder="${say('Search')}" aria-label="${say('Search')}"><div class="cl-people"></div></section><section><h3>${say('Open meetings')}</h3><div class="cl-open"></div><h3>${say('Earlier')}</h3><div class="cl-past"></div><p class="quiet cl-note"></p></section></div></div>`, 'scroll', { keys: false });
  // The telephone loads after the page does; somebody quick can be here first.
  let call; const guard = attempt(async (fn) => { for (let i = 0; !root.deskCall && i < 40; i++) await new Promise((r) => setTimeout(r, 100)); call = root.deskCall; if (!call) throw new Error('Calls are not ready yet'); return fn(); });
  const paint = async () => {
    const d = await api('/api/calls'); if (!el.isConnected) return; const seen = (n) => n.slice(0, 1);
    el.querySelector('.cl-people').innerHTML = d.people.map((p) => `<div class="who-row" data-hay="${esc(`${p.name} ${p.username}`.toLowerCase())}"><i class="av ${p.here ? 'here' : ''}" aria-hidden="true">${esc(seen(p.name))}</i><span><b dir="auto">${esc(p.name)}</b><small>${say(p.here ? 'At their desk' : 'Away')}</small></span><button type="button" class="ib" data-ring="${esc(p.username)}" data-v="0" aria-label="${say('Voice call')}: ${esc(p.name)}" title="${say('Voice call')}">${ico('phone')}</button><button type="button" class="ib" data-ring="${esc(p.username)}" data-v="1" aria-label="${say('Video call')}: ${esc(p.name)}" title="${say('Video call')}">${ico('video')}</button></div>`).join('') || `<p class="quiet">${say('No colleagues yet. Add people in Users.')}</p>`;
    el.querySelector('.cl-open').innerHTML = d.open.map((r) => `<div class="cl-room"><b dir="auto">${esc(r.title)}</b><small>${r.inside.length ? esc(r.inside.join(', ')) : say('Nobody inside')}</small><span><button type="button" class="btn btn-sm btn-primary" data-join="${r.code}">${say('Join')}</button>${r.mine ? `<button type="button" class="btn btn-sm" data-guest="${r.code}">${say('Link')}</button><button type="button" class="btn btn-sm" data-end="${r.code}">${say('Close')}</button>` : ''}</span></div>`).join('') || `<p class="quiet">${say('None now.')}</p>`;
    el.querySelector('.cl-past').innerHTML = d.past.map((r) => `<div class="who-row ${r.missed ? 'missed' : ''}">${ico('phone')}<span><b dir="auto">${esc(r.title)}</b><small>${r.missed ? `${say('Missed')} · ` : ''}${esc(ago(r.at))}</small></span></div>`).join('') || `<p class="quiet">${say('Nothing here yet.')}</p>`;
    el.querySelector('.cl-note').textContent = `${t('Sound and picture go straight between the browsers, sealed. A meeting holds eight.')}${d.relay ? '' : ` ${t('No relay is set: between two strict networks a call may not get through.')}`}`;
    filter();
  };
  const filter = () => { const v = el.querySelector('.cl-find').value.trim().toLowerCase(); el.querySelectorAll('[data-hay]').forEach((x) => { x.hidden = !x.dataset.hay.includes(v); }); }; el.querySelector('.cl-find').addEventListener('input', filter);
  el.addEventListener('click', attempt(async (e) => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.ring) await guard(() => call.start({ to: [d.ring], video: d.v === '1' })); else if (d.join) await guard(() => call.join(d.join)); else if (d.guest) { if (await sure('A new link', 'The link given out before stops working.', 'Make it')) await showLink((await post(`/api/calls/${d.guest}/link`)).guestLink); } else if (d.end) { if (await sure('Close this meeting', 'Everybody inside is sent out, and its link stops working.', 'Close it')) await post(`/api/calls/${d.end}/end`); } else if (d.c) { const f = await ask({ title: d.c === 'link' ? 'Meet somebody outside' : 'New meeting', ok: 'Start', body: fld('title', 'What is it about?', '<input maxlength="120">') }); if (!f) return; await guard(async () => { const c = await call.start({ title: f.title, kind: 'room', guests: d.c === 'link' }); if (c.guestLink) await showLink(c.guestLink); }); } else return;
    await paint();
  }));
  await paint(); hear('presence', el, () => paint().catch(() => {})); hear('calls-changed', el, () => paint().catch(() => {}));
  const want = hashParam('room'); if (want) { history.replaceState(null, '', `${location.pathname}${location.search}#/calls`); guard(() => call.join(want)); }
}
