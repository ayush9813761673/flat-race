// The Turbo Yeti server: hands out the game, signs players in and passes cars between them.
//
// Settings (environment variables):
//   PORT             where to listen (3000)
//   NODE_ENV         "production" when it runs online, over https
//   SESSION_SECRET   a long random text that signs the login cookie; without it, a restart signs everyone out
//   RESEND_API_KEY   key from resend.com, sends login codes
//   MAIL_FROM        sender, such as "Turbo Yeti <play@example.com>"
//                    With these two, players sign in by email. Without them, they only pick a name.
//   LOGIN            "email" tries the email login on your own computer: codes are printed here
//   TRUST_PROXY      "1" when a host such as Render stands in front (then the visitor's address comes from it)
import http from 'node:http';
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { WebSocketServer } from 'ws';
import { cleanChat, cleanLook, MAPS, OPEN, FINISH, CARS, LAPS, HANDLING, TIMES, WEATHERS, ROOM_MODES, ENDLESS } from './shared/catalog.js';

const LONGEST = 8192;      // a message that connects two voices is long, all others stay under 2048
const GRACE = 8000, HOLD = 15 * 60_000;      // a lost connection: so long a race waits for the player, and so long the seat in the room is kept
const TAKEN = 4001;
const SEATS = 4, COUNTDOWN = 3000, TOP_SPEED = 115, DAY = 86400_000;
/** The files of the game. Only plain names in these folders are handed out, so nobody can walk to another one. */
const FILE = /^\/(?:styles\.css|(?:src|shared)\/(?:[\w-]+\/)*[\w-]+\.js|assets\/(?:[\w-]+\/)*[\w-]+\.(?:glb|bin|jpg|webp|png|svg|hdr|mp3))$/;
const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', glb: 'model/gltf-binary', bin: 'application/octet-stream', jpg: 'image/jpeg', webp: 'image/webp', mp3: 'audio/mpeg', png: 'image/png', svg: 'image/svg+xml', hdr: 'application/octet-stream' };

/** Sends the code by email, through Resend. */
async function resend({ key, from }, to, code) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from, to, subject: `${code} is your Turbo Yeti code`, text: `Your code is ${code}. It works for 10 minutes.\n\nIf you didn't ask for it, you can ignore this email.` }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Resend answered ${res.status}`);
}

/** Counts events for each key and says no after `most` of them in `per` milliseconds. */
function limiter(most, per) {
  const seen = new Map();
  setInterval(() => { const now = Date.now(); for (const [k, v] of seen) if (v.until < now) seen.delete(k); }, 60_000).unref();
  return (key) => {
    const now = Date.now(), v = seen.get(key);
    if (!v || v.until < now) { seen.set(key, { n: 1, until: now + per }); return true; }
    return ++v.n <= most;
  };
}

/** Without `sendCode`, players sign in with just a name. */
export function createServer({ secret, sendCode = null, secure = false, trustProxy = false, grace = GRACE, hold = HOLD }) {
  const sign = (text) => createHmac('sha256', secret).update(text).digest('base64url');
  const same = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

  // ── Login ─────────────────────────────────────────────────────────────────
  // Nothing is stored for good: a code lives 10 minutes in memory, and the login itself is a signed cookie.
  // The cookie holds a scrambled id and the player's name, never the email address.
  const codes = new Map();
  setInterval(() => { for (const [k, v] of codes) if (v.until < Date.now()) codes.delete(k); }, 60_000).unref();
  const mailOne = limiter(5, 3600_000), mailIp = limiter(15, 3600_000), mailAll = limiter(300, 3600_000), tryIp = limiter(40, 3600_000), nameIp = limiter(60, 3600_000);

  const token = (user) => { const body = Buffer.from(JSON.stringify(user)).toString('base64url'); return `${body}.${sign('session:' + body)}`; };
  function userOf(req) {
    const [body, mac] = (/(?:^|;\s*)race=([^;]+)/.exec(req.headers.cookie ?? '')?.[1] ?? '').split('.');
    if (!body || !mac || !same(mac, sign('session:' + body))) return null;
    const user = JSON.parse(Buffer.from(body, 'base64url'));
    return user.until > Date.now() ? user : null;
  }
  const cookie = (value, age) => `race=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${secure ? '; Secure' : ''}`;
  const ipOf = (req) => (trustProxy && req.headers['x-forwarded-for']?.split(',')[0].trim()) || req.socket.remoteAddress;
  const cleanEmail = (v) => { const e = String(v ?? '').trim().toLowerCase(); return e.length <= 254 && /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/.test(e) ? e : null; };
  const cleanName = (v) => String(v ?? '').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);

  const api = {
    async 'GET /api/me'(req) { const u = userOf(req); return [200, { name: u?.name ?? null, login: sendCode ? 'email' : 'name' }]; },
    async 'POST /api/logout'() { return [200, { ok: true }, { 'set-cookie': cookie('', 0) }]; },
  };
  const signIn = (id, name) => [200, { name }, { 'set-cookie': cookie(token({ id, name, until: Date.now() + 30 * DAY }), 30 * 86400) }];
  const SHORT = [400, { error: 'Pick a name with at least 2 letters.' }];
  const byName = {
    async 'POST /api/name'(req, body) {
      const name = cleanName(body.name);
      if (name.length < 2) return SHORT;
      if (!nameIp(ipOf(req))) return [429, { error: 'Too many tries. Try again in an hour.' }];
      return signIn(randomBytes(16).toString('base64url'), name);
    },
  };
  const byEmail = {
    async 'POST /api/login'(req, body) {
      const email = cleanEmail(body.email);
      if (!email) return [400, { error: 'That does not look like an email address.' }];
      const id = sign('player:' + email);
      if (!mailIp(ipOf(req)) || !mailOne(id) || !mailAll('all')) return [429, { error: 'Too many codes were asked for. Try again in an hour.' }];
      const code = String(randomInt(1e6)).padStart(6, '0');
      codes.set(id, { mac: sign(`code:${id}:${code}`), left: 5, until: Date.now() + 600_000 });
      try { await sendCode(email, code); } catch (e) {
        codes.delete(id);
        console.error('The code could not be sent:', e.message);
        return [502, { error: 'The email could not be sent. Try again in a moment.' }];
      }
      return [200, { ok: true }];
    },
    async 'POST /api/verify'(req, body) {
      const email = cleanEmail(body.email), name = cleanName(body.name), code = String(body.code ?? '').replace(/\s/g, '');
      if (name.length < 2) return SHORT;
      if (!tryIp(ipOf(req))) return [429, { error: 'Too many tries. Try again in an hour.' }];
      const id = email && sign('player:' + email), found = id && codes.get(id);
      if (!found || found.until < Date.now() || found.left-- <= 0) return [400, { error: 'This code no longer works. Ask for a new one.' }];
      if (!same(found.mac, sign(`code:${id}:${code}`))) return [400, { error: 'That is not the code from the email.' }];
      codes.delete(id);
      return signIn(id.slice(0, 22), name);
    },
  };
  Object.assign(api, sendCode ? byEmail : byName);

  const HEADERS = {
    'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin',
    'content-security-policy': "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self' ws: wss: https://cdn.jsdelivr.net https://dl.polyhaven.org; frame-ancestors 'none'",
  };
  async function readBody(req) {
    let text = '';
    for await (const part of req) if ((text += part).length > 2000) throw new Error('too long');
    const body = JSON.parse(text || '{}');
    if (!body || typeof body !== 'object') throw new Error('not an object');
    return body;
  }
  const server = http.createServer(async (req, res) => {
    const path = req.url.split('?')[0];
    const send = (status, body, more) => { res.writeHead(status, { ...HEADERS, 'content-type': 'application/json', 'cache-control': 'no-store', ...more }); res.end(JSON.stringify(body)); };
    try {
      if (req.method === 'GET' && (path === '/' || FILE.test(path))) {
        const name = path === '/' ? 'index.html' : path.slice(1);
        const file = await readFile(new URL(name, import.meta.url)).catch(() => null);
        if (!file) return send(404, { error: 'Not found' });
        // The browser asks every time whether a file is still the same, so an update never mixes old and new ones.
        const tag = `"${createHash('sha256').update(file).digest('base64url').slice(0, 22)}"`, known = req.headers['if-none-match']?.includes(tag);
        res.writeHead(known ? 304 : 200, { ...HEADERS, 'content-type': TYPES[name.split('.').pop()], 'cache-control': 'no-cache', etag: tag });
        return res.end(known ? undefined : file);
      }
      if (path === '/healthz') return send(200, { ok: true });
      const run = Object.hasOwn(api, `${req.method} ${path}`) && api[`${req.method} ${path}`];
      if (!run) return send(404, { error: 'Not found' });
      if (req.method === 'POST' && !req.headers['content-type']?.startsWith('application/json')) return send(415, { error: 'Send JSON' });
      let body = {};
      if (req.method === 'POST') try { body = await readBody(req); } catch { return send(400, { error: 'Bad request' }); }
      send(...await run(req, body));
    } catch (e) {
      console.error(e);
      if (!res.headersSent) send(500, { error: 'Something went wrong' }); else res.end();
    }
  });

  // ── Rooms ─────────────────────────────────────────────────────────────────
  // Every player drives their own car and tells the others where it is. The host also drives the empty seats.
  // A room stays open from race to race until everybody has left it. Who loses the connection keeps the seat for a while,
  // and comes back to it with the key that only their own browser was told.
  const rooms = new Map(), wss = new WebSocketServer({ noServer: true, maxPayload: LONGEST });
  const joinIp = limiter(60, 600_000), openIp = limiter(60, 600_000), backIp = limiter(300, 600_000);
  server.on('upgrade', (req, socket, head) => {
    const user = userOf(req);
    let origin = null;
    try { origin = new URL(req.headers.origin).host; } catch { /* no origin */ }
    if (req.url !== '/ws' || !user || origin !== req.headers.host) return socket.end(`HTTP/1.1 ${user ? 403 : 401} No\r\nConnection: close\r\n\r\n`);
    wss.handleUpgrade(req, socket, head, (ws) => welcome(ws, user, ipOf(req)));
  });

  const tell = (ws, msg) => { if (ws.readyState === 1 && ws.bufferedAmount < 65536) ws.send(JSON.stringify(msg)); };
  const all = (room, msg, except) => { for (const p of room.players.values()) if (p !== except) tell(p.ws, msg); };
  const news = (room) => { for (const p of room.players.values()) tell(p.ws, {
    t: 'room', code: room.code, seat: p.seat, host: room.host, state: room.state, round: room.round, key: p.key, racing: [...room.racing], map: room.map, laps: room.laps, physics: room.physics, weather: room.weather, time: room.time, mode: room.mode,
    players: [...room.players.values()].map((o) => ({ seat: o.seat, id: o.id, name: o.name, car: o.car, look: o.look, voice: o.voice, away: !!o.away })),
  }); };

  const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', CODE = /^[A-HJ-NP-Z]{5}$/;
  function open(code) {
    if (!code) do code = Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (rooms.has(code));
    const room = { code, players: new Map(), host: 0, owner: 0, round: 0, state: 'lobby', map: 'winter', laps: 2, physics: 'new', weather: 'usual', time: 'usual', mode: 'race', racing: new Set(), raced: new Set(), done: new Map(), last: new Map(), goAt: 0, timer: null };
    rooms.set(code, room);
    return room;
  }
  /** Who leads: the owner, whenever they are here. In a running race it is somebody who drives, for the host also moves the cars of the computer. */
  function lead(room) {
    const everyone = [...room.players.values()], here = everyone.filter((p) => !p.gone), driving = room.state === 'race' ? here.filter((p) => room.racing.has(p.seat)) : [];
    const can = driving.length ? driving : here.length ? here : everyone;
    if (driving.some((p) => p.seat === room.host)) return;
    room.host = (can.find((p) => p.id === room.owner) ?? can[0]).seat;
  }
  function enter(p, room, seat = 0) {
    if (room.players.size >= SEATS) {                        // a friend at the door goes before one who has been away for a while
      const gone = [...room.players.values()].filter((o) => o.gone).sort((a, b) => a.away - b.away)[0];
      if (!gone) return tell(p.ws, { t: 'error', text: 'This room is full.' });
      leave(gone);
    }
    // A newcomer does not take a seat that the computer is driving in a running race: they wait for the next one.
    leave(p);
    p.seat = seat;
    if (room.players.has(seat)) for (p.seat = 0; room.players.has(p.seat);) p.seat++;
    p.room = room; p.key = randomBytes(16).toString('base64url');
    if (!room.players.size) { room.host = p.seat; room.owner = p.id; }
    room.players.set(p.seat, p);
    const joins = room.state === 'race' && free(room);      // free drive: a friend can drop in at any time
    if (joins) { room.racing.add(p.seat); room.raced.add(p.id); }
    lead(room);
    news(room);
    if (joins) tell(p.ws, { t: 'go' });
  }
  function leave(p) {
    const room = p.room;
    if (!room) return;
    clearTimeout(p.timer);
    p.room = null; p.voice = 0;
    room.players.delete(p.seat);
    room.racing.delete(p.seat);
    if (!room.players.size) { clearTimeout(room.timer); rooms.delete(room.code); return; }
    lead(room);
    if (room.owner === p.id) room.owner = room.players.get(room.host).id;
    news(room);
    settle(room);
  }
  /** The connection is gone, but nobody said goodbye. */
  function lose(p) {
    if (!p.room) return;
    p.away = Date.now(); p.voice = 0;
    news(p.room);
    p.timer = setTimeout(() => {
      p.gone = true;
      p.timer = setTimeout(() => leave(p), hold).unref();
      unseat(p);
    }, grace).unref();
  }
  /** Takes a player out of the running race, but not out of the room. */
  function unseat(p) {
    p.room.racing.delete(p.seat);
    lead(p.room);
    news(p.room);
    settle(p.room);
  }
  /** Opens the lobby again when every player who races is through. */
  function settle(room) {
    if (room.state === 'race' && [...room.racing].every((seat) => room.done.has(seat))) lobby(room);
  }
  function lobby(room) {
    clearTimeout(room.timer);
    room.state = 'lobby';
    room.racing.clear();
    lead(room);
    news(room);
  }
  const inside = (v, a, b) => typeof v === 'number' && v >= a && v <= b;
  /** May this player speak for this car? */
  const drives = (p, seat) => p.room.racing.has(p.seat) && (seat === p.seat || (p.room.host === p.seat && inside(seat, 0, SEATS - 1) && Number.isInteger(seat) && !p.room.racing.has(seat)));
  /** Free drive: no race, places are plain x and z on the map. */
  const free = (room) => room.mode === 'roam';
  const endless = (room) => ENDLESS.includes(room.mode);
  const goal = (room) => endless(room) ? 1e5 : FINISH[room.map] ?? MAPS[room.map] * room.laps;
  const possible = (room, s) => s <= Math.max(0, Date.now() - room.goAt + 500) / 1000 * TOP_SPEED;

  const chatOne = limiter(6, 6000), linkOne = limiter(120, 10_000), voiceOne = limiter(10, 10_000), hitOne = limiter(60, 10_000);
  const text = (v, most) => typeof v === 'string' && v.length <= most;
  const talk = {
    /** A line of text for everybody in the room. Nothing is kept. */
    chat(p, m) {
      const line = cleanChat(m.text);
      if (!p.room || !line) return;
      if (!chatOne(p.id)) return tell(p.ws, { t: 'slow' });
      all(p.room, { t: 'chat', seat: p.seat, text: line });
    },
    /** Joins or leaves the voice chat. Every visit gets a new number, so that old connections are not mistaken for new ones. */
    voice(p, m) {
      if (!p.room || !voiceOne(p.id) || !!p.voice === !!m.on) return;
      p.voice = m.on ? ++count : 0;
      all(p.room, { t: 'voice', seat: p.seat, voice: p.voice });
    },
    /** Passes on what two browsers need to find each other. The voices themselves never come by here. */
    link(p, m) {
      const to = p.room?.players.get(m.to);
      if (!p.voice || !to?.voice || to === p || to.voice !== m.voice || !linkOne(p.id)) return;
      const way = (m.type === 'offer' || m.type === 'answer') && text(m.sdp, 7000) ? { type: m.type, sdp: m.sdp } : m.ice && text(m.ice.candidate, 600) && text(m.ice.sdpMid ?? '', 32) ? { ice: { candidate: m.ice.candidate, sdpMid: m.ice.sdpMid ?? null, sdpMLineIndex: Number.isInteger(m.ice.sdpMLineIndex) ? m.ice.sdpMLineIndex : null } } : null;
      if (way) tell(to.ws, { t: 'link', seat: p.seat, voice: p.voice, ...way });
    },
    create(p, m) { if (!openIp(p.ip)) return tell(p.ws, { t: 'error', text: 'Too many rooms. Wait a few minutes.' }); leave(p); if (CARS.includes(m.car)) p.car = m.car; p.look = cleanLook(m.look); enter(p, open()); },
    join(p, m) {
      if (!joinIp(p.ip)) return tell(p.ws, { t: 'error', text: 'Too many tries. Wait a few minutes.' });
      const room = rooms.get(String(m.code ?? '').trim().toUpperCase());
      if (!room) return tell(p.ws, { t: 'error', text: 'There is no room with this code.' });
      if (room === p.room) return;
      if (CARS.includes(m.car)) p.car = m.car;
      p.look = cleanLook(m.look);
      enter(p, room);
    },
    leave(p) { leave(p); tell(p.ws, { t: 'left' }); },
    /** Back after a lost connection, or after the page was loaded again. If the server has started anew in the meantime, the room is opened again under the same code. */
    back(p, m) {
      const code = String(m.code ?? ''), no = (text) => tell(p.ws, { t: 'left', text });
      if (p.room) return;
      if (!CODE.test(code) || typeof m.key !== 'string' || !backIp(p.ip)) return no('This room is no longer open.');
      let room = rooms.get(code);
      const old = room && [...room.players.values()].find((o) => same(o.key, m.key));
      if (CARS.includes(m.car)) p.car = m.car;
      p.look = cleanLook(m.look);
      if (!old) {
        const again = !room;
        if (again) { if (!openIp(p.ip)) return no('This room is no longer open.'); room = open(code); room.again = true; }
        enter(p, room, inside(m.seat, 0, SEATS - 1) && Number.isInteger(m.seat) ? m.seat : 0);
        if (p.room !== room) return no('This room is full.');
        if (room.again && m.host === true && room.state === 'lobby') { room.owner = p.id; lead(room); news(room); }
        if (again) talk.set(p, m);
        return;
      }
      clearTimeout(old.timer);
      old.room = null;
      old.ws.close(TAKEN, 'open somewhere else'); setTimeout(() => old.ws.terminate(), 3000).unref();      // mostly it is dead already, but the tab may have been copied
      Object.assign(p, { id: old.id, key: old.key, seat: old.seat, room });
      room.players.set(p.seat, p);
      const runs = room.state === 'race', on = runs && m.round === room.round && room.raced.has(p.id) && !room.done.has(p.seat), joins = runs && !on && free(room);
      if (on || joins) { room.racing.add(p.seat); room.raced.add(p.id); } else room.racing.delete(p.seat);
      lead(room);
      news(room);
      if (joins) tell(p.ws, { t: 'go' });
      settle(room);
    },
    /** Out of this race, but still in the room. */
    rest(p) {
      if (p.room?.state !== 'race' || !p.room.racing.has(p.seat)) return;
      p.room.raced.delete(p.id);
      unseat(p);
    },
    /** The host picks the map, the laps, the handling, the weather and the time of day. */
    set(p, m) {
      const room = p.room;
      if (!room || room.host !== p.seat || room.state !== 'lobby' || !Object.hasOwn(MAPS, m.map) || !LAPS.includes(m.laps)) return;
      room.map = m.map; room.laps = m.laps;
      if (HANDLING.includes(m.physics)) room.physics = m.physics;
      if (WEATHERS.includes(m.weather)) room.weather = m.weather;
      if (TIMES.includes(m.time)) room.time = m.time;
      if (ROOM_MODES.includes(m.mode)) room.mode = m.mode;
      news(room);
    },
    /** Everyone picks their own car and its colours, but not in the middle of a race. */
    car(p, m) {
      if (!CARS.includes(m.car) || p.room?.racing.has(p.seat)) return;
      p.car = m.car; p.look = cleanLook(m.look);
      if (p.room) news(p.room);
    },
    start(p) {
      const room = p.room;
      if (room?.state === 'race' && free(room) && !room.racing.has(p.seat)) {      // free drive goes on, and everybody can join it again
        room.racing.add(p.seat); room.raced.add(p.id);
        news(room);
        return tell(p.ws, { t: 'go' });
      }
      if (!room || room.host !== p.seat || room.state !== 'lobby') return;
      room.state = 'race';
      room.round++;
      room.racing = new Set([...room.players.values()].filter((o) => !o.away).map((o) => o.seat));
      room.raced = new Set([...room.players.values()].filter((o) => !o.away).map((o) => o.id));
      room.done.clear(); room.last.clear();
      room.goAt = Date.now() + COUNTDOWN;
      clearTimeout(room.timer);
      room.timer = setTimeout(() => lobby(room), free(room) ? 3 * 3600_000 : 120_000 + (endless(room) ? 780_000 : goal(room) / 15 * 1000));
      news(room);
      all(room, { t: 'go' });
    },
    /** The host ends a free drive for everybody. */
    end(p) { const room = p.room; if (room?.state === 'race' && free(room) && room.host === p.seat) lobby(room); },
    /** Where cars are: [seat, d, s, psi, u, w, steer] each, and how high above the ground if it says so, and then what it is doing: 1 nitro, 2 horn, 4 lights, 8 dance, 16 doors open. */
    cars(p, m) {
      if (p.room?.state !== 'race' || !Array.isArray(m.c) || m.c.length > SEATS) return;
      // Shortcuts lead away from the road, on an open map a car can leave it, in free drive it can be anywhere.
      const wide = free(p.room) ? 1200 : OPEN.includes(p.room.map) ? 60 : 80, along = free(p.room) ? [-1200, 1200] : [-200, goal(p.room) + 3000];
      const good = m.c.filter((c) => Array.isArray(c) && (c.length === 7 || (c.length === 8 || c.length === 9 && Number.isInteger(c[8]) && inside(c[8], 0, 31)) && inside(c[7], 0, 20)) && drives(p, c[0]) && inside(c[1], -wide, wide) && inside(c[2], ...along)
        && inside(c[3], -100, 100) && inside(c[4], -60, 120) && inside(c[5], -60, 60) && inside(c[6], -1, 1) && (free(p.room) || possible(p.room, c[2])));
      for (const c of good) p.room.last.set(c[0], c[2]);
      if (good.length) all(p.room, { t: 'cars', c: good }, p);
    },
    /** A dent in a car: [x, y, z, nx, ny, nz, how hard], on the model of the car. Everybody sees it. */
    hit(p, m) {
      if (p.room?.state !== 'race' || !drives(p, m.seat) || !Array.isArray(m.h) || m.h.length !== 7 || !m.h.every((v, i) => inside(v, i < 6 ? i < 3 ? -4 : -1.01 : 0, i < 6 ? i < 3 ? 4 : 1.01 : 60)) || !hitOne(p.id)) return;
      all(p.room, { t: 'hit', seat: m.seat, h: m.h }, p);
    },
    /** In free drive a car can be repaired on the way. */
    mend(p, m) { if (p.room?.state === 'race' && free(p.room) && m.seat === p.seat && p.room.racing.has(p.seat) && hitOne(p.id)) all(p.room, { t: 'mend', seat: p.seat }, p); },
    /** Drift: how many points somebody has so far. */
    score(p, m) {
      const room = p.room;
      if (room?.state === 'race' && room.mode === 'drift' && m.seat === p.seat && room.racing.has(p.seat) && inside(m.score, 0, 1e7)) all(room, { t: 'score', seat: p.seat, score: Math.round(m.score) }, p);
    },
    done(p, m) {
      const room = p.room;
      const judge = room?.mode === 'knockout' && room.host === p.seat && Number.isInteger(m.seat) && inside(m.seat, 0, SEATS - 1);       // the host says who is out
      if (room?.state !== 'race' || free(room) || !(judge || drives(p, m.seat) && room.mode !== 'knockout') || room.done.has(m.seat)) return;
      const clock = (Date.now() - room.goAt) / 1000, score = inside(m.score, 0, 1e7) ? Math.round(m.score) : 0;
      if (!inside(m.time, endless(room) ? 0 : goal(room) / TOP_SPEED, clock + 1.5) || m.time < clock - 5 || !endless(room) && !((room.last.get(m.seat) ?? 0) > goal(room) - 100)) return;
      if (room.mode === 'rush' && !possible(room, score)) return;
      room.done.set(m.seat, m.time);
      all(room, { t: 'done', seat: m.seat, time: m.time, score }, p);
      if (!endless(room) && room.racing.has(m.seat) && [...room.done.keys()].filter((s) => room.racing.has(s)).length === 1) {
        clearTimeout(room.timer);
        room.timer = setTimeout(() => lobby(room), 60_000);       // the rest get another minute
      }
      settle(room);
    },
  };
  let count = 0;
  function welcome(ws, user, ip) {
    const p = { ws, ip, id: ++count, voice: 0, name: user.name, car: 'rally', look: null, seat: 0, room: null, key: '', away: 0, gone: false, timer: null };
    let budget = 400, at = Date.now();
    ws.alive = true;
    ws.on('pong', () => { ws.alive = true; });
    ws.on('error', () => {});
    ws.on('close', () => lose(p));
    ws.on('message', (data, binary) => {
      const now = Date.now();
      // 60 messages a second. After a hiccup of the network many come at once, and that is fine. What is too much is not read, and a flood ends the connection.
      budget = Math.min(400, budget + (now - at) * 0.06); at = now;
      if (binary || --budget < -400) return ws.close(1008, 'too much');
      if (budget < 0) return;
      let m;
      try { m = JSON.parse(data); } catch { return; }
      if (data.length > 2048 && m?.t !== 'link') return ws.close(1009, 'too long');
      if (m && typeof m.t === 'string' && Object.hasOwn(talk, m.t)) talk[m.t](p, m);
    });
    tell(ws, { t: 'hello', name: user.name });
  }
  const pulse = setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) ws.terminate(); else { ws.alive = false; ws.ping(); } } }, 20_000);
  server.on('close', () => clearInterval(pulse));
  server.rooms = rooms;
  server.stop = () => { for (const ws of wss.clients) ws.terminate(); server.close(); };
  return server;
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const { PORT = 3000, NODE_ENV, SESSION_SECRET, RESEND_API_KEY, MAIL_FROM, LOGIN, TRUST_PROXY } = process.env;
  const live = NODE_ENV === 'production';
  const stop = (why) => { console.error(why); process.exit(1); };
  if (!RESEND_API_KEY !== !MAIL_FROM) stop('Email login needs both RESEND_API_KEY and MAIL_FROM.');
  if (live && LOGIN === 'email' && !RESEND_API_KEY) stop('Email login in production needs RESEND_API_KEY and MAIL_FROM.');
  if (live && RESEND_API_KEY && !SESSION_SECRET) stop('Email login in production needs SESSION_SECRET.');
  if (SESSION_SECRET && SESSION_SECRET.length < 32) stop('SESSION_SECRET needs 32 letters or more.');
  const mail = RESEND_API_KEY
    ? (to, code) => resend({ key: RESEND_API_KEY, from: MAIL_FROM }, to, code)
    : LOGIN === 'email' && (async (to, code) => console.log(`\n  No email is set up, so here is the code for ${to}: ${code}\n`));
  createServer({ secret: SESSION_SECRET || randomBytes(32).toString('hex'), sendCode: mail || null, secure: live, trustProxy: TRUST_PROXY === '1' })
    .listen(PORT, () => console.log(`Turbo Yeti is on http://localhost:${PORT} (sign in by ${mail ? 'email' : 'name'})`));
}
