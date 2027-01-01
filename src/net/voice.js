// Talking to friends in a room. The voices go straight from browser to browser; the server only helps them find each other.
import { online } from '../state.js';
import { say } from './cars.js';

// These two tell a browser its own address on the internet, which it needs to be found. They never get to hear anything.
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
export const voice = { on: false, busy: false, muted: false };
const friends = new Map();               // by the number of their visit: { seat, id, pc, sound, early, works, tries, loud }
let mic = null, changed = () => {};
/** Runs `f` whenever somebody joins, leaves, mutes or starts to speak. */
export const onVoice = (f) => { changed = f; };
export const canTalk = () => !!navigator.mediaDevices?.getUserMedia && 'RTCPeerConnection' in window;
const WHY = { NotAllowedError: 'The browser may not use the microphone. Allow it in the settings of this page.', NotFoundError: 'No microphone was found.', NotReadableError: 'Another program is using the microphone.' };
const playerAt = (seat) => online.room?.players.find((p) => p.seat === seat);
const own = () => playerAt(online.room?.seat)?.voice ?? 0;

/** Joins the voice chat. Gives a text when it does not work. */
export async function joinVoice() {
  if (voice.on || voice.busy || !online.room) return '';
  if (!canTalk()) return 'This browser cannot do voice chat here.';
  const room = online.room.code;
  voice.busy = true; changed();
  try {
    const got = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    if (online.room?.code !== room) { got.getTracks().forEach((t) => t.stop()); return ''; }      // left while the browser was asking
    mic = got; voice.on = true; voice.muted = false;
    mic.getAudioTracks()[0].onended = () => leaveVoice();
    say({ t: 'voice', on: true });
    return '';
  } catch (e) { return WHY[e.name] ?? 'The microphone could not be opened.'; } finally { voice.busy = false; changed(); }
}
export function leaveVoice() {
  for (const f of [...friends.values()]) drop(f);
  mic?.getTracks().forEach((t) => { t.onended = null; t.stop(); });
  if (voice.on && online.room) say({ t: 'voice', on: false });
  mic = null; voice.on = voice.muted = false; changed();
}
export function muteMe(on = !voice.muted) { if (!mic) return; voice.muted = on; mic.getAudioTracks().forEach((t) => { t.enabled = !on; }); changed(); }

/** Friends the player does not want to hear or read, by their number. */
const hushed = new Set();
export const isHushed = (seat) => hushed.has(playerAt(seat)?.id);
export function hush(seat) { const id = playerAt(seat)?.id; if (!id) return; if (!hushed.delete(id)) hushed.add(id); for (const f of friends.values()) f.sound.muted = isHushed(f.seat); changed(); }
/** 'speaks', 'on', 'wait' while it is connecting, 'lost' when two networks do not let each other in, or '' without voice. */
export function voiceOf(seat) {
  const p = playerAt(seat);
  if (!p?.voice) return '';
  if (seat === online.room.seat) return voice.muted ? 'mute' : 'on';
  const f = friends.get(p.voice);
  return !voice.on || !f ? 'on' : f.lost ? 'lost' : f.pc.connectionState !== 'connected' ? 'wait' : f.loud && !f.sound.muted ? 'speaks' : 'on';
}

/** Brings the connections in line with who is in the voice chat. The one who came first calls the others. */
export function matchVoices() {
  const me = own(), there = new Map(voice.on && me ? online.room.players.filter((p) => p.voice && p.voice !== me).map((p) => [p.voice, p.seat]) : []);
  for (const f of [...friends.values()]) if (!there.has(f.id)) drop(f);
  for (const [id, seat] of there) if (!friends.has(id)) { const f = meet(id, seat); if (me < id) call(f); }
  changed();
}
function drop(f) { friends.delete(f.id); f.pc.onicecandidate = f.pc.ontrack = f.pc.onconnectionstatechange = null; f.pc.close(); f.sound.srcObject = null; }
function meet(id, seat) {
  const pc = new RTCPeerConnection({ iceServers: ICE }), f = { id, seat, pc, sound: new Audio(), early: [], works: Promise.resolve(), tries: 0, loud: false, lost: false };
  friends.set(id, f);
  f.sound.autoplay = true; f.sound.muted = isHushed(seat);
  for (const t of mic.getAudioTracks()) pc.addTrack(t, mic);
  pc.onicecandidate = (e) => { if (e.candidate) send(f, { ice: e.candidate.toJSON() }); };
  pc.ontrack = (e) => { f.sound.srcObject = e.streams[0] ?? new MediaStream([e.track]); f.sound.play().catch(() => {}); };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'connected') { f.tries = 0; f.lost = false; }
    if (pc.connectionState === 'failed') { if (own() < id && f.tries++ < 2) call(f, true); else f.lost = true; }
    changed();
  };
  return f;
}
const send = (f, m) => say({ t: 'link', to: f.seat, voice: f.id, ...m });
/** What is done to a connection happens one after the other. */
const then = (f, work) => { f.works = f.works.then(() => friends.get(f.id) === f ? work() : null).catch((e) => { if (friends.get(f.id) === f) { console.warn('Voice:', e.message); f.lost = true; changed(); } }); };
const call = (f, again) => then(f, async () => { await f.pc.setLocalDescription(await f.pc.createOffer({ iceRestart: !!again })); send(f, { type: 'offer', sdp: f.pc.localDescription.sdp }); });
/** A friend's browser tells ours how to find it. */
export function hearLink(m) {
  const f = friends.get(m.voice);
  if (!f) return;
  then(f, async () => {
    if (m.ice) { if (f.pc.remoteDescription) await f.pc.addIceCandidate(m.ice); else f.early.push(m.ice); return; }
    await f.pc.setRemoteDescription({ type: m.type, sdp: m.sdp });
    for (const c of f.early.splice(0)) await f.pc.addIceCandidate(c);
    if (m.type === 'offer') { await f.pc.setLocalDescription(await f.pc.createAnswer()); send(f, { type: 'answer', sdp: f.pc.localDescription.sdp }); }
  });
}
// Who is speaking? The browser knows how loud the last piece of sound was.
setInterval(() => {
  let news = false;
  for (const f of friends.values()) {
    const loud = (f.pc.getReceivers()[0]?.getSynchronizationSources?.()[0]?.audioLevel ?? 0) > 0.015;
    f.quiet = loud ? 0 : (f.quiet ?? 9) + 1;
    const now = f.quiet < 4;
    if (now !== f.loud) { f.loud = now; news = true; }
  }
  if (news) changed();
}, 120);
