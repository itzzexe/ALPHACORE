// Starting Chrome and speaking to it over a pipe.
//
// Not over a port: a debugging port is open to every program on the machine
// and gives whoever finds it the person's signed-in sessions. A pipe belongs
// to the process that made it.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { getSetting } from '../settings.js';

const PLACES = {
  win32: ['ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA'].flatMap((v) => (process.env[v] ? [path.join(process.env[v], 'Google/Chrome/Application/chrome.exe'), path.join(process.env[v], 'Microsoft/Edge/Application/msedge.exe')] : [])),
  darwin: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium'],
  linux: ['/usr/bin/google-chrome-stable', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium'],
};
export function chromePath() {
  const set = getSetting('CHROME_PATH');
  if (set) return fs.existsSync(set) ? set : null;
  return (PLACES[process.platform] || PLACES.linux).find((p) => fs.existsSync(p)) || null;
}

export function launch({ bin, profile, proxyPort, lang = 'ar', onEvent, onExit }) {
  fs.mkdirSync(profile, { recursive: true });
  const args = [
    '--headless=new', '--remote-debugging-pipe', `--user-data-dir=${profile}`, `--proxy-server=http://127.0.0.1:${proxyPort}`,
    // Chrome skips a proxy for this machine's own addresses unless told not to, which would leave open the one thing it is there to close.
    '--proxy-bypass-list=<-loopback>', '--force-webrtc-ip-handling-policy=disable_non_proxied_udp', '--disable-quic',
    '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--mute-audio',
    '--disable-features=Translate,MediaRouter,OptimizationHints', `--lang=${lang}`, '--window-size=1280,800', 'about:blank',
  ];
  if (String(getSetting('CHROME_NO_SANDBOX') || '') === 'true') args.unshift('--no-sandbox');
  const child = spawn(bin, args, { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], windowsHide: true });
  const [, , , out, inn] = child.stdio;
  let id = 0; let rest = []; const waiting = new Map(); let dead = false;
  const end = () => { if (dead) return; dead = true; for (const w of waiting.values()) w.reject(new Error('the browser closed')); waiting.clear(); onExit?.(); };
  child.on('exit', end); child.on('error', end); out.on('error', () => {}); inn.on('error', () => {});
  inn.on('data', (chunk) => {
    let from = 0;
    for (let i = chunk.indexOf(0); i >= 0; i = chunk.indexOf(0, from)) {
      rest.push(chunk.subarray(from, i)); from = i + 1;
      const m = JSON.parse(Buffer.concat(rest).toString('utf8')); rest = [];
      if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); if (m.error) w?.reject(new Error(m.error.message)); else w?.resolve(m.result); } else onEvent(m.method, m.params, m.sessionId);
    }
    if (from < chunk.length) rest.push(chunk.subarray(from));
  });
  return {
    pid: child.pid,
    call: (method, params = {}, sessionId = undefined) => new Promise((resolve, reject) => {
      if (dead) return reject(new Error('the browser closed'));
      const n = ++id;
      const t = setTimeout(() => { waiting.delete(n); reject(new Error(`${method} did not return`)); }, 30_000); t.unref?.();
      waiting.set(n, { resolve: (v) => { clearTimeout(t); resolve(v); }, reject: (e) => { clearTimeout(t); reject(e); } });
      out.write(`${JSON.stringify({ id: n, method, params, sessionId })}\0`);
    }),
    async close() { try { await Promise.race([this.call('Browser.close'), new Promise((r) => setTimeout(r, 2500))]); } catch { /* closing */ } if (!dead) child.kill(); },
  };
}
