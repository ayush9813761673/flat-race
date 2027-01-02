// The player's own songs: files from this device. They are kept in this browser and played here, and never sent anywhere.
import { settings, store, volume } from '../state.js';
import { sound } from './sound.js';

const MOST = 60, KINDS = /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|webm)$/i;
/** songs: { key, name, file }. bad: how many in a row could not be played. */
export const own = { songs: [], at: 0, bad: 0, ready: null };
const now = { audio: null, gain: null, song: null, url: null, stop: 0 };
let changed = () => {};
/** Runs `f` whenever the list, or the song that plays, is another one. */
export function onOwn(f) { changed = f; }

/** One job in the drawer of this browser. Where there is none (a private window), the songs stay until the page is closed. */
const drawer = (how, job) => new Promise((done, fail) => {
  const open = indexedDB.open('flat-race', 1);
  open.onupgradeneeded = () => open.result.createObjectStore('songs', { autoIncrement: true });
  open.onerror = () => fail(open.error);
  open.onsuccess = () => { const db = open.result, t = db.transaction('songs', how), r = job(t.objectStore('songs')); t.oncomplete = () => { db.close(); done(r?.result); }; t.onerror = t.onabort = () => { db.close(); fail(t.error); }; };
});
own.ready = (async () => {
  try { const [files, keys] = [await drawer('readonly', (s) => s.getAll()), await drawer('readonly', (s) => s.getAllKeys())]; own.songs = files.map(({ name, file }, i) => ({ name, file, key: keys[i] })); } catch { /* none kept */ }
  own.at = Math.min(Math.max(0, Math.floor(+store.get('ownsong') || 0)), Math.max(0, own.songs.length - 1));
  changed();
})();
/** True when the player's own songs are what plays. */
export const ownPlays = () => settings.play === 'own' && own.songs.length > 0;
export const ownName = () => own.songs[own.at]?.name ?? '';
export function nextOwn(by = 1) { const n = own.songs.length; if (!n) return; own.at = (own.at + by + n) % n; store.set('ownsong', own.at); changed(); }
/** Takes files in. Gives back how many were songs. */
export async function addSongs(files) {
  await own.ready;
  let n = 0;
  for (const file of files) {
    if (own.songs.length >= MOST || !(file.type.startsWith('audio/') || KINDS.test(file.name))) continue;
    const song = { name: file.name.replace(/\.[^.]+$/, '').slice(0, 80), file, key: null };
    try { song.key = await drawer('readwrite', (s) => s.add({ name: song.name, file })); } catch { /* no room: only until the page is closed */ }
    own.songs.push(song); n++;
  }
  own.bad = 0; changed();
  return n;
}
export async function dropSongs() { own.songs = []; own.at = 0; store.set('ownsong', 0); changed(); try { await drawer('readwrite', (s) => s.clear()); } catch { /* nothing was kept */ } }

/** Once for every picture: plays or stops. `on`: nothing else keeps it quiet. */
export function playOwn(on) {
  const x = sound.ctx, song = ownPlays() && own.bad < own.songs.length ? own.songs[own.at] : null, loud = on && song ? 0.32 * volume('tunes') : 0;
  if (!now.audio) {
    if (!loud) return;
    const a = now.audio = new Audio(); now.gain = x.createGain(); now.gain.gain.value = 0;
    x.createMediaElementSource(a).connect(now.gain); now.gain.connect(x.destination);
    a.onended = () => nextOwn();
    a.onplaying = () => { own.bad = 0; };
    a.onerror = () => { if (!now.song) return; own.bad++; nextOwn(); };          // a file this browser cannot play: the next one
  }
  now.gain.gain.setTargetAtTime(loud, x.currentTime, 0.12);
  if (!loud) { if (!now.audio.paused && (now.stop ||= x.currentTime) < x.currentTime - 0.5) now.audio.pause(); return; }
  now.stop = 0;
  const again = own.songs.length === 1 && now.audio.ended;
  if (now.song !== song) { if (now.url) URL.revokeObjectURL(now.url); now.song = song; now.audio.src = now.url = URL.createObjectURL(song.file); }
  if ((now.audio.paused || again) && !now.wait) { now.wait = true; now.audio.play().catch(() => {}).finally(() => { now.wait = false; }); }
}
export const ownNow = () => ({ time: now.audio?.currentTime ?? 0, paused: now.audio?.paused ?? true, gain: now.gain?.gain.value ?? 0 });
