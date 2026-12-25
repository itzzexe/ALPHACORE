// The deputy's own page, the control room, and the institution kits — the
// three places an organisation is directed from.
import { $, esc, toast, view } from '../core/dom.js';
import { api } from '../services/api.js';
import { currentUser, hasPermC } from '../state/session.js';
import { deputyState, mountTalk, nameOf, orbSvg, resetTalk, setProfileLocal } from '../core/deputy.js';
import { voiceFor } from '../services/voice.js';
import { t, lang } from '/i18n.js';
import { ago, hashParam, kpi, spark, tabs } from '../components/ui.js';

const tone = (x) => (x === 'bad' ? 't-bad' : x === 'warn' ? 't-human' : x === 'ok' ? 't-ok' : '');
const num = (v) => (typeof v === 'number' ? v.toLocaleString('en-US', { maximumFractionDigits: 2 }) : v);
const when = (s) => new Date(`${s.replace(' ', 'T')}Z`).toLocaleString(lang === 'ar' ? 'ar-IQ-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const field = (id, label, html) => `<div><label class="fl" for="${id}">${esc(t(label))}</label>${html}</div>`;
let tab = 'reports';

// ================================================================ the deputy ==

export async function renderDeputy() {
  const report = hashParam('report');
  if (report) return renderReport(report);
  const d = await api('/api/deputy');
  const p = d.profile;
  view.innerHTML = `<div class="dp-page">
    <section class="panel dp-main" aria-label="${esc(t('Conversation'))}">
      <header class="dp-main-head"><div class="dp-orb big" data-mode="idle">${orbSvg()}</div>
        <div><h2 dir="auto">${esc(nameOf())}</h2><p data-dp-mode aria-live="polite"></p></div></header>
      <div class="dp-talk"></div></section>
    <aside class="dp-side">
      ${!d.brain.ready ? `<div class="callout human">${esc(t('No model is connected, so I understand direct commands only.'))} <a href="#/localai">${esc(t('Connect one'))}</a></div>` : ''}
      ${tabs([['reports', 'Reports', d.reports.length || ''], ['acts', 'What I did', ''], ['memory', 'What I remember', d.facts.length || ''], ['settings', 'Settings', '']], tab)}
      <div class="panel" id="dp-side-body"></div></aside></div>`;
  mountTalk(view.querySelector('.dp-talk'));
  const body = $('#dp-side-body');
  const post = (path, b = {}) => api(path, { method: 'POST', body: b });
  const draw = async () => {
    view.querySelectorAll('[data-tab]').forEach((b) => { b.classList.toggle('on', b.dataset.tab === tab); b.classList.toggle('active', b.dataset.tab === tab); b.setAttribute('aria-selected', b.dataset.tab === tab ? 'true' : 'false'); });
    if (tab === 'reports') {
      body.innerHTML = `<p class="sub">${esc(t('Written from the record at the moment you ask; no model touches a figure. What your account may not see is left out, and the report says so.'))}</p>
        <div class="dp-kinds">${d.kinds.map((k) => `<button type="button" class="btn" data-make="${k.id}">${esc(t(k.title))}</button>`).join('')}</div>
        ${d.reports.length ? `<ul class="dp-list">${d.reports.map((r) => `<li><a href="#/deputy?report=${r.id}">${esc(t(r.title))}</a><span class="sub">${esc(when(r.created_at))}</span></li>`).join('')}</ul>` : `<div class="empty">${esc(t('No reports yet.'))}</div>`}`;
      body.querySelectorAll('[data-make]').forEach((b) => b.addEventListener('click', async () => { b.disabled = true; try { const r = await post('/api/deputy/reports', { kind: b.dataset.make }); location.hash = `#/deputy?report=${r.id}`; } catch (e) { toast(e.message, true); b.disabled = false; } }));
    } else if (tab === 'acts') {
      const { actions } = await api('/api/deputy/log');
      if (tab !== 'acts' || !body.isConnected) return;
      const S = { done: ['Done', 't-ok'], failed: ['Did not happen', 't-bad'], waiting: ['Waiting for your yes', 't-human'], cancelled: ['Cancelled', ''], expired: ['Expired unanswered', ''], undone: ['Taken back', ''], doing: ['Doing it…', ''] };
      body.innerHTML = actions.length ? `<ul class="dp-list acts">${actions.map((a) => `<li><div><b dir="auto">${esc(a.title)}</b><span class="mono sub">${esc(a.method)} ${esc(a.path)}</span></div><span class="${S[a.state]?.[1] || ''}">${esc(t(S[a.state]?.[0] || a.state))}</span><span class="sub">${ago(a.at)}</span></li>`).join('')}</ul>`
        : `<div class="empty">${esc(t('Nothing yet. Everything I do for you will be listed here, and in the audit log under your name.'))}</div>`;
    } else if (tab === 'memory') {
      body.innerHTML = `<p class="sub">${esc(t('Things you asked me to remember. Say “remember that…” to add one. Nobody else sees them.'))}</p>${d.facts.length ? `<ul class="dp-list">${d.facts.map((f) => `<li><span dir="auto">${esc(f.fact)}</span><button type="button" class="btn btn-sm btn-ghost" data-forget="${f.id}">${esc(t('Forget'))}</button></li>`).join('')}</ul>` : `<div class="empty">${esc(t('Nothing yet.'))}</div>`}
        <div class="inline dp-gap"><button type="button" class="btn btn-sm" id="dp-clear">${esc(t('Delete this conversation'))}</button></div>`;
      body.querySelectorAll('[data-forget]').forEach((b) => b.addEventListener('click', async () => { try { d.facts = (await post(`/api/deputy/facts/${b.dataset.forget}/forget`)).facts; draw(); } catch (e) { toast(e.message, true); } }));
      $('#dp-clear').addEventListener('click', async () => { if (!confirm(t('Delete the whole conversation? What was done stays in the audit log.'))) return; try { resetTalk(await post('/api/deputy/clear')); toast(t('Deleted')); } catch (e) { toast(e.message, true); } });
    } else {
      const opt = (v, cur, label) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${esc(t(label))}</option>`;
      const chk = (id, on, label) => `<label class="dp-check"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}> <span>${esc(t(label))}</span></label>`;
      const l = lang === 'ar' ? 'ar' : 'en';
      body.innerHTML = `<form id="dp-set" class="dp-set">
        <fieldset><legend>${esc(t('How much I do without asking'))}</legend>
          ${[['ask', 'Ask me about everything', 'I propose; you say yes to each act.'], ['act', 'Do the everyday, ask about the rest', 'Tasks, notes and assignments at once; stopping, cancelling and announcing wait for your yes.'], ['full', 'Do everything inside the company', 'Whatever your account may do inside the company, at once.']].map(([v, a, b]) => `<label class="dp-level"><input type="radio" name="level" value="${v}" ${p.level === v ? 'checked' : ''}><span><b>${esc(t(a))}</b><small>${esc(t(b))}</small></span></label>`).join('')}
          <p class="sub">${esc(t('At every level I ask before money moves, somebody’s job or pay changes, something is signed, or a word leaves the company. Passwords and keys are typed on their own page, never told to me.'))}</p></fieldset>
        <div class="fields">
          ${field('dps-name', 'My name', `<input id="dps-name" maxlength="40" value="${esc(p.name)}" placeholder="${esc(lang === 'ar' ? 'نور' : 'Noor')}" dir="auto">`)}
          ${field('dps-address', 'How I address you', `<input id="dps-address" maxlength="40" value="${esc(p.address)}" dir="auto">`)}
          ${field('dps-tone', 'Manner', `<select id="dps-tone">${opt('warm', p.tone, 'Warm')}${opt('formal', p.tone, 'Formal')}${opt('brief', p.tone, 'Brief')}</select>`)}
          ${field('dps-rate', 'Speaking speed', `<input id="dps-rate" type="range" min="0.6" max="1.6" step="0.1" value="${p.rate}">`)}
          ${field('dps-from', 'Quiet from (hour)', `<input id="dps-from" type="number" min="0" max="23" value="${p.quietFrom}">`)}
          ${field('dps-to', 'Until (hour)', `<input id="dps-to" type="number" min="0" max="23" value="${p.quietTo}">`)}
        </div>
        ${chk('dps-voice', p.voice, 'Answer aloud when I speak to you')}
        ${chk('dps-pro', p.proactive, 'Speak first: the morning, the end of the day, and anything critical')}
        ${chk('dps-cloud', p.cloudVoice, 'Let the browser maker’s speech service hear and speak, when nothing on this server or device can')}
        <ul class="dp-ears"><li class="${d.hearing.server ? 't-ok' : ''}">${esc(t(d.hearing.server ? 'This server can recognise speech: nothing you say leaves it.' : 'This server has no speech model. Set WHISPER_MODEL and nothing you say will leave it.'))}</li>
          <li class="${voiceFor(l, false) ? 't-ok' : ''}">${esc(t(voiceFor(l, false) ? 'This device has a voice for this language.' : 'This device has no voice for this language. Install one in the system’s language settings.'))}</li></ul>
        <div class="inline dp-gap"><button class="btn btn-primary" type="submit">${esc(t('Save'))}</button></div></form>
        ${hasPermC('settings.manage') ? `<form id="dp-ear" class="dp-set dp-gap"><h3>${esc(t('Hearing on this server'))}</h3><p class="sub">${esc(t('With whisper.cpp installed here, speech becomes text on this machine, for the deputy and for the minutes. For Arabic use a multilingual model, not one ending in .en.'))}</p>
          ${field('dpe-model', 'Model file, full path (WHISPER_MODEL)', `<input id="dpe-model" class="mono" dir="ltr" value="${esc(d.hearing.model || '')}" placeholder="/opt/whisper/ggml-small.bin">`)}
          ${field('dpe-bin', 'The whisper-cli program, if it is not on the PATH (WHISPER_BIN)', `<input id="dpe-bin" class="mono" dir="ltr" value="${esc(d.hearing.bin || '')}">`)}
          <div class="inline"><button class="btn" type="submit">${esc(t('Save'))}</button></div></form>` : ''}`;
      $('#dp-ear')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          for (const [key, id] of [['WHISPER_MODEL', '#dpe-model'], ['WHISPER_BIN', '#dpe-bin']]) await post('/api/settings', { key, value: $(id).value.trim() });
          const now = (await api('/api/deputy')).hearing;
          toast(t(now.server || !now.model ? 'Saved' : 'Saved, but no file was found at that path.'), !now.server && Boolean(now.model));
          Object.assign(deputyState().hearing, now); renderDeputy();
        } catch (err) { toast(err.message, true); }
      });
      $('#dp-set').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const next = await post('/api/deputy/profile', { level: new FormData(e.target).get('level'), name: $('#dps-name').value, address: $('#dps-address').value, tone: $('#dps-tone').value, rate: Number($('#dps-rate').value), quietFrom: Number($('#dps-from').value), quietTo: Number($('#dps-to').value), voice: $('#dps-voice').checked, proactive: $('#dps-pro').checked, cloudVoice: $('#dps-cloud').checked });
          setProfileLocal(next); toast(t('Saved')); renderDeputy();
        } catch (err) { toast(err.message, true); }
      });
    }
  };
  view.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; draw(); }));
  await draw();
  if (deputyState().unseen) post('/api/deputy/seen').catch(() => {});
}

async function renderReport(id) {
  const r = await api(`/api/deputy/reports/${Number(id)}`);
  const d = r.data;
  view.innerHTML = `<article class="dp-paper">
    <div class="pg-actions no-print"><a class="btn" href="#/deputy">${esc(t('Back to the deputy'))}</a><button type="button" class="btn btn-primary" id="dp-print">${esc(t('Print or save as PDF'))}</button></div>
    <header>${d.company && d.company !== 'this company' ? `<small dir="auto">${esc(d.company)}</small>` : ''}<h2>${esc(t(d.title))}</h2><p>${esc(when(r.created_at))} · ${esc(currentUser?.displayName || r.created_by)}</p></header>
    ${d.sections.map((s) => `<section><h3><a href="${esc(s.href)}">${esc(t(s.title))}</a></h3>
      ${s.error ? `<p class="t-bad">${esc(t('This section could not be read:'))} ${esc(s.error)}</p>` : ''}
      <div class="dp-facts">${s.facts.map((f) => `<div><b class="${tone(f.tone)} ltr">${esc(num(f.value))}</b><span>${esc(t(f.label))}</span></div>`).join('')}</div>
      ${s.rows?.length ? `<table class="tbl"><thead><tr>${s.head.map((h) => `<th>${esc(t(h))}</th>`).join('')}</tr></thead><tbody>${s.rows.map((row) => `<tr>${row.map((c) => `<td dir="auto">${esc(num(c))}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}</section>`).join('')}
    <footer>${d.withheld.length ? `<p>${esc(t('Left out, because this account may not see it:'))} ${d.withheld.map((w) => esc(t(w))).join(lang === 'ar' ? '، ' : ', ')}.</p>` : ''}
      <p>${esc(t('Every figure was read from the record at the time above. None was written by a model.'))}</p></footer></article>`;
  $('#dp-print').addEventListener('click', () => window.print());
}

// ========================================================== the control room ==

const AREA = { people: 'People', work: 'Work', money: 'Money', operations: 'Operations', governance: 'Governance', system: 'The system' };
const LEVEL = { crit: ['Critical', 't-bad'], warn: ['Needs attention', 't-human'], info: ['Worth knowing', ''] };
let showing = null;

export async function renderControl() {
  const o = await api('/api/control');
  const canM = hasPermC('control.manage'); const owner = hasPermC('owner.rule');
  const by = new Map(o.checks.map((c) => [c.id, c]));
  const list = showing && by.has(showing) ? o.open.filter((f) => f.check_id === showing) : o.open;
  const clean = o.checks.filter((c) => !c.open).length;
  const step = (f) => (f.task_id ? `<a href="#/tasks">${esc(t('became a task'))}</a>` : esc(t(f.step ? 'people were told' : 'just found')));
  view.innerHTML = `
  <div class="pg-head"><p>${esc(t('Every rule the record must obey, asked of all of it every five minutes. Nobody ticks a finding off: it leaves when the record is right. Until then it climbs by itself — shown, told, then a task with a name on it.'))}</p>
    <div class="pg-actions">${canM ? `<button type="button" class="btn btn-primary" id="ct-sweep">${esc(t('Check everything now'))}</button>` : ''}</div></div>

  <section class="panel ct-dial" aria-label="${esc(t('How much runs by itself'))}"><div class="panel-title">${esc(t('How much runs by itself'))}</div>
    <div class="ct-positions" data-level="${esc(o.dial.level)}">${Object.entries(o.dial.levels).map(([id, l]) => `<button type="button" data-dial="${id}" aria-pressed="${o.dial.level === id}" ${owner ? '' : 'disabled'}><b>${esc(t(l.label))}</b><span>${esc(t(l.what))}</span></button>`).join('')}</div>
    ${o.dial.level === 'mixed' ? `<p class="t-human">${esc(t('The switches below disagree: somebody moved one by hand. Choose a position to set them all.'))}</p>` : ''}
    <div class="ct-switches">${o.dial.switches.map((s) => `<a href="${esc(s.href)}" class="${s.on ? 'on' : ''}"><i aria-hidden="true"></i><span>${esc(t(s.label))}</span><em>${esc(t(s.on ? 'on' : 'off'))}</em></a>`).join('')}</div>
    <p class="sub">${esc(t('In no position does it release a payment, place a broker order, run a command on a server, answer a privacy request or file a tax line. Those wait for a person, always.'))}</p></section>

  <div class="kpis">${kpi('Rules that hold', `${clean}/${o.checks.length}`, o.last ? `${esc(t('checked'))} ${ago(o.last.created_at)}` : esc(t('not checked yet')), clean === o.checks.length ? 'ok' : '')}
    ${kpi('Critical', o.crit, '', o.crit ? 'bad' : '')}${kpi('Open findings', o.open.length, '', o.open.length ? 'human' : '')}
    ${kpi('Put right this week', o.cleared7, '')}${o.last?.unknown ? kpi('Could not be checked', o.last.unknown, esc(t('counted as unknown, not as passed')), 'bad') : ''}</div>

  <div class="ct-grid"><section class="panel"><div class="panel-title">${esc(t(showing ? by.get(showing)?.title || 'Findings' : 'Findings'))}${showing ? `<button type="button" class="btn btn-sm" id="ct-all">${esc(t('Show all'))}</button>` : ''}</div>
    ${showing ? `<p class="sub">${esc(t(by.get(showing)?.why || ''))}</p>` : ''}
    ${list.length ? `<ul class="ct-finds">${list.map((f) => { const c = by.get(f.check_id); return `<li class="${f.level}"><div class="ct-find"><b>${esc(t(c?.title || f.check_id))}</b><span dir="auto">${esc(f.what)}</span><small><span class="${LEVEL[f.level][1]}">${esc(t(LEVEL[f.level][0]))}</span> · ${ago(f.first_seen)} · ${step(f)}</small></div>
      <div class="ct-do"><a class="btn btn-sm" href="${esc(f.href)}">${esc(t('Go and fix it'))}</a>${canM ? `<button type="button" class="btn btn-sm btn-ghost" data-accept="${f.id}">${esc(t('Accept for now'))}</button>` : ''}</div>
      <form class="ct-accept" data-for="${f.id}" hidden><label class="fl" for="ca-w-${f.id}">${esc(t('Why is it acceptable?'))}</label><input id="ca-w-${f.id}" name="why" required maxlength="500" dir="auto"><label class="fl" for="ca-u-${f.id}">${esc(t('Until'))}</label><input id="ca-u-${f.id}" name="until" type="date" required><button class="btn btn-sm btn-human" type="submit">${esc(t('Accept'))}</button></form></li>`; }).join('')}</ul>`
    : `<div class="empty">${esc(t(o.last ? 'Nothing to put right.' : 'Not checked yet. The first pass runs twenty seconds after the server starts.'))}</div>`}
    ${o.accepted.length ? `<details class="ct-acc"><summary>${esc(t('Accepted exceptions'))} (${o.accepted.length})</summary><ul class="dp-list">${o.accepted.map((f) => `<li><div><b dir="auto">${esc(f.what)}</b><span class="sub" dir="auto">${esc(f.why)}</span></div><span class="sub">${esc(String(f.accepted_by).replace('human:', ''))} · ${esc(t('until'))} ${esc(f.accepted_until)}</span></li>`).join('')}</ul></details>` : ''}</section>

  <section class="panel ct-board"><div class="panel-title">${esc(t('The board'))}<span class="sub">${o.trend.length > 1 ? spark(o.trend.map((x) => x.open)) : ''}</span></div>
    <p class="sub">${esc(t('What must not happen. Green: it is not happening.'))}</p>
    ${Object.entries(AREA).map(([a, label]) => `<div class="ct-area"><h3>${esc(t(label))}</h3><div>${o.checks.filter((c) => c.area === a).map((c) => `<button type="button" class="ct-cell ${c.open ? c.level : 'ok'}${showing === c.id ? ' sel' : ''}" data-check="${c.id}" title="${esc(t(c.why))}"><i aria-hidden="true"></i><span>${esc(t(c.title))}</span><em>${c.open || ''}</em><span class="sr-only">${esc(t(c.open ? 'failing' : 'holds'))}</span></button>`).join('')}</div></div>`).join('')}
    <form class="inline dp-gap" id="ct-steward"><label class="fl" for="ct-who">${esc(t('Unanswered findings become tasks for'))}</label><input id="ct-who" value="${esc(o.steward || '')}" ${canM ? '' : 'disabled'} autocomplete="off">${canM ? `<button class="btn btn-sm" type="submit">${esc(t('Save'))}</button>` : ''}</form></section></div>`;

  const run = async (path, body, msg) => { try { const r = await api(path, { method: 'POST', body }); toast(typeof msg === 'function' ? msg(r) : t(msg)); await renderControl(); } catch (e) { toast(e.message, true); renderControl(); } };
  $('#ct-sweep')?.addEventListener('click', (e) => { e.target.disabled = true; run('/api/control/sweep', {}, (r) => `${t('Checked')}: ${r.checked} · ${t('Open findings')}: ${r.open}`); });
  $('#ct-all')?.addEventListener('click', () => { showing = null; renderControl(); });
  view.querySelectorAll('[data-check]').forEach((b) => b.addEventListener('click', () => { showing = showing === b.dataset.check ? null : b.dataset.check; renderControl(); }));
  view.querySelectorAll('[data-dial]').forEach((b) => b.addEventListener('click', () => { if (b.getAttribute('aria-pressed') === 'true') return; if (b.dataset.dial === 'unattended' && !confirm(t('Everything the platform may decide will be decided without a person. Continue?'))) return; run('/api/control/dial', { level: b.dataset.dial }, 'Saved'); }));
  view.querySelectorAll('[data-accept]').forEach((b) => b.addEventListener('click', () => { const f = view.querySelector(`[data-for="${b.dataset.accept}"]`); f.hidden = !f.hidden; if (!f.hidden) f.querySelector('input').focus(); }));
  view.querySelectorAll('.ct-accept').forEach((f) => f.addEventListener('submit', (e) => { e.preventDefault(); run(`/api/control/findings/${f.dataset.for}/accept`, Object.fromEntries(new FormData(f)), 'Accepted until that day'); }));
  $('#ct-steward').addEventListener('submit', (e) => { e.preventDefault(); run('/api/control/steward', { username: $('#ct-who').value.trim() }, 'Saved'); });
}

// ========================================================== institution kits ==

let kit = null; let kitLang = null;
export async function renderInstitution() {
  const o = await api('/api/institution');
  kitLang = kitLang || (lang === 'ar' ? 'ar' : 'en');
  const v = kit ? await api(`/api/institution/${kit}?lang=${kitLang}`) : null;
  const k = o.kits.find((x) => x.id === kit);
  const fresh = (x) => (x.exists ? `<span class="chip chip-dim">${esc(t('already there'))}</span>` : '');
  const tree = (parent) => { const kids = v.units.filter((u) => u.parent === parent); return kids.length ? `<ul>${kids.map((u) => `<li><div class="ins-unit"><b dir="auto">${esc(u.name)}</b> ${fresh(u)}</div><div class="ins-posts">${u.positions.map((p) => `<span dir="auto">${esc(p.title)}${p.count > 1 ? ` <em class="ltr">×${p.count}</em>` : ''}</span>`).join('')}</div>${tree(u.code)}</li>`).join('')}</ul>` : ''; };
  const left = v ? [...v.units, ...v.units.flatMap((u) => u.positions), ...v.leave, ...v.policies, ...v.tasks].filter((x) => !x.exists).length : 0;
  view.innerHTML = `<div class="pg-head"><p>${esc(t('Choose what kind of organisation this is. You see every unit, post, leave type, draft policy and first task before any of it exists; apply it once, then edit it like anything else. Applying again adds only what is missing.'))}</p></div>
  <div class="ins-kits">${o.kits.map((x) => `<button type="button" data-kit="${x.id}" aria-pressed="${x.id === kit}"><b>${esc(lang === 'ar' ? x.nameAr : x.name)}</b><span>${esc(t(x.what))}</span><small>${x.units} ${esc(t('units'))} · ${x.posts} ${esc(t('posts'))} · ${x.policies} ${esc(t('policies'))}</small></button>`).join('')}</div>
  ${v ? `<section class="panel"><div class="panel-title">${esc(lang === 'ar' ? k.nameAr : k.name)}<span class="ins-act"><label for="ins-lang">${esc(t('Names in'))}</label><select id="ins-lang"><option value="ar" ${kitLang === 'ar' ? 'selected' : ''}>العربية</option><option value="en" ${kitLang === 'en' ? 'selected' : ''}>English</option></select>
      ${hasPermC('institution.apply') ? `<button type="button" class="btn btn-primary" id="ins-apply" ${left ? '' : 'disabled'}>${esc(t(left ? 'Apply this structure' : 'Everything here is already in place'))}</button>` : ''}</span></div>
    <div class="ins-cols"><div class="ins-tree">${tree(null)}</div>
      <div><h3>${esc(t('Leave types'))}</h3><p class="sub">${esc(t('The days are a starting point, not your law. Check them before anybody relies on them.'))}</p><ul class="dp-list">${v.leave.map((x) => `<li><span dir="auto">${esc(x.name)}</span><span>${x.days ? `${x.days} ${esc(t('days a year'))}` : '—'} ${fresh(x)}</span></li>`).join('')}</ul>
        <h3>${esc(t('First policies, as drafts'))}</h3>${v.policies.map((x) => `<details class="ins-pol"><summary dir="auto">${esc(x.title)} ${fresh(x)}</summary><div dir="auto">${x.body.split('\n').filter((l) => l && !l.startsWith('#')).map((l) => `<p>${esc(l)}</p>`).join('')}</div></details>`).join('')}
        <h3>${esc(t('What only you can answer'))}</h3><ul class="dp-list">${v.tasks.map((x) => `<li><span dir="auto">${esc(x.title)}</span><span class="sub">${esc(t('within'))} ${x.days} ${esc(t('days'))} ${fresh(x)}</span></li>`).join('')}</ul></div></div></section>` : ''}
  ${o.applied.length ? `<section class="panel"><div class="panel-title">${esc(t('Applied before'))}</div><ul class="dp-list">${o.applied.map((a) => { const n = o.kits.find((x) => x.id === a.kit); return `<li><b>${esc(lang === 'ar' ? n?.nameAr : n?.name)}</b><span class="sub">${a.made.units} ${esc(t('units'))} · ${a.made.positions} ${esc(t('posts'))} · ${esc(a.applied_by.replace('human:', ''))} · ${ago(a.created_at)}</span></li>`; }).join('')}</ul></section>` : ''}`;
  view.querySelectorAll('[data-kit]').forEach((b) => b.addEventListener('click', () => { kit = kit === b.dataset.kit ? null : b.dataset.kit; renderInstitution(); }));
  $('#ins-lang')?.addEventListener('change', (e) => { kitLang = e.target.value; renderInstitution(); });
  $('#ins-apply')?.addEventListener('click', async (e) => {
    e.target.disabled = true;
    try { const r = await api(`/api/institution/${kit}/apply`, { method: 'POST', body: { lang: kitLang } }); toast(`${t('In place')}: ${r.made.units} ${t('units')}, ${r.made.positions} ${t('posts')}, ${r.made.tasks} ${t('tasks')}`); renderInstitution(); } catch (err) { toast(err.message, true); e.target.disabled = false; }
  });
}
