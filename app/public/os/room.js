// One call: the sound, the pictures and the room they are drawn in. Staff and
// guests use the same room; only what they may press differs.
//
// Whoever comes in makes the offer to everybody already there, so two people
// never offer at once and there is no collision to undo. Each line carries one
// sound and one picture from the start; turning a camera on or sharing a
// screen swaps what the line carries and needs no new agreement.
import { $, esc, toast } from '/core/dom.js';
import { t } from '/i18n.js';
import { drag, ico, saveAs, say } from './kit.js';

export class Room {
  /** opts: { code, title, video, send(obj), ice(): Promise<{iceServers}>, staff, me, invite?(), minutes?(blob, title, names), done() } */
  constructor(opts) {
    Object.assign(this, opts); this.lines = new Map(); this.mic = true; this.cam = Boolean(opts.video); this.hand = false; this.screen = null; this.local = new MediaStream(); this.said = []; this.over = false; this.lobby = []; this.recording = null;
  }

  async open() {
    this.draw();
    const have = navigator.mediaDevices?.getUserMedia; if (!have) this.warn('A browser gives the microphone only to a secure address (https, or localhost).');
    else for (const want of [{ audio: { echoCancellation: true, noiseSuppression: true }, video: this.cam ? { width: { ideal: 1280 }, height: { ideal: 720 } } : false }, { audio: true, video: false }]) { try { this.keep(await navigator.mediaDevices.getUserMedia(want)); break; } catch { if (!want.video) this.warn('No microphone: the others will not hear you. Allow it in the browser and press the microphone.'); } }
    if (this.over) { this.stopTracks(); return; }
    this.mic = Boolean(this.track('audio')); this.cam = Boolean(this.track('video')); this.ices = await this.ice().catch(() => ({ iceServers: [] })); this.paint(); this.enter?.();
  }

  track(kind) { return this.local.getTracks().find((x) => x.kind === kind && x.readyState === 'live') || null; }
  keep(stream) { for (const x of stream.getTracks()) { const old = this.track(x.kind); if (old) { old.stop(); this.local.removeTrack(old); } this.local.addTrack(x); } this.mine(); }
  stopTracks() { this.local.getTracks().forEach((x) => x.stop()); this.screen?.getTracks().forEach((x) => x.stop()); }
  warn(m) { const n = $('.rm-note', this.el); n.hidden = false; n.textContent = t(m); }

  // --------------------------------------------------------------- the lines --

  line(p, first) {
    const pc = new RTCPeerConnection({ iceServers: this.ices?.iceServers || [] }); const l = { ...p, pc, stream: new MediaStream(), wait: [], queue: Promise.resolve(), first }; this.lines.set(p.peer, l);
    if (first) { pc.addTransceiver('audio'); pc.addTransceiver('video'); this.feed(l); }
    pc.onicecandidate = (e) => { if (e.candidate) this.signal(p.peer, { ice: e.candidate }); };
    pc.ontrack = (e) => { l.stream.getTracks().filter((x) => x.kind === e.track.kind).forEach((x) => l.stream.removeTrack(x)); l.stream.addTrack(e.track); this.tile(l); if (e.track.kind === 'audio') this.listen(l.peer, l.stream); };
    pc.onconnectionstatechange = () => { l.state = pc.connectionState; this.tile(l); if (pc.connectionState === 'failed' && first) this.offer(l, true); };
    if (first) this.offer(l); this.grid(); return l;
  }
  async feed(l) { for (const tr of l.pc.getTransceivers()) { const kind = tr.receiver.track.kind; await tr.sender.replaceTrack(kind === 'video' ? this.picture() : this.track('audio')).catch(() => {}); } }
  picture() { return this.screen?.getVideoTracks()[0] || this.track('video'); }
  offer(l, again) { l.queue = l.queue.then(async () => { await l.pc.setLocalDescription(await l.pc.createOffer({ iceRestart: Boolean(again) })); this.signal(l.peer, { sdp: l.pc.localDescription }); }).catch(() => {}); }
  signal(to, data) { this.send({ op: 'signal', to, data }); }
  heard(from, data) {
    const l = this.lines.get(from); if (!l) return;
    l.queue = l.queue.then(async () => {
      if (data.sdp) {
        await l.pc.setRemoteDescription(data.sdp); for (const c of l.wait.splice(0)) await l.pc.addIceCandidate(c).catch(() => {});
        if (data.sdp.type === 'offer') { l.pc.getTransceivers().forEach((x) => { x.direction = 'sendrecv'; }); await this.feed(l); await l.pc.setLocalDescription(await l.pc.createAnswer()); this.signal(from, { sdp: l.pc.localDescription }); }
      } else if (data.ice) { if (l.pc.remoteDescription) await l.pc.addIceCandidate(data.ice).catch(() => {}); else l.wait.push(data.ice); }
    }).catch(() => {});
  }
  drop(peer) { const l = this.lines.get(peer); if (!l) return; l.pc.close(); this.lines.delete(peer); this.meters?.delete(peer); this.el.querySelector(`[data-peer="${peer}"]`)?.remove(); this.grid(); }

  /** Everything the switchboard says about this call. */
  hear(m) {
    const ops = {
      joined: () => { this.title = m.title; this.you = m.you; for (const p of [...this.lines.keys()]) this.drop(p); this.recording = m.recording; m.peers.forEach((p) => this.line(p, true)); this.lobby = m.lobby || []; this.wait = false; this.state(); this.paint(); },
      came: () => { this.line(m.peer, false); this.note(`${m.peer.name} ${t('joined')}`); },
      went: () => { const l = this.lines.get(m.peer); if (l) this.note(`${l.name} ${t('left')}`); if (this.recording === m.peer) this.recording = null; this.drop(m.peer); this.paint(); },
      signal: () => this.heard(m.from, m.data), state: () => { const l = this.lines.get(m.peer.peer); if (l) { if (m.peer.hand && !l.hand) this.note(`${l.name} ${t('raised a hand')}`); Object.assign(l, m.peer); this.tile(l); this.grid(); } },
      say: () => this.message(m.from, m.text), recording: () => { this.recording = m.by ? m.peer : null; this.note(m.by ? `${m.by} ${t('is recording this call')}` : t('Recording stopped')); if (!m.by && this.taping && m.peer === this.you) this.endTape(); if (m.by && m.peer === this.you) this.startTape(); this.paint(); },
      lobby: () => { this.lobby = m.lobby; this.paint(); }, waiting: () => { this.wait = true; this.title = m.title; this.paint(); },
      'turned-away': () => this.close('You were not let in.'), full: () => this.close('This call is full.'), ended: () => this.close('The call is over.'), 'no-answer': () => this.note(`${m.who}: ${t('no answer')}`), declined: () => this.note(`${m.who}: ${t('cannot talk now')}`),
    }; if (Object.hasOwn(ops, m.op)) ops[m.op]();
  }
  state() { this.send({ op: 'state', mic: this.mic, cam: this.cam, hand: this.hand, screen: Boolean(this.screen) }); }

  // --------------------------------------------------------------- the buttons --

  async toggle(kind) {
    const key = kind === 'audio' ? 'mic' : 'cam'; const had = this.track(kind);
    if (this[key]) { this[key] = false; if (kind === 'audio') { if (had) had.enabled = false; } else if (had) { had.stop(); this.local.removeTrack(had); } } else {
      try { if (had) had.enabled = true; else this.keep(await navigator.mediaDevices.getUserMedia({ [kind]: true })); this[key] = true; } catch { toast(t(kind === 'audio' ? 'The browser did not give the microphone' : 'The browser did not give the camera'), true); return; }
    }
    await this.refeed(); this.state(); this.mine(); this.paint();
  }
  refeed() { return Promise.all([...this.lines.values()].map((l) => this.feed(l))); }
  async share() {
    if (this.screen) { this.screen.getTracks().forEach((x) => x.stop()); this.screen = null; } else {
      if (!navigator.mediaDevices?.getDisplayMedia) { toast(t('This browser cannot share a screen'), true); return; }
      try { this.screen = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 15 } } }); } catch { return; } const v = this.screen.getVideoTracks()[0]; v.contentHint = 'detail'; v.addEventListener('ended', () => { if (this.screen) this.share(); });
    }
    await this.refeed(); this.state(); this.mine(); this.paint(); this.grid();
  }
  message(from, text, mine) { this.said.push({ from, text }); const li = document.createElement('p'); li.className = mine ? 'me' : ''; li.innerHTML = `<b dir="auto">${esc(from)}</b><span dir="auto">${esc(text)}</span>`; const box = $('.rm-said', this.el); box.append(li); box.scrollTop = box.scrollHeight; if (!mine && $('.rm-chat', this.el).hidden) { this.note(`${from}: ${text.slice(0, 80)}`); $('[data-r="chat"]', this.el).classList.add('has'); } }
  note(s) { const n = $('.rm-flash', this.el); n.textContent = s; n.classList.add('on'); clearTimeout(this.flash); this.flash = setTimeout(() => n.classList.remove('on'), 4500); }

  // ----------------------------------------------------------------- hearing --

  audio() { if (!this.ac) { this.ac = new AudioContext(); this.meters = new Map(); this.beat = setInterval(() => this.whoSpeaks(), 250); } if (this.ac.state === 'suspended') this.ac.resume().catch(() => {}); return this.ac; }
  listen(peer, stream) { try { const ac = this.audio(); const a = ac.createAnalyser(); a.fftSize = 512; const src = ac.createMediaStreamSource(new MediaStream(stream.getAudioTracks())); src.connect(a); if (this.mix) src.connect(this.mix); this.meters.set(peer, { a, src, buf: new Uint8Array(a.fftSize) }); } catch { /* it is heard all the same */ } }
  whoSpeaks() { for (const [p, m] of this.meters) { m.a.getByteTimeDomainData(m.buf); let s = 0; for (const v of m.buf) s += (v - 128) ** 2; this.el.querySelector(`[data-peer="${p}"]`)?.classList.toggle('speaks', Math.sqrt(s / m.buf.length) > 5); } }
  startTape() {
    const ac = this.audio(); this.mix = ac.createMediaStreamDestination(); for (const m of this.meters.values()) m.src.connect(this.mix); const mine = this.track('audio'); if (mine) ac.createMediaStreamSource(new MediaStream([mine])).connect(this.mix);
    const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg'].find((x) => MediaRecorder.isTypeSupported(x)); const chunks = []; const rec = new MediaRecorder(this.mix.stream, { mimeType: mime, audioBitsPerSecond: 48000 }); rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    this.names = new Set([this.me, ...[...this.lines.values()].map((l) => l.name)]); this.taped = new Promise((r) => { rec.onstop = () => r(new Blob(chunks, { type: (mime || 'audio/webm').split(';')[0] })); }); rec.start(2000); this.taping = rec;
  }
  async endTape() { const r = this.taping; if (!r) return; this.taping = null; [...this.lines.values()].forEach((l) => this.names.add(l.name)); if (r.state !== 'inactive') r.stop(); const blob = await this.taped; this.mix = null; if (this.minutes) this.minutes(blob, this.title, [...this.names]); else saveAs(`${this.title}.${blob.type.split('/')[1]}`, blob); }

  // --------------------------------------------------------------- the picture --

  draw() {
    const el = document.createElement('section'); this.el = el; el.className = 'room'; el.dataset.noI18n = ''; el.setAttribute('aria-label', t('Call')); const b = (id, icon, label) => `<button type="button" class="rb" data-r="${id}" aria-label="${say(label)}" title="${say(label)}">${ico(icon)}</button>`;
    el.innerHTML = `<header class="rm-top"><span class="rm-rec" hidden>${ico('rec')} ${say('Recording')}</span><h2 dir="auto"></h2><time></time><span class="grow"></span><button type="button" class="ib" data-r="small" aria-label="${say('Smaller')}" title="${say('Smaller')}">${ico('back')}</button></header><div class="rm-note" role="status" hidden></div><div class="rm-lobby"></div><div class="rm-main"><div class="rm-grid"><figure class="seat me" data-peer="me"><video autoplay playsinline muted></video><i class="av" aria-hidden="true"></i><figcaption></figcaption></figure></div><aside class="rm-chat" hidden><div class="rm-said" aria-live="polite"></div><form><input maxlength="2000" autocomplete="off" aria-label="${say('Write a message')}" placeholder="${say('Write a message')}"><button class="ib" aria-label="${say('Send')}">${ico('sent')}</button></form></aside></div><div class="rm-flash" role="status"></div>
      <footer class="rm-bar">${b('mic', 'mic', 'Microphone')}${b('cam', 'video', 'Camera')}${b('screen', 'screen', 'Share the screen')}${b('hand', 'hand', 'Raise a hand')}${b('chat', 'chat', 'Messages')}${this.staff && this.invite ? b('add', 'people', 'Bring somebody in') : ''}${this.staff ? b('rec', 'rec', 'Record') : ''}${b('hang', 'hang', 'Leave')}</footer>`;
    document.body.append(el); const act = { mic: () => this.toggle('audio'), cam: () => this.toggle('video'), screen: () => this.share(), hand: () => { this.hand = !this.hand; this.state(); this.mine(); this.paint(); }, chat: () => { const c = $('.rm-chat', el); c.hidden = !c.hidden; $('[data-r="chat"]', el).classList.remove('has'); this.paint(); if (!c.hidden) $('input', c).focus(); }, add: () => this.invite(), rec: () => this.send({ op: 'record', on: !this.taping }), hang: () => this.leave(), small: () => { el.classList.toggle('small'); el.style.cssText = ''; } };
    el.addEventListener('click', (e) => { const r = e.target.closest('[data-r]')?.dataset.r; if (r) act[r](); const l = e.target.closest('[data-let]'); if (l) this.send({ op: 'admit', peer: l.dataset.let, yes: l.dataset.yes === '1' }); const f = e.target.closest('.seat'); if (f && !el.classList.contains('small')) { const was = f.classList.contains('big'); el.querySelectorAll('.big').forEach((x) => x.classList.remove('big')); f.classList.toggle('big', !was); this.grid(); } });
    $('.rm-chat form', el).addEventListener('submit', (e) => { e.preventDefault(); const i = $('.rm-chat input', el); const v = i.value.trim(); if (!v) return; this.send({ op: 'say', text: v }); this.message(this.me, v, true); i.value = ''; });
    $('.rm-top', el).addEventListener('pointerdown', (e) => { if (!el.classList.contains('small') || e.target.closest('button')) return; const r = el.getBoundingClientRect(); const dx = e.clientX - r.left; const dy = e.clientY - r.top; drag(e, (m) => { el.style.inset = 'auto'; el.style.left = `${Math.max(0, Math.min(innerWidth - r.width, m.clientX - dx))}px`; el.style.top = `${Math.max(0, Math.min(innerHeight - r.height, m.clientY - dy))}px`; }); });
    const from = Date.now(); this.clock = setInterval(() => { const s = Math.floor((Date.now() - from) / 1000); $('.rm-top time', el).textContent = `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ''}${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }, 1000); this.mine(); this.paint(); this.grid();
  }
  seat(host, { name, stream, cam, mic, hand, screen, state, mute }) {
    const v = $('video', host); if (v.srcObject !== stream) v.srcObject = stream; v.muted = Boolean(mute); if (v.paused) v.play?.().catch(() => {}); host.classList.toggle('dark', !cam && !screen); host.classList.toggle('screen', Boolean(screen)); $('.av', host).textContent = [...String(name || '?')][0]; $('figcaption', host).innerHTML = `${mic ? '' : ico('nomic')}${hand ? ico('hand') : ''}<span dir="auto">${esc(name)}</span>${state && !['connected', 'completed'].includes(state) ? `<em>${say(state === 'failed' ? 'No way through' : 'Connecting…')}</em>` : ''}`;
  }
  mine() { const p = this.picture(); if (!this.view || this.view.getTracks()[0] !== p) this.view = new MediaStream(p ? [p] : []); this.seat($('.seat.me', this.el), { name: `${this.me} (${t('you')})`, stream: this.view, cam: this.cam, mic: this.mic, hand: this.hand, screen: Boolean(this.screen), mute: true }); }
  tile(l) { let f = this.el.querySelector(`[data-peer="${l.peer}"]`); if (!f) { f = document.createElement('figure'); f.className = 'seat'; f.dataset.peer = l.peer; f.innerHTML = '<video autoplay playsinline></video><i class="av" aria-hidden="true"></i><figcaption></figcaption>'; $('.rm-grid', this.el).append(f); } this.seat(f, { ...l, state: l.pc.connectionState }); if (l.pc.connectionState === 'failed') this.warn('Two of you could not reach each other. Across strict networks a call needs a relay: ask whoever runs the server to set one.'); }
  grid() { for (const l of this.lines.values()) this.tile(l); const n = this.lines.size + 1; const g = $('.rm-grid', this.el); g.style.setProperty('--cols', n < 2 ? 1 : n < 5 ? 2 : 3); g.classList.toggle('two', n === 2); g.classList.toggle('focus', Boolean($('.big', g) || $('.screen:not(.me)', g))); }
  paint() {
    const el = this.el; $('h2', el).textContent = this.title || t('Call'); const on = (id, yes, icon) => { const b = el.querySelector(`[data-r="${id}"]`); if (!b) return; b.classList.toggle('off', yes === false); b.classList.toggle('on', yes === true && !['mic', 'cam'].includes(id)); b.setAttribute('aria-pressed', Boolean(yes)); if (icon) b.innerHTML = ico(icon); };
    on('mic', this.mic, this.mic ? 'mic' : 'nomic'); on('cam', this.cam, this.cam ? 'video' : 'novideo'); on('screen', Boolean(this.screen) || null); on('hand', this.hand || null); on('chat', !$('.rm-chat', el).hidden || null); on('rec', Boolean(this.taping) || null);
    $('.rm-rec', el).hidden = !this.recording; el.classList.toggle('waiting', Boolean(this.wait)); if (this.wait) this.warn('You are at the door. Somebody inside will let you in.'); else if ($('.rm-note', el).textContent === t('You are at the door. Somebody inside will let you in.')) $('.rm-note', el).hidden = true;
    $('.rm-lobby', el).innerHTML = this.lobby.map((g) => `<div><b dir="auto">${esc(g.name)}</b> <span>${say('is at the door')}</span><button type="button" class="btn btn-sm btn-primary" data-let="${esc(g.peer)}" data-yes="1">${say('Let in')}</button><button type="button" class="btn btn-sm" data-let="${esc(g.peer)}" data-yes="0">${say('Turn away')}</button></div>`).join('');
  }
  leave() { this.send({ op: 'leave' }); this.close(); }
  close(why = '') { if (this.over) return; this.over = true; if (this.taping) this.endTape(); clearInterval(this.clock); clearInterval(this.beat); for (const l of this.lines.values()) l.pc.close(); this.lines.clear(); this.stopTracks(); setTimeout(() => this.ac?.close().catch(() => {}), 1500); this.el.remove(); if (why) toast(t(why)); this.done?.(why); }
}
