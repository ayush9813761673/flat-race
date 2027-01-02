// Saves a piece of the replay as a video file, made on this device.
import { $ } from '../env.js';
import { race } from '../state.js';
import { sound } from '../audio/sound.js';

const LONG = 15, KINDS = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
const button = $('f-clip'), stage = document.querySelector('canvas'), kind = window.MediaRecorder && stage.captureStream ? KINDS.find((k) => MediaRecorder.isTypeSupported(k)) : null;
let film = null, left = 0, timer = 0;
export const clip = { get on() { return !!film; }, last: null };
const say = () => { button.textContent = film ? `Stop (${left})` : 'Save clip'; button.setAttribute('aria-pressed', !!film); };
/** Starts to film, or stops and saves. It stops by itself after 15 seconds, or when the replay is closed. */
export function saveClip() {
  if (film) return film.state !== 'inactive' && film.stop();
  if (!kind || race.state !== 'replay') return;
  const parts = [], stream = stage.captureStream(30);
  let ears = null;
  if (sound.music) { ears = sound.ctx.createMediaStreamDestination(); sound.music.connect(ears); for (const t of ears.stream.getAudioTracks()) stream.addTrack(t); }
  film = new MediaRecorder(stream, { mimeType: kind, videoBitsPerSecond: 9e6 });
  film.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
  film.onstop = () => {
    clearInterval(timer); if (ears) sound.music.disconnect(ears); for (const t of stream.getTracks()) t.stop();
    const blob = new Blob(parts, { type: kind }), a = document.createElement('a');
    film = null; say(); clip.last = { size: blob.size, type: kind };
    if (!blob.size) return;
    a.href = URL.createObjectURL(blob); a.download = `turbo-yeti.${kind.startsWith('video/mp4') ? 'mp4' : 'webm'}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  };
  film.start(500); left = LONG; say();
  timer = setInterval(() => { left--; if (left <= 0 || race.state !== 'replay') { if (film?.state !== 'inactive') film?.stop(); } else say(); }, 1000);
}
button.hidden = !kind;
button.onclick = saveClip;
