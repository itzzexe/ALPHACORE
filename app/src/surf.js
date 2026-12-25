// SURF — the web, for people, without leaving the console.
//
// A page cannot simply be put in a frame: most sites forbid it, and the
// console promises never to make an outside request of its own. So the browser
// runs here, on the server, one per person, and what reaches the console is
// its picture; the mouse and the keyboard go the other way. A site sees this
// server's address, a malicious page has the server's locked-down Chrome and
// not the person's laptop, and whoever signs in to something stays signed in.
//
// The other browser in this house (browser.js) is driven by an employee
// working on a goal and stops for a signature before it commits to anything.
// This one is driven by a hand on a mouse, and that hand is the human gate.
//
// Two things people should know, and the page says both: the names of the
// sites opened are recorded, and whoever runs this server could open the
// folder the sign-ins are kept in. There is no sound: a headless Chrome sends
// pictures only.
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { q, one, exec } from './db.js';
import { audit } from './audit.js';
import { ROOT } from './env.js';
import { getSetting } from './settings.js';
import { attempt } from './egress.js';
import { userForToken, hasPerm } from './auth.js';
import { accept, refuseUpgrade } from './ws.js';
import { startProxy } from './surf/proxy.js';
import { chromePath, launch } from './surf/chrome.js';

const refuse = (m, status = 400) => { const e = new Error(m); e.status = status; throw e; };
export const DIR = () => path.resolve(process.env.ALPHACORE_SURF_DIR || path.join(ROOT, 'data', 'surf'));
const IDLE_MS = 10 * 60_000;
const MOST = () => Math.max(1, Number(getSetting('SURF_MAX') || 4));
const UPLOAD_MAX = 60e6;

const sittings = new Map();   // username → sitting
let door = null;
const state = () => one("SELECT state FROM connectors WHERE id = 'surf'")?.state || 'disconnected';
const isOn = () => state() === 'live';

export function setOn({ on, actor }) {
  exec("UPDATE connectors SET state = ? WHERE id = 'surf'", on ? 'live' : 'disconnected');
  audit({ actorType: 'human', actorId: actor, action: on ? 'surf.on' : 'surf.off', subjectType: 'connector', subjectId: 'surf' });
  if (!on) for (const s of [...sittings.values()]) s.end('Browsing was switched off');
  return { state: state() };
}
const home = (user) => path.join(DIR(), String(user.id).replace(/[^\w-]/g, '_'));
export function overview({ user }) {
  const s = sittings.get(user.username);
  return {
    state: state(), chrome: Boolean(chromePath()), running: Boolean(s), sittings: sittings.size, most: MOST(),
    marks: q('SELECT id, title, url FROM surf_marks WHERE username = ? ORDER BY id', user.username),
    places: q('SELECT host, COUNT(*) AS n, MAX(created_at) AS at FROM surf_visits WHERE username = ? GROUP BY host ORDER BY at DESC LIMIT 12', user.username),
    downloads: downloads(user),
  };
}
export function mark({ user, title, url }) {
  if (!/^https?:\/\//i.test(String(url || ''))) refuse('only a web address can be kept');
  exec('INSERT INTO surf_marks (username, title, url) VALUES (?,?,?) ON CONFLICT(username, url) DO UPDATE SET title = excluded.title', user.username, String(title || url).slice(0, 160), String(url).slice(0, 2000));
  return overview({ user }).marks;
}
export function unmark({ user, id }) { exec('DELETE FROM surf_marks WHERE id = ? AND username = ?', Number(id), user.username); return overview({ user }).marks; }

/** Sign-ins, history, everything the browser remembers about this person — gone. */
export async function forget({ user }) {
  const s = sittings.get(user.username);
  if (s) { s.end('Cleared'); await s.closed; }
  fs.rmSync(home(user), { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
  exec('DELETE FROM surf_visits WHERE username = ?', user.username);
  audit({ actorType: 'human', actorId: `human:${user.username}`, action: 'surf.forgotten', subjectType: 'surf', subjectId: user.username });
  return { ok: true };
}

// --------------------------------------------------------------- downloads --

const dropDir = (user) => path.join(home(user), 'downloads');
function names(user) { try { return JSON.parse(fs.readFileSync(path.join(dropDir(user), 'names.json'), 'utf8')); } catch { return {}; } }
function downloads(user) {
  const known = names(user);
  return Object.entries(known).map(([id, d]) => { try { const st = fs.statSync(path.join(dropDir(user), id)); return { id, name: d.name, bytes: st.size, at: st.mtime.toISOString() }; } catch { return null; } }).filter(Boolean).sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 40);
}
export function download({ user, id }) {
  const d = names(user)[id];
  if (!d || !/^[\w-]{8,64}$/.test(id)) refuse('no such file', 404);
  return { name: d.name, data: fs.readFileSync(path.join(dropDir(user), id)) };
}
export function dropDownload({ user, id }) {
  const all = names(user);
  if (!all[id] || !/^[\w-]{8,64}$/.test(id)) refuse('no such file', 404);
  delete all[id]; fs.rmSync(path.join(dropDir(user), id), { force: true }); fs.writeFileSync(path.join(dropDir(user), 'names.json'), JSON.stringify(all));
  return { ok: true };
}

// ----------------------------------------------------------------- a sitting --

/** What was typed in the bar: an address, or words to look for. */
export function toUrl(text) {
  const s = String(text || '').trim();
  if (/^https?:\/\//i.test(s)) return new URL(s).href;
  if (/^[a-z][a-z0-9+.-]*:/i.test(s) && !/^[\w.-]+:\d+/.test(s)) refuse('only web pages open here');
  if (/^[^\s/]+\.[^\s/.]{2,}(\/\S*)?(:\d+)?$/.test(s)) return new URL(`https://${s}`).href;
  return String(getSetting('SURF_SEARCH') || 'https://duckduckgo.com/?q=%s').replace('%s', encodeURIComponent(s));
}

const KEYS = { Enter: 13, Backspace: 8, Tab: 9, Escape: 27, Delete: 46, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Home: 36, End: 35, PageUp: 33, PageDown: 34, Insert: 45, ' ': 32, Shift: 16, Control: 17, Alt: 18, ...Object.fromEntries(Array.from({ length: 12 }, (_x, i) => [`F${i + 1}`, 112 + i])) };
const num = (v, lo, hi) => Math.min(hi, Math.max(lo, Number(v) || 0));

class Sitting {
  constructor(user) {
    this.user = user; this.tabs = new Map(); this.active = null; this.seenHosts = new Set(); this.touched = Date.now(); this.size = { w: 1280, h: 800, scale: 1 }; this.closed = new Promise((r) => { this.done = r; });
  }
  tell(obj) { this.conn?.send(obj); }
  async start() {
    const bin = chromePath() || refuse('there is no Chrome or Chromium on this server', 503);
    door ||= startProxy({ allow: isOn });
    const { port } = await door;
    fs.mkdirSync(dropDir(this.user), { recursive: true });
    this.chrome = launch({ bin, profile: path.join(home(this.user), 'profile'), proxyPort: port, lang: getSetting('SURF_LANG') || 'ar', onEvent: (m, p, s) => { this.on(m, p, s).catch(() => {}); }, onExit: () => { sittings.delete(this.user.username); this.tell({ type: 'ended', why: this.why || 'The browser closed' }); this.conn?.close(); this.done(); } });
    // The browser's own name for itself, without the word that says nobody is looking: somebody is.
    this.agent = (await this.chrome.call('Browser.getVersion')).userAgent.replace('HeadlessChrome', 'Chrome');
    await this.chrome.call('Browser.setDownloadBehavior', { behavior: 'allowAndName', downloadPath: dropDir(this.user), eventsEnabled: true });
    await this.chrome.call('Target.setDiscoverTargets', { discover: true });
    // Every new tab waits until it has been fitted with the gate, so a window a page opens for itself cannot get its first request out ahead of it.
    await this.chrome.call('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true });
  }
  async on(method, p, session) {
    if (method === 'Target.attachedToTarget') { if (p.targetInfo.type === 'page') return this.attach(p.targetInfo, p.sessionId); return this.chrome.call('Runtime.runIfWaitingForDebugger', {}, p.sessionId); }
    if (method === 'Target.targetInfoChanged') { const t = this.tabs.get(p.targetInfo.targetId); if (t) { t.title = p.targetInfo.title; t.url = p.targetInfo.url; this.paintTabs(); } return; }
    if (method === 'Target.targetDestroyed') {
      if (!this.tabs.delete(p.targetId)) return;
      if (this.active === p.targetId) { this.active = null; const last = [...this.tabs.keys()].at(-1); if (last) await this.show(last); else await this.chrome.call('Target.createTarget', { url: 'about:blank' }); }
      return this.paintTabs();
    }
    if (method === 'Browser.downloadWillBegin') { const all = names(this.user); all[p.guid] = { name: String(p.suggestedFilename || 'file').replace(/[\\/\x00-\x1f"]/g, '_').slice(0, 160) }; fs.writeFileSync(path.join(dropDir(this.user), 'names.json'), JSON.stringify(all)); return this.tell({ type: 'download', state: 'started', name: all[p.guid].name }); }
    if (method === 'Browser.downloadProgress') { if (p.state === 'completed') this.tell({ type: 'download', state: 'done', name: names(this.user)[p.guid]?.name, list: downloads(this.user) }); return; }
    const t = [...this.tabs.values()].find((x) => x.session === session);
    if (!t) return;
    if (method === 'Page.screencastFrame') {
      const ack = () => this.chrome.call('Page.screencastFrameAck', { sessionId: p.sessionId }, session).catch(() => {});
      if (t.id !== this.active || !this.conn || this.conn.gone) return ack();
      this.conn.binary(Buffer.from(p.data, 'base64'));
      // The next picture is asked for when this one is on its way, so a slow line sees fewer pictures and not older ones.
      const wait = () => (this.conn && !this.conn.gone && this.conn.waiting > 400_000 ? setTimeout(wait, 40) : ack());
      return wait();
    }
    if (method === 'Fetch.requestPaused') return this.judge(t, p);
    if (method === 'Page.javascriptDialogOpening') { t.dialog = true; return this.tell({ type: 'dialog', kind: p.type, message: String(p.message).slice(0, 600), value: p.defaultPrompt || '' }); }
    if (method === 'Page.fileChooserOpened') { t.chooser = p.backendNodeId; return this.tell({ type: 'choose', many: p.mode === 'selectMultiple' }); }
    if (method === 'Page.frameStartedLoading' || method === 'Page.frameStoppedLoading') { if (p.frameId === t.id) { t.loading = method.endsWith('StartedLoading'); this.paintTabs(); } }
  }
  /** A page about to open, by any road — typed, clicked, or sent there by another page. Asked at the gate once per site per sitting. */
  async judge(t, p) {
    const go = () => this.chrome.call('Fetch.continueRequest', { requestId: p.requestId }, t.session);
    const url = new URL(p.request.url);
    if (p.frameId !== t.id || !/^https?:$/.test(url.protocol) || this.seenHosts.has(url.hostname)) return go();
    let r;
    try { r = await attempt({ connector: 'surf', capability: 'web.read', actor: `human:${this.user.username}`, target: url.hostname, reason: 'a person opened a site', logResult: false, call: async () => ({ ok: true }) }); } catch (e) { r = { verdict: 'blocked', why: e.message }; }
    exec('INSERT INTO surf_visits (username, host, verdict) VALUES (?,?,?)', this.user.username, url.hostname, r.verdict);
    if (r.verdict === 'allowed') { this.seenHosts.add(url.hostname); return go(); }
    this.tell({ type: 'refused', host: url.hostname, why: r.why });
    return this.chrome.call('Fetch.failRequest', { requestId: p.requestId, errorReason: 'BlockedByClient' }, t.session);
  }
  async attach(info, session) {
    if (this.tabs.has(info.targetId)) return;
    const t = { id: info.targetId, title: info.title, url: info.url, session, loading: false };
    this.tabs.set(t.id, t);
    const c = (m, p = {}) => this.chrome.call(m, p, t.session);
    await c('Emulation.setUserAgentOverride', { userAgent: this.agent, acceptLanguage: 'ar,en;q=0.8' });
    await c('Fetch.enable', { patterns: [{ urlPattern: 'http*', resourceType: 'Document' }] });
    await c('Page.enable');
    await c('Page.setInterceptFileChooserDialog', { enabled: true });
    await c('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {});
    await c('Runtime.runIfWaitingForDebugger');
    if (this.tabs.size > 20) return this.chrome.call('Target.closeTarget', { targetId: t.id });
    await this.show(t.id);
  }
  tab() { return this.tabs.get(this.active) || null; }
  call(method, params = {}) { const t = this.tab(); return t?.session ? this.chrome.call(method, params, t.session) : Promise.resolve({}); }
  async show(id) {
    if (!this.tabs.get(id)?.session) return;
    if (this.active && this.active !== id) await this.call('Page.stopScreencast').catch(() => {});
    this.active = id;
    await this.fit();
    this.paintTabs();
  }
  async fit() {
    const { w, h, scale } = this.size;
    await this.call('Page.bringToFront').catch(() => {});
    await this.call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile: false });
    await this.call('Page.stopScreencast').catch(() => {});
    if (this.conn && !this.conn.gone) await this.call('Page.startScreencast', { format: 'jpeg', quality: 72, maxWidth: Math.round(w * scale), maxHeight: Math.round(h * scale), everyNthFrame: 1 });
  }
  paintTabs() { this.tell({ type: 'tabs', active: this.active, tabs: [...this.tabs.values()].map((t) => ({ id: t.id, title: t.title, url: t.url === 'about:blank' ? '' : t.url, loading: t.loading })) }); }

  async hear(m) {
    this.touched = Date.now();
    const mods = num(m.mods, 0, 15);
    switch (m.type) {
      case 'size': this.size = { w: Math.round(num(m.w, 320, 2560)), h: Math.round(num(m.h, 240, 1600)), scale: num(m.scale, 1, 2) }; return this.fit();
      case 'go': { const url = toUrl(m.text); if (!this.tab()) await this.chrome.call('Target.createTarget', { url }); else await this.call('Page.navigate', { url }); return undefined; }
      case 'nav': {
        if (m.to === 'reload') return this.call('Page.reload');
        if (m.to === 'stop') return this.call('Page.stopLoading');
        const h = await this.call('Page.getNavigationHistory'); const e = h.entries?.[h.currentIndex + (m.to === 'back' ? -1 : 1)];
        return e && this.call('Page.navigateToHistoryEntry', { entryId: e.id });
      }
      case 'new': return this.chrome.call('Target.createTarget', { url: m.text ? toUrl(m.text) : 'about:blank' });
      case 'tab': return this.show(String(m.id));
      case 'shut': return this.tabs.has(m.id) && this.chrome.call('Target.closeTarget', { targetId: m.id });
      case 'mouse': return this.call('Input.dispatchMouseEvent', { type: { down: 'mousePressed', up: 'mouseReleased', move: 'mouseMoved' }[m.act] || 'mouseMoved', x: num(m.x, 0, 4000), y: num(m.y, 0, 4000), button: ['left', 'middle', 'right'][m.button] || 'none', buttons: num(m.buttons, 0, 7), clickCount: num(m.clicks, 0, 3), modifiers: mods });
      case 'wheel': return this.call('Input.dispatchMouseEvent', { type: 'mouseWheel', x: num(m.x, 0, 4000), y: num(m.y, 0, 4000), deltaX: num(m.dx, -3000, 3000), deltaY: num(m.dy, -3000, 3000), modifiers: mods });
      case 'key': {
        const key = String(m.key || '').slice(0, 20); const down = m.act === 'down';
        const text = down && !(mods & 6) ? (key.length === 1 ? key : key === 'Enter' ? '\r' : '') : '';
        const vk = KEYS[key] || (/^Key[A-Z]$/.test(m.code || '') ? m.code.charCodeAt(3) : /^Digit\d$/.test(m.code || '') ? m.code.charCodeAt(5) : 0);
        // Chrome leaves these to the window it does not have, so the page is told what they mean.
        const commands = down && (mods & 6) ? { KeyA: ['selectAll'], KeyZ: [mods & 8 ? 'redo' : 'undo'], KeyY: ['redo'] }[m.code] : undefined;
        return this.call('Input.dispatchKeyEvent', { type: down ? (text ? 'keyDown' : 'rawKeyDown') : 'keyUp', key, code: String(m.code || '').slice(0, 20), windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers: mods, ...(text ? { text, unmodifiedText: text } : {}), ...(commands ? { commands } : {}), autoRepeat: Boolean(m.repeat) });
      }
      case 'text': return this.call('Input.insertText', { text: String(m.text || '').slice(0, 100_000) });
      case 'copy': {
        const r = await this.call('Runtime.evaluate', { expression: `(() => { const a = document.activeElement; const s = a && 'selectionStart' in a && a.type !== 'password' ? a.value.slice(a.selectionStart, a.selectionEnd) : ''; const out = s || String(getSelection()); ${m.cut ? "if (out) document.execCommand('delete');" : ''} return out; })()`, returnByValue: true });
        return this.tell({ type: 'copied', text: String(r.result?.value || '').slice(0, 500_000) });
      }
      case 'dialog': { const t = this.tab(); if (t) t.dialog = false; return this.call('Page.handleJavaScriptDialog', { accept: Boolean(m.yes), promptText: String(m.text ?? '') }); }
      case 'print': { const r = await this.call('Page.printToPDF', { printBackground: true }); const id = randomUUID(); const all = names(this.user); all[id] = { name: `${(this.tab()?.title || 'page').replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ').slice(0, 80)}.pdf` }; fs.writeFileSync(path.join(dropDir(this.user), id), Buffer.from(r.data, 'base64')); fs.writeFileSync(path.join(dropDir(this.user), 'names.json'), JSON.stringify(all)); return this.tell({ type: 'download', state: 'done', name: all[id].name, list: downloads(this.user) }); }
      case 'leave': return this.end();
      default: return undefined;
    }
  }
  end(why = 'The browser closed') { this.why = why; this.chrome?.close(); }
}

/** Files a person picked for a page that asked for some. */
export async function give({ user, files }) {
  const s = sittings.get(user.username); const t = s?.tab();
  if (!t?.chooser) refuse('no page is asking for a file');
  const dir = path.join(home(user), 'given', randomUUID()); fs.mkdirSync(dir, { recursive: true });
  let total = 0;
  const paths = (Array.isArray(files) ? files : []).slice(0, 20).map((f, i) => { const data = Buffer.from(String(f.data || '').replace(/^data:[^,]*,/, ''), 'base64'); total += data.length; if (total > UPLOAD_MAX) refuse('those files come to more than 60 MB'); const sub = path.join(dir, String(i)); fs.mkdirSync(sub); const p = path.join(sub, String(f.name || 'file').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').replace(/^\.+/, '_').slice(0, 120) || 'file'); fs.writeFileSync(p, data); return p; });
  await s.chrome.call('DOM.setFileInputFiles', { files: paths, backendNodeId: t.chooser }, t.session);
  t.chooser = null;
  return { given: paths.length };
}

/** The picture line. Opening it starts the browser; closing it leaves the browser ten minutes to be come back to. */
export async function handleSurf(req, socket, head) {
  const token = new URL(req.url, 'http://localhost').searchParams.get('token');
  const user = userForToken(token);
  if (!user || user.locked || user.mustChangePassword || !hasPerm(user, 'surf.use')) return refuseUpgrade(socket);
  let s = sittings.get(user.username); let queue = Promise.resolve();
  const conn = accept(req, socket, head, {
    max: 1e6,
    onText(text) {
      const m = JSON.parse(text);
      const now = userForToken(token);
      if (!now || now.locked) return conn.close();
      // In order, always: a letter typed after a click belongs after the click.
      queue = queue.then(() => ready).then(() => s.hear(m)).catch((e) => conn.send({ type: 'error', message: e.message }));
    },
    onClose() { if (s?.conn === conn) { s.conn = null; s.touched = Date.now(); s.call('Page.stopScreencast').catch(() => {}); } },
  });
  const ready = (async () => {
    if (!isOn()) refuse('browsing is switched off');
    if (!s) {
      if (sittings.size >= MOST()) refuse(`${MOST()} people are browsing already, which is what this server is set to carry`);
      s = new Sitting(user); s.conn = conn; sittings.set(user.username, s);
      try { await s.start(); } catch (e) { sittings.delete(user.username); throw e; }
      audit({ actorType: 'human', actorId: `human:${user.username}`, action: 'surf.opened', subjectType: 'surf', subjectId: user.username });
    } else {
      // One picture at a time: the newest window has it, and the other is told.
      s.conn?.send({ type: 'ended', why: 'Opened in another window' }); s.conn?.close(); s.conn = conn;
      await s.fit(); s.paintTabs();
    }
    conn.send({ type: 'ready' });
  })();
  ready.catch((e) => { conn.send({ type: 'ended', why: e.message }); conn.close(); });
}
export function surfTick() { for (const s of sittings.values()) if ((!s.conn || s.conn.gone) && Date.now() - s.touched > IDLE_MS) s.end('Idle'); }
export async function stopAll() { await Promise.all([...sittings.values()].map((s) => { s.end(); return s.closed; })); if (door) { (await door).close(); door = null; } }
