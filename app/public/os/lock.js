// The lock. The server stops answering this session first; what is drawn here
// only says so.
import { esc } from '/core/dom.js';
import { api } from '/services/api.js';
import { currentUser, TOKEN_KEY } from '/state/session.js';
import { t, lang } from '/i18n.js';
import { root, framed } from './bus.js';

let up = null;
export async function lock() { if (framed) { root.deskLock?.(); return; } try { await api('/api/auth/lock', { method: 'POST', body: {} }); } catch { return; } showLock(); }
export function showLock(user = currentUser) {
  if (framed) { root.deskLock?.(true); return; }
  if (up) return;
  up = document.createElement('div'); up.className = 'lockscreen'; up.setAttribute('role', 'dialog'); up.setAttribute('aria-modal', 'true'); up.setAttribute('aria-label', t('Locked')); up.dataset.noI18n = '';
  up.innerHTML = `<div class="lk-time"><b></b><span></span></div><form><p>${esc(user?.displayName || user?.username || '')}</p><input type="password" autocomplete="current-password" required aria-label="${esc(t('Password'))}" placeholder="${esc(t('Password'))}"><button class="btn btn-primary">${esc(t('Unlock'))}</button><div role="alert"></div><button type="button" class="btn btn-ghost" data-out>${esc(t('Sign out'))}</button></form>`;
  document.body.append(up); document.documentElement.classList.add('is-locked'); document.querySelectorAll('body > *').forEach((x) => { if (x !== up) x.inert = true; });
  const tick = () => { const d = new Date(); const loc = lang === 'ar' ? 'ar-IQ-u-nu-latn-hc-h23' : 'en-GB'; up.querySelector('b').textContent = d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' }); up.querySelector('span').textContent = d.toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long' }); }; tick(); const h = setInterval(tick, 5000);
  const f = up.querySelector('form'); f.querySelector('input').focus();
  // A fresh page is the honest way back in: nothing drawn before the lock is trusted to be current. But work left open would be lost with it, so windows stay and only the line is opened again.
  f.addEventListener('submit', async (e) => { e.preventDefault(); const i = f.querySelector('input'); try { await api('/api/auth/unlock', { method: 'POST', body: { password: i.value } }); } catch (x) { f.querySelector('[role=alert]').textContent = t(x.message); i.value = ''; i.focus(); return; } clearInterval(h); up.remove(); up = null; document.documentElement.classList.remove('is-locked'); document.querySelectorAll('body > *').forEach((x) => { x.inert = false; }); if (!currentUser) location.reload(); else root.deskWake?.(); });
  f.querySelector('[data-out]').addEventListener('click', async () => { try { await api('/api/auth/logout', { method: 'POST', body: {} }); } catch { /* it ends either way */ } localStorage.removeItem(TOKEN_KEY); location.reload(); });
}
