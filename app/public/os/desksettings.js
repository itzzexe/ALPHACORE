// The lines out of the desk, and who may be reached through them.
import { esc, toast } from '/core/dom.js';
import { api } from '/services/api.js';
import { t } from '/i18n.js';
import { attempt, fld, mount, post, say } from './kit.js';

export async function render() {
  const el = mount('', 'scroll', { keys: false }); const paint = (d) => {
    const v = d.values; const line = (k, title, text) => `<section class="set"><div><h3>${say(title)}</h3><p>${say(text)}</p></div><button type="button" class="btn ${d[k] === 'live' ? '' : 'btn-primary'}" data-line="${k}" data-on="${d[k] === 'live' ? 0 : 1}">${say(d[k] === 'live' ? 'Switch off' : 'Switch on')}</button></section>`; const inp = (k, label, hint, more = 'dir="ltr"') => `${fld(k, label, `<input ${more} value="${esc(v[k] || '')}">`)}<p class="quiet">${say(hint)}</p>`;
    el.innerHTML = `<div class="sets"><header><h2>${say('Mail, calls and browsing')}</h2></header>${line('mail', 'Mail outside the company', 'People may add their own mailboxes and write to the world. Letters between colleagues never need this.')}${line('surf', 'Browsing', 'A real browser runs on this server for each person who opens it. The names of the sites are recorded; a site sees this server’s address.')}
      <form class="set-form"><h3>${say('Calls across the internet')}</h3>${inp('STUN_PORT', 'Port for finding addresses (UDP)', 'Open this port on the server and two people at home can find each other. Empty means calls work on one network only. Takes effect after a restart.')}${inp('STUN_HOST', 'Public name of this server', 'Only if it differs from the address people open the console with.')}${inp('TURN_URL', 'Relay', 'For people behind strict networks: turn:name:3478. The relay is a program of your own, coturn for example.')}${fld('TURN_SECRET', 'Relay secret', `<input type="password" autocomplete="off" placeholder="${d.turnSecret ? '••••••••' : ''}">`)}<h3>${say('The browser')}</h3>${inp('CHROME_PATH', 'Where Chrome is', 'Empty means the usual places are searched.')}${inp('SURF_MAX', 'People browsing at once', 'Each takes some 400 MB of the server’s memory.')}${inp('SURF_SEARCH', 'Search address', 'With %s where the words go.')}<button class="btn btn-primary">${say('Save')}</button></form></div>`;
  };
  el.addEventListener('click', attempt(async (e) => { const b = e.target.closest('[data-line]'); if (!b) return; await post('/api/desk/outside', { what: b.dataset.line, on: b.dataset.on === '1' }); paint(await api('/api/desk/settings')); }));
  el.addEventListener('submit', attempt(async (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); if (!f.TURN_SECRET) delete f.TURN_SECRET; paint(await post('/api/desk/settings', f)); toast(t('Saved')); })); paint(await api('/api/desk/settings'));
}
