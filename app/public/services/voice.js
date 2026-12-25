// Hearing and speaking.
//
// Hearing is tried in an order that keeps a person's voice as close to home as
// it can: the company's own server first (whisper.cpp, nothing leaves the
// building), then the browser's on-device recogniser where there is one, and
// only then the browser maker's service — which receives the recording, so it
// is never used until the person has been told that and agreed.
//
// Speaking follows the same rule: a voice installed on this device, or, with
// the same agreement, one the browser fetches.
import { api } from './api.js';

const Rec = () => window.SpeechRecognition || window.webkitSpeechRecognition || null;
const TAG = { ar: ['ar-IQ', 'ar-SA', 'ar-EG'], en: ['en-US', 'en-GB'] };

/** Which ear can be used now: 'server' | 'device' | 'cloud' | 'ask' (needs agreement) | null. */
export async function earFor({ server, cloudOk, lang }) {
  if (server && navigator.mediaDevices?.getUserMedia && window.AudioWorkletNode) return { kind: 'server' };
  const R = Rec();
  if (!R) return { kind: null };
  if (typeof R.available === 'function') {
    for (const tag of TAG[lang] || TAG.en) {
      try { if (await R.available({ langs: [tag], processLocally: true }) === 'available') return { kind: 'device', tag }; } catch { /* an older shape of the API */ }
    }
  }
  return { kind: cloudOk ? 'cloud' : 'ask', tag: (TAG[lang] || TAG.en)[0] };
}

function wavOf(chunks, rate) {
  const len = chunks.reduce((a, c) => a + c.length, 0);
  const buf = new DataView(new ArrayBuffer(44 + len * 2));
  const str = (o, s) => { for (let i = 0; i < s.length; i++) buf.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); buf.setUint32(4, 36 + len * 2, true); str(8, 'WAVEfmt '); buf.setUint32(16, 16, true);
  buf.setUint16(20, 1, true); buf.setUint16(22, 1, true); buf.setUint32(24, rate, true); buf.setUint32(28, rate * 2, true);
  buf.setUint16(32, 2, true); buf.setUint16(34, 16, true); str(36, 'data'); buf.setUint32(40, len * 2, true);
  let o = 44;
  for (const c of chunks) for (let i = 0; i < c.length; i++, o += 2) buf.setInt16(o, Math.max(-1, Math.min(1, c[i])) * 0x7fff, true);
  return buf.buffer;
}
function base64(buffer) {
  const b = new Uint8Array(buffer); let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}

const QUIET_MS = 1100;      // a pause this long ends the sentence
const NOTHING_MS = 8000;    // nobody spoke
const LONGEST_MS = 60_000;

/**
 * Listen for one sentence. Returns { stop(), cancel(), done } where `done`
 * resolves to the words, or '' when nobody spoke.
 */
export function listen({ ear, lang, onLevel = () => {}, onPartial = () => {}, onHeard = () => {} }) {
  return ear.kind === 'server' ? record({ lang, onLevel, onHeard }) : recognise({ ear, onLevel, onPartial });
}

function record({ lang, onLevel, onHeard }) {
  let finish = () => {}; let cancelled = false; let early = false;
  const done = (async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    let ctx;
    const chunks = [];
    try {
      ctx = new AudioContext({ sampleRate: 16000 });
      await ctx.audioWorklet.addModule('/services/pcm-worklet.js');
      const node = new AudioWorkletNode(ctx, 'pcm');
      ctx.createMediaStreamSource(stream).connect(node);
      const began = performance.now();
      let floor = 0.006; let spoke = 0; let lastLoud = 0;
      await new Promise((resolve) => {
        finish = resolve;
        if (early) resolve();
        node.port.onmessage = ({ data }) => {
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
          const rms = Math.sqrt(sum / data.length);
          const now = performance.now();
          // The room sets its own floor; speech is what stands well above it.
          if (!spoke) floor = floor * 0.98 + Math.min(rms, 0.03) * 0.02;
          const loud = rms > Math.max(0.012, floor * 2.6);
          if (loud) { spoke = spoke || now; lastLoud = now; }
          onLevel(Math.min(1, rms * 9));
          chunks.push(data);
          // Before anybody speaks, only the last half second is worth keeping.
          if (!spoke && chunks.length > 64) chunks.shift();
          if ((spoke && now - lastLoud > QUIET_MS) || (!spoke && now - began > NOTHING_MS) || now - began > LONGEST_MS) resolve();
        };
      });
      onLevel(0);
      if (cancelled || !spoke) return '';
      onHeard();
      const { text } = await api('/api/deputy/hear', { method: 'POST', body: { audio: base64(wavOf(chunks, ctx.sampleRate)), lang } });
      return cancelled ? '' : text;
    } finally {
      stream.getTracks().forEach((x) => x.stop());
      ctx?.close().catch(() => {});
    }
  })();
  return { stop: () => { early = true; finish(); }, cancel: () => { cancelled = true; early = true; finish(); }, done };
}

function recognise({ ear, onLevel, onPartial }) {
  const r = new (Rec())();
  let cancelled = false;
  const done = new Promise((resolve, reject) => {
    let words = ''; let failed = null;
    r.lang = ear.tag; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
    if (ear.kind === 'device') r.processLocally = true;
    r.onspeechstart = () => onLevel(0.5);
    r.onspeechend = () => onLevel(0);
    r.onresult = (e) => {
      words = [...e.results].map((x) => x[0].transcript).join(' ').trim();
      onLevel(0.3 + Math.random() * 0.5);
      onPartial(words);
    };
    r.onerror = (e) => { if (!['no-speech', 'aborted'].includes(e.error)) failed = e.error; };
    r.onend = () => { onLevel(0); if (failed && !words) reject(new Error(failed)); else resolve(cancelled ? '' : words); };
    r.start();
  });
  return { stop: () => r.stop(), cancel: () => { cancelled = true; r.abort(); }, done };
}

// ---------------------------------------------------------------- speaking --

let voices = [];
const load = () => { voices = window.speechSynthesis?.getVoices() || []; };
if (window.speechSynthesis) { load(); window.speechSynthesis.addEventListener?.('voiceschanged', load); }

export function voiceFor(lang, cloudOk) {
  if (!voices.length) load();
  const mine = voices.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(lang));
  const near = (list) => list.find((v) => /natural|neural|premium|enhanced/i.test(v.name)) || list.find((v) => (TAG[lang] || []).includes(v.lang)) || list[0];
  return near(mine.filter((v) => v.localService)) || (cloudOk ? near(mine) : null) || null;
}
let speaking = 0;
export function hush() { speaking += 1; window.speechSynthesis?.cancel(); }
/** Say it. Resolves true when it was said to the end, false if it was cut short or there is no voice. */
export async function speak(text, { lang, rate = 1, cloudOk = false, onLevel = () => {} } = {}) {
  hush();
  const v = window.speechSynthesis && voiceFor(lang, cloudOk);
  if (!v) return false;
  const me = speaking;
  // Sentence by sentence: some engines stop dead in a long utterance.
  const parts = String(text).replace(/[«»“”*_#`]/g, '').split(/(?<=[.!?؟\n])\s+/).map((s) => s.trim()).filter(Boolean);
  for (const p of parts) {
    if (me !== speaking) return false;
    await new Promise((resolve) => {
      const u = new SpeechSynthesisUtterance(p);
      u.voice = v; u.lang = v.lang; u.rate = rate;
      // An engine that never reports the end must not hold the conversation.
      const guard = setTimeout(resolve, 4000 + p.length * 140);
      const end = () => { clearTimeout(guard); resolve(); };
      u.onboundary = () => onLevel(0.35 + Math.random() * 0.6);
      u.onstart = () => onLevel(0.6);
      u.onend = end; u.onerror = end;
      window.speechSynthesis.speak(u);
    });
  }
  onLevel(0);
  return me === speaking;
}
