import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { WebSocket } from 'ws';
import { existsSync, readFileSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { createServer } from '../server.js';
import { MAPS, CARS } from '../shared/catalog.js';
import { MAPS as PLACES } from '../src/maps/data.js';
import { CARS as SPECS } from '../src/cars/specs.js';

async function setup(t, { email = true, ...more } = {}) {
  const mails = [];
  const server = createServer({ secret: 'test-secret', sendCode: email ? async (to, code) => { if (to.startsWith('broken')) throw new Error('no mail'); mails.push([to, code]); } : null, ...more });
  await new Promise((r) => server.listen(0, r));
  t.after(() => server.stop());
  const host = `localhost:${server.address().port}`;
  const post = (path, body, headers) => fetch(`http://${host}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  const login = async (n) => {
    const email = `${n}@example.com`;
    await post('/api/login', { email });
    const res = await post('/api/verify', { email, code: mails.at(-1)[1], name: n });
    assert.equal(res.status, 200);
    return res.headers.get('set-cookie').split(';')[0];
  };
  const connect = (cookie, origin = `http://${host}`) => new Promise((ok, no) => {
    const ws = new WebSocket(`ws://${host}/ws`, { headers: { cookie }, origin }), got = [], wait = [];
    ws.on('message', (d) => { got.push(JSON.parse(d)); wait.splice(0).forEach((f) => f()); });
    ws.on('error', no);
    ws.on('open', () => ok({
      ws, got, say: (m) => ws.send(JSON.stringify(m)),
      async next(pick) { for (;;) { const i = got.findIndex(pick); if (i >= 0) return got.splice(0, i + 1).at(-1); await new Promise((r, f) => { const x = setTimeout(() => f(new Error('nothing came')), 2000); wait.push(() => { clearTimeout(x); r(); }); }); } },
    }));
  });
  return { server, host, mails, post, login, connect };
}
const quiet = () => new Promise((r) => setTimeout(r, 80));

test('a code from the email signs a player in, once', async (t) => {
  const { host, mails, post } = await setup(t), email = 'Ana@Example.com ';
  assert.equal((await post('/api/login', { email })).status, 200);
  const [to, code] = mails[0];
  assert.equal(to, 'ana@example.com');
  assert.match(code, /^\d{6}$/);
  const res = await post('/api/verify', { email, code, name: ' Ana ' }), cookie = res.headers.get('set-cookie');
  assert.match(cookie, /HttpOnly; SameSite=Lax/);
  assert.ok(!Buffer.from(cookie.slice(5).split('.')[0], 'base64url').toString().includes('example'));
  const me = (c) => fetch(`http://${host}/api/me`, { headers: { cookie: c } }).then((r) => r.json());
  assert.deepEqual(await me(cookie.split(';')[0]), { name: 'Ana', login: 'email' });
  assert.deepEqual(await me(cookie.split(';')[0] + 'x'), { name: null, login: 'email' });
  assert.equal((await post('/api/name', { name: 'Ana' })).status, 404);      // no way around the email
  assert.equal((await post('/api/verify', { email, code, name: 'Ana' })).status, 400);
});

test('a code dies after five wrong tries', async (t) => {
  const { mails, post } = await setup(t), email = 'a@example.com';
  await post('/api/login', { email });
  const code = mails[0][1], wrong = code === '000000' ? '000001' : '000000';
  for (let i = 0; i < 5; i++) assert.equal((await post('/api/verify', { email, code: wrong, name: 'Ana' })).status, 400);
  assert.equal((await post('/api/verify', { email, code, name: 'Ana' })).status, 400);
});

test('bad addresses, too many codes and failed emails are refused', async (t) => {
  const { post, mails } = await setup(t);
  for (const email of ['', 'nope', 'a@b', 'a@example.com, b@example.com', null]) assert.equal((await post('/api/login', { email })).status, 400);
  for (let i = 0; i < 5; i++) assert.equal((await post('/api/login', { email: 'a@example.com' })).status, 200);
  assert.equal((await post('/api/login', { email: 'a@example.com' })).status, 429);
  assert.equal(mails.length, 5);
  assert.equal((await post('/api/login', { email: 'broken@example.com' })).status, 502);
  assert.equal((await post('/api/login', {}, { 'content-type': 'text/plain' })).status, 415);
});

test('without email, a name is enough', async (t) => {
  const { host, post, connect } = await setup(t, { email: false });
  assert.deepEqual(await (await fetch(`http://${host}/api/me`)).json(), { name: null, login: 'name' });
  for (const name of ['', ' A ', null, '\u200b\u200b\u200b']) assert.equal((await post('/api/name', { name })).status, 400);
  assert.equal((await post('/api/login', { email: 'a@example.com' })).status, 404);
  const res = await post('/api/name', { name: '  Bo   <b>R</b> and more ' });
  assert.deepEqual(await res.json(), { name: 'Bo <b>R</b> and ' .slice(0, 16) });
  const p = await connect(res.headers.get('set-cookie').split(';')[0]);
  p.say({ t: 'create' });
  assert.equal((await p.next((m) => m.t === 'room')).seat, 0);
});

test('only signed in players on our own page get a connection', async (t) => {
  const { login, connect } = await setup(t), cookie = await login('ana');
  await assert.rejects(connect(''));
  await assert.rejects(connect(cookie, 'https://evil.example'));
  assert.equal((await (await connect(cookie)).next((m) => m.t === 'hello')).name, 'ana');
});

test('friends share a room, race and see each other', async (t) => {
  const { login, connect, server } = await setup(t, { grace: 60, hold: 200 });
  const a = await connect(await login('ana')), b = await connect(await login('bo'));
  a.say({ t: 'create' });
  const { code } = await a.next((m) => m.t === 'room');
  b.say({ t: 'join', code: 'XXXXX0' });
  await b.next((m) => m.t === 'error');
  b.say({ t: 'join', code: code.toLowerCase() });
  const room = await b.next((m) => m.t === 'room');
  assert.deepEqual([room.seat, room.host, room.players.map((p) => p.name)], [1, 0, ['ana', 'bo']]);
  b.say({ t: 'start' });
  await quiet();
  assert.equal(server.rooms.get(code).state, 'lobby');             // only the host starts
  a.say({ t: 'start' });
  await b.next((m) => m.t === 'go');
  const at = (seat, s = -20) => [seat, 1, s, 0, 10, 0, 0];
  a.say({ t: 'cars', c: [at(0), at(1), at(2)] });                  // own car, someone else's, an empty seat
  assert.deepEqual((await b.next((m) => m.t === 'cars')).c.map((c) => c[0]), [0, 2]);
  b.say({ t: 'cars', c: [at(1, 2990), at(2), [1, 'x', 0, 0, 0, 0, 0]] });   // too far too soon, not the host, nonsense
  b.say({ t: 'done', seat: 1, time: 1 });
  await quiet();
  assert.ok(!a.got.some((m) => m.t === 'cars' || m.t === 'done'));
  a.ws.close();                                                     // the host is gone: the other one takes over
  assert.deepEqual((await b.next((m) => m.t === 'room' && m.players[0].away)).players.map((p) => p.away), [true, false]);
  assert.equal((await b.next((m) => m.t === 'room' && m.host === 1)).state, 'race');
  b.say({ t: 'cars', c: [at(0)] });
  b.say({ t: 'leave' });
  await b.next((m) => m.t === 'left');
  await new Promise((r) => setTimeout(r, 300));                     // Ana's seat was kept for a moment
  assert.equal(server.rooms.size, 0);
});

test('every map and car in the catalog exists in the game, and no other', () => {
  assert.deepEqual(Object.fromEntries(PLACES.map((m) => [m.id, m.length])), MAPS);
  assert.deepEqual(SPECS.map((c) => c.id), CARS);
});

test('every sound that a place asks for is there', () => {
  const text = readFileSync(new URL('../src/audio/places.js', import.meta.url), 'utf8'), places = text.slice(text.indexOf('const PLACES'), text.indexOf('/** What is heard'));
  const names = new Set([...places.matchAll(/(\w+): (?:[\d.]+|\[)/g)].map((m) => m[1]).concat('crowd', 'roar', 'rain', 'thunder', 'shout1', 'shout2', 'shout3', 'shout4'));
  assert.ok(names.size > 18);
  for (const name of names) assert.ok(existsSync(new URL(`../assets/sound/${name}.mp3`, import.meta.url)), name);
});

test('the server hands out the game and nothing else', async (t) => {
  const { host } = await setup(t), get = (path, headers) => fetch(`http://${host}${path}`, { headers });
  for (const [, path] of (await (await get('/')).text()).matchAll(/modulepreload" href="([^"]+)"/g)) assert.equal((await get('/' + path)).status, 200, path);
  for (const [path, type] of [['/', 'text/html'], ['/styles.css', 'text/css'], ['/src/main.js', 'text/javascript'], ['/shared/catalog.js', 'text/javascript'], ['/assets/sound/roar.mp3', 'audio/mpeg'], ['/assets/logo.svg', 'image/svg+xml']]) {
    const res = await get(path);
    assert.equal(res.status, 200, path);
    assert.ok(res.headers.get('content-type').startsWith(type), path);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal((await get(path, { 'if-none-match': 'W/' + res.headers.get('etag') })).status, 304);
  }
  // fetch() tidies up "..", so these go out as they are.
  const raw = (path) => new Promise((ok, no) => http.get({ host: 'localhost', port: host.split(':')[1], path }, (res) => { res.resume(); ok(res.statusCode); }).on('error', no));
  for (const path of ['/server.js', '/package.json', '/.git/config', '/src', '/src/', '/src/../server.js', '/src/%2e%2e/server.js', '/src/..%2fserver.js', '/shared/../package.json', '//server.js', '/src/nothing.js', '/src/main.js/', '/src/main.js%00'])
    assert.equal(await raw(path), 404, path);
});

test('the game runs from any folder, as on itch.io: no path starts at the top of the site', async () => {
  const files = (await readdir(new URL('../src', import.meta.url), { recursive: true })).filter((f) => f.endsWith('.js')).map((f) => `src/${f}`);
  for (const file of ['index.html', 'styles.css', ...files]) assert.doesNotMatch(await readFile(new URL(`../${file}`, import.meta.url), 'utf8'), /["'`(]\/(assets|src|shared|styles)\b/, file);
});
test('the page fetches every module ahead of time', async () => {
  const page = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const files = (await Promise.all(['src', 'shared'].map(async (d) => (await readdir(new URL('../' + d, import.meta.url), { recursive: true })).filter((f) => f.endsWith('.js')).map((f) => `/${d}/${f}`)))).flat();
  assert.deepEqual([...page.matchAll(/modulepreload" href="([^"]+)"/g)].map((m) => '/' + m[1]).sort(), files.sort());
});

test('the host picks the map and laps, everyone their own car', async (t) => {
  const { login, connect, server } = await setup(t);
  const a = await connect(await login('ana')), b = await connect(await login('bo'));
  a.say({ t: 'create' });
  const { code } = await a.next((m) => m.t === 'room');
  b.say({ t: 'join', code });
  await b.next((m) => m.t === 'room');
  b.say({ t: 'set', map: 'gp', laps: 3 });                          // not the host
  a.say({ t: 'set', map: 'moon', laps: 3 });
  a.say({ t: 'set', map: 'constructor', laps: 3 });
  a.say({ t: 'set', map: 'city', laps: 400 });
  b.say({ t: 'car', car: 'tank' });
  await quiet();
  const room = server.rooms.get(code);
  assert.deepEqual([room.map, room.laps], ['winter', 2]);
  b.say({ t: 'set', map: 'winter', laps: 2, physics: 'classic' });
  a.say({ t: 'set', map: 'winter', laps: 2, physics: 'magic' });
  await quiet();
  assert.equal(room.physics, 'new');
  a.say({ t: 'set', map: 'winter', laps: 2, physics: 'classic' });
  assert.equal((await b.next((m) => m.t === 'room' && m.physics === 'classic')).map, 'winter');
  a.say({ t: 'set', map: 'winter', laps: 2, weather: 'frogs', time: 'constructor' });
  b.say({ t: 'set', map: 'winter', laps: 2, weather: 'rain' });         // not the host
  await quiet();
  assert.deepEqual([room.weather, room.time], ['usual', 'usual']);
  a.say({ t: 'set', map: 'winter', laps: 2, weather: 'rain', time: 'night' });
  assert.equal((await b.next((m) => m.t === 'room' && m.weather === 'rain')).time, 'night');
  a.say({ t: 'set', map: 'gp', laps: 3 });
  const now = await b.next((m) => m.t === 'room' && m.map === 'gp');
  assert.deepEqual([now.laps, now.weather, now.time], [3, 'rain', 'night']);
  b.say({ t: 'car', car: 'hyper' });
  assert.deepEqual((await a.next((m) => m.t === 'room' && m.players[1]?.car === 'hyper')).players.map((p) => p.car), ['rally', 'hyper']);
  a.say({ t: 'start' });
  await b.next((m) => m.t === 'go');
  a.say({ t: 'set', map: 'city', laps: 1 });                        // too late
  b.say({ t: 'car', car: 'rally' });
  await quiet();
  assert.deepEqual([room.map, room.players.get(1).car], ['gp', 'hyper']);
  room.goAt = Date.now() - 200_000;
  b.say({ t: 'cars', c: [[1, 0, 3600, 0, 50, 0, 0]] });             // one lap of three is not the finish
  b.say({ t: 'done', seat: 1, time: 199 });
  await quiet();
  assert.equal(room.done.size, 0);
  b.say({ t: 'cars', c: [[1, 0, 10799, 0, 50, 0, 0]] });
  b.say({ t: 'done', seat: 1, time: 199 });
  assert.equal((await a.next((m) => m.t === 'done')).seat, 1);
});

test('finishing counts, ends the race and opens the lobby', async (t) => {
  const { login, connect, server } = await setup(t);
  const a = await connect(await login('ana')), b = await connect(await login('bo'));
  a.say({ t: 'create' });
  const { code } = await a.next((m) => m.t === 'room');
  b.say({ t: 'join', code });
  await b.next((m) => m.t === 'room');
  a.say({ t: 'start' });
  await b.next((m) => m.t === 'go');
  server.rooms.get(code).goAt = Date.now() - 100_000;               // some time later
  for (const [p, seat] of [[a, 0], [b, 1]]) { p.say({ t: 'cars', c: [[seat, 0, 5999, 0, 50, 0, 0]] }); p.say({ t: 'done', seat, time: 99 + seat }); }
  assert.equal((await b.next((m) => m.t === 'done')).time, 99);
  assert.deepEqual((await b.next((m) => m.t === 'room' && m.state === 'lobby')).racing, []);
});

/** Two friends in a room. */
async function two(t, more) {
  const all = await setup(t, more), cookie = await all.login('ana'), a = await all.connect(cookie), b = await all.connect(await all.login('bo'));
  a.say({ t: 'create' });
  const mine = await a.next((m) => m.t === 'room');
  b.say({ t: 'join', code: mine.code });
  const his = await b.next((m) => m.t === 'room');
  await a.next((m) => m.t === 'room');
  return { ...all, cookie, a, b, mine, his, room: all.server.rooms.get(mine.code) };
}

test('a room stays open from race to race, and who stops early is still in it', async (t) => {
  const { a, b, room } = await two(t);
  for (let n = 1; n <= 3; n++) {
    a.say({ t: 'set', map: n % 2 ? 'coast' : 'winter', laps: 1 });
    a.say({ t: 'start' });
    assert.equal((await b.next((m) => m.t === 'room' && m.state === 'race')).round, n);
    await b.next((m) => m.t === 'go');
    a.say({ t: 'rest' });                                           // the host has had enough of this race: Bo drives on, and leads
    const now = await b.next((m) => m.t === 'room' && m.racing.length === 1);
    assert.deepEqual([now.state, now.host, now.racing, now.players.length], ['race', 1, [1], 2]);
    b.say({ t: 'rest' });
    const then = await b.next((m) => m.t === 'room' && m.state === 'lobby');
    assert.deepEqual([then.host, then.players.length], [0, 2]);    // and then Ana is the host again
  }
  assert.equal(room.players.size, 2);
});

test('a lost connection keeps the seat, the race and the lead of the room', async (t) => {
  const { connect, cookie, a, b, mine, his, room, server } = await two(t, { grace: 300 });
  assert.ok(mine.key && his.key && mine.key !== his.key);
  assert.ok(!JSON.stringify(his.players).includes(mine.key) && !JSON.stringify(mine.players).includes('key'));       // nobody is told the key of somebody else
  a.say({ t: 'start' });
  await b.next((m) => m.t === 'go');
  a.ws.terminate();
  await b.next((m) => m.t === 'room' && m.players[0].away);
  const thief = await connect(cookie);
  thief.say({ t: 'back', code: mine.code, key: his.key.slice(1), seat: 0 });               // a wrong key is only a new friend
  assert.equal((await thief.next((m) => m.t === 'room')).seat, 2);
  thief.say({ t: 'leave' });
  const back = await connect(cookie);
  back.say({ t: 'back', code: mine.code, key: mine.key, round: 1 });
  const now = await back.next((m) => m.t === 'room');
  assert.deepEqual([now.seat, now.host, now.state, now.racing, now.players.length, now.players.find((p) => p.seat === 0).id], [0, 0, 'race', [0, 1], 2, mine.players[0].id]);
  back.say({ t: 'cars', c: [[0, 1, -20, 0, 10, 0, 0], [3, 1, -20, 0, 10, 0, 0]] });
  assert.deepEqual((await b.next((m) => m.t === 'cars')).c.map((c) => c[0]), [0, 3]);
  // Away for longer than a race waits: Bo leads, and Ana still finds her seat and her race.
  back.ws.terminate();
  await b.next((m) => m.t === 'room' && m.host === 1 && m.racing.length === 1);
  const later = await connect(cookie);
  later.say({ t: 'back', code: mine.code, key: mine.key, round: 1 });
  assert.deepEqual((await later.next((m) => m.t === 'room')).racing.sort(), [0, 1]);
  // The page was loaded again: she is not driving any more, but she is in the room.
  const loaded = await connect(cookie), shut = new Promise((r) => later.ws.on('close', r));
  loaded.say({ t: 'back', code: mine.code, key: mine.key });
  assert.deepEqual((await loaded.next((m) => m.t === 'room')).racing, [1]);
  assert.equal(await shut, 4001);                                   // the other tab is told why
  b.say({ t: 'rest' });
  assert.equal((await loaded.next((m) => m.t === 'room' && m.state === 'lobby')).host, 0);
  assert.equal(server.rooms.size, 1); assert.equal(room.players.size, 2);
});

test('a room nobody comes back to is closed, and a seat of somebody long gone goes to a friend at the door', async (t) => {
  const { login, connect, a, b, mine, server } = await two(t, { grace: 30, hold: 400 });
  const c = await connect(await login('cy')), d = await connect(await login('di')), e = await connect(await login('ed'));
  for (const p of [c, d]) { p.say({ t: 'join', code: mine.code }); await p.next((m) => m.t === 'room'); }
  e.say({ t: 'join', code: mine.code });
  assert.equal((await e.next((m) => m.t === 'error')).text, 'This room is full.');
  b.ws.terminate();
  await a.next((m) => m.t === 'room' && m.players.some((p) => p.away));
  await quiet();
  e.say({ t: 'join', code: mine.code });
  assert.deepEqual((await e.next((m) => m.t === 'room')).players.map((p) => p.name).sort(), ['ana', 'cy', 'di', 'ed']);
  for (const p of [a, c, d, e]) p.ws.terminate();
  await quiet();
  assert.equal(server.rooms.size, 1);
  await new Promise((r) => setTimeout(r, 500));
  assert.equal(server.rooms.size, 0);
});

test('after a restart of the server the same friends find the same room again', async (t) => {
  const { login, connect, server } = await setup(t), a = await connect(await login('ana')), b = await connect(await login('bo')), old = { t: 'back', code: 'KMPRT', map: 'coast', laps: 3, weather: 'rain', mode: 'race', round: 4 };
  b.say({ ...old, key: 'of bo', seat: 1, host: false });                                    // the guest is faster
  const first = await b.next((m) => m.t === 'room' && m.map === 'coast');
  assert.deepEqual([first.code, first.seat, first.laps, first.weather, first.state], ['KMPRT', 1, 3, 'rain', 'lobby']);
  a.say({ ...old, key: 'of ana', seat: 0, host: true });
  const now = await a.next((m) => m.t === 'room' && m.host === 0);
  assert.deepEqual([now.seat, now.players.length], [0, 2]);
  const c = await connect(await login('cy'));
  for (const code of ['nope', '', 'KMPR1', null]) { c.say({ ...old, code, key: 'x' }); assert.equal((await c.next((m) => m.t === 'left')).text, 'This room is no longer open.'); }
  c.say({ ...old, key: 5 }); await c.next((m) => m.t === 'left');
  assert.equal(server.rooms.size, 1);
});

test('many messages at once after a hiccup are fine, a flood is not', async (t) => {
  const { a, b } = await two(t), car = (s) => ({ t: 'cars', c: [[0, 0, s, 0, 1, 0, 0]] });
  a.say({ t: 'start' });
  await b.next((m) => m.t === 'go');
  for (let i = 0; i < 300; i++) a.say(car(-i / 10));                // 15 seconds of news that were stuck somewhere
  await b.next((m) => m.t === 'cars' && m.c[0][2] === -29.9);
  assert.equal(a.ws.readyState, 1);
  const closed = new Promise((r) => a.ws.on('close', r));
  for (let i = 0; i < 1500; i++) a.say(car(0));
  assert.equal(await closed, 1008);
});

test('a fifth player finds the room full', async (t) => {
  const { login, connect } = await setup(t), a = await connect(await login('p0'));
  a.say({ t: 'create' });
  const { code } = await a.next((m) => m.t === 'room');
  for (let i = 1; i < 5; i++) {
    const p = await connect(await login('p' + i));
    p.say({ t: 'join', code });
    assert.equal((await p.next((m) => m.t === 'room' || m.t === 'error')).t, i < 4 ? 'room' : 'error');
  }
});

test('a car may say how high it flies, and an old page that does not is still heard', async (t) => {
  const { login, connect, server } = await setup(t);
  const a = await connect(await login('ana')), b = await connect(await login('bo'));
  a.say({ t: 'create' });
  const { code } = await a.next((m) => m.t === 'room');
  b.say({ t: 'join', code });
  await b.next((m) => m.t === 'room');
  a.say({ t: 'start' });
  await b.next((m) => m.t === 'go');
  server.rooms.get(code).goAt = Date.now() - 10_000;
  a.say({ t: 'cars', c: [[0, 1, 50, 0, 20, 0, 0, 1.5]] });
  assert.deepEqual((await b.next((m) => m.t === 'cars')).c, [[0, 1, 50, 0, 20, 0, 0, 1.5]]);
  a.say({ t: 'cars', c: [[0, 1, 51, 0, 20, 0, 0, 99]] });            // nobody flies that high
  a.say({ t: 'cars', c: [[0, 1, 52, 0, 20, 0, 0]] });
  assert.equal((await b.next((m) => m.t === 'cars')).c[0][2], 52);
});

test('friends see the colours of a car, and nothing that is not a colour; and who uses nitro or the horn', async (t) => {
  const { login, connect, server } = await setup(t);
  const a = await connect(await login('ana')), b = await connect(await login('bo'));
  a.say({ t: 'create', car: 'zefiro', look: { paint: '#1fa7a0', pattern: 3, band: 'url(evil)', rims: 'gold', wing: 'track', more: 'x' } });
  const { code } = await a.next((m) => m.t === 'room');
  b.say({ t: 'join', code, look: 'red' });
  const { players } = await b.next((m) => m.t === 'room');
  assert.deepEqual(players[0].look, { paint: '#1fa7a0', pattern: 3, band: null, rims: 'gold', wing: 'track' });
  assert.equal(players[1].look, null);
  b.say({ t: 'car', car: 'merlin', look: { paint: '#123456', pattern: 99, rims: 'diamond', wing: 'sail' } });
  assert.deepEqual((await a.next((m) => m.t === 'room' && m.players[1]?.car === 'merlin')).players[1].look, { paint: '#123456', pattern: null, band: null, rims: null, wing: null });
  a.say({ t: 'start' });
  await b.next((m) => m.t === 'go');
  server.rooms.get(code).goAt = Date.now() - 10_000;
  a.say({ t: 'cars', c: [[0, 1, 50, 0, 20, 0, 0, 0, 32]] });
  a.say({ t: 'cars', c: [[0, 1, 51, 0, 20, 0, 0, 0, 27]] });
  assert.deepEqual((await b.next((m) => m.t === 'cars')).c, [[0, 1, 51, 0, 20, 0, 0, 0, 27]]);
});

/** Two friends in a race of this kind, `ago` seconds after the start. */
async function racing(t, mode, ago) {
  const { login, connect, server } = await setup(t);
  const a = await connect(await login('ana')), b = await connect(await login('bo'));
  a.say({ t: 'create' });
  const { code } = await a.next((m) => m.t === 'room');
  b.say({ t: 'join', code });
  await b.next((m) => m.t === 'room');
  b.say({ t: 'set', map: 'coast', laps: 1, mode });                 // not the host
  a.say({ t: 'set', map: 'coast', laps: 1, mode: 'career' });       // not for rooms
  a.say({ t: 'set', map: 'coast', laps: 1, mode });
  assert.equal((await b.next((m) => m.t === 'room' && m.map === 'coast' && m.mode !== 'race')).mode, mode);
  a.say({ t: 'start' });
  await b.next((m) => m.t === 'go');
  server.rooms.get(code).goAt = Date.now() - ago * 1000;
  return { a, b, room: server.rooms.get(code) };
}

test('knockout: only the host says who is out', async (t) => {
  const { a, b, room } = await racing(t, 'knockout', 60);
  b.say({ t: 'done', seat: 0, time: 60 });
  b.say({ t: 'done', seat: 1, time: 60 });
  a.say({ t: 'done', seat: 9, time: 60 });
  a.say({ t: 'done', seat: 3, time: 20 });                          // long ago
  await quiet();
  assert.equal(room.done.size, 0);
  a.say({ t: 'done', seat: 3, time: 60 });
  a.say({ t: 'done', seat: 1, time: 60 });
  assert.equal((await b.next((m) => m.t === 'done' && m.seat === 1)).time, 60);
  assert.equal(room.state, 'race');
  a.say({ t: 'done', seat: 0, time: 60 });
  assert.equal((await b.next((m) => m.t === 'room' && m.state === 'lobby')).mode, 'knockout');
});

test('drift: points are passed on, but only your own and only real numbers', async (t) => {
  const { a, b } = await racing(t, 'drift', 90);
  b.say({ t: 'score', seat: 0, score: 5 });
  b.say({ t: 'score', seat: 1, score: 'many' });
  b.say({ t: 'score', seat: 1, score: -4 });
  b.say({ t: 'score', seat: 1, score: 1234.6 });
  assert.deepEqual(await a.next((m) => m.t === 'score'), { t: 'score', seat: 1, score: 1235 });
  b.say({ t: 'cars', c: [[1, 0, MAPS.coast, 0, 30, 0, 0]] });
  b.say({ t: 'done', seat: 1, time: 90, score: 2000 });
  assert.equal((await a.next((m) => m.t === 'done')).score, 2000);
});

test('a dent in a car reaches friends, if it is real and the car is yours to speak for', async (t) => {
  const { a, b } = await racing(t, 'drift', 5), dent = [0.8, 0.5, -1.9, 0, 0.1, 1, 14.5];
  b.say({ t: 'hit', seat: 0, h: dent });                             // not their car
  b.say({ t: 'hit', seat: 1, h: dent.slice(1) });
  b.say({ t: 'hit', seat: 1, h: [...dent.slice(0, 6), 900] });
  b.say({ t: 'hit', seat: 1, h: [99, ...dent.slice(1)] });
  b.say({ t: 'hit', seat: 1, h: dent.map(String) });
  b.say({ t: 'mend', seat: 1 });                                     // only in free drive
  b.say({ t: 'hit', seat: 1, h: dent });
  assert.deepEqual(await a.next((m) => m.t === 'hit' || m.t === 'mend'), { t: 'hit', seat: 1, h: dent });
  for (let i = 0; i < 90; i++) b.say({ t: 'hit', seat: 1, h: dent });
  await quiet();
  assert.ok(a.got.filter((m) => m.t === 'hit').length < 61, 'nobody can flood the room');
});

test('checkpoint rush: nobody gets further than a car can drive', async (t) => {
  const { a, b, room } = await racing(t, 'rush', 50);
  b.say({ t: 'done', seat: 1, time: 50, score: 90_000 });
  await quiet();
  assert.equal(room.done.size, 0);
  b.say({ t: 'done', seat: 1, time: 50, score: 1800 });
  assert.equal((await a.next((m) => m.t === 'done')).score, 1800);
});

test('free drive: a car can be anywhere on the map, friends drop in, and only the host ends it', async (t) => {
  const { login, connect, server } = await setup(t);
  const a = await connect(await login('ana')), b = await connect(await login('bo'));
  a.say({ t: 'create', car: 'super' });
  const { code } = await a.next((m) => m.t === 'room');
  a.say({ t: 'set', map: 'ring', laps: 1, mode: 'roam' });
  a.say({ t: 'start' });
  await a.next((m) => m.t === 'go');
  b.say({ t: 'join', code, car: 'nonsense' });                      // the drive is on: Bo is let in at once
  await b.next((m) => m.t === 'go');
  const room = server.rooms.get(code);
  assert.deepEqual([...room.racing], [0, 1]);
  b.say({ t: 'rest' });                                             // a look at the lobby, and back into the drive
  await a.next((m) => m.t === 'room' && m.racing.length === 1);
  b.say({ t: 'start' });
  await b.next((m) => m.t === 'go');
  assert.deepEqual([room.state, [...room.racing]], ['race', [0, 1]]);
  a.say({ t: 'cars', c: [[0, 5000, 0, 0, 20, 0, 0]] });             // off the map
  a.say({ t: 'cars', c: [[1, 0, 0, 0, 20, 0, 0]] });                // not Ana's car
  a.say({ t: 'cars', c: [[0, -800, -900, 0, 20, 0, 0]] });
  assert.deepEqual((await b.next((m) => m.t === 'cars')).c[0].slice(0, 3), [0, -800, -900]);
  a.say({ t: 'done', seat: 0, time: 60 });                          // there is nothing to finish
  b.say({ t: 'end' });
  await quiet();
  assert.equal(room.state, 'race'); assert.equal(room.done.size, 0);
  a.say({ t: 'end' });
  await b.next((m) => m.t === 'room' && m.state === 'lobby');
});

test('a race on the festival roads lets cars off the road, but no further than that', async (t) => {
  const { login, connect, server } = await setup(t);
  const a = await connect(await login('ana')), b = await connect(await login('bo'));
  a.say({ t: 'create' });
  const { code } = await a.next((m) => m.t === 'room');
  b.say({ t: 'join', code });
  a.say({ t: 'set', map: 'hill', laps: 1, mode: 'race' });
  await b.next((m) => m.t === 'room' && m.map === 'hill');
  a.say({ t: 'start' });
  await b.next((m) => m.t === 'go');
  server.rooms.get(code).goAt = Date.now() - 10_000;
  a.say({ t: 'cars', c: [[0, 200, 50, 0, 20, 0, 0]] });
  a.say({ t: 'cars', c: [[0, 40, 51, 0, 20, 0, 0]] });
  assert.equal((await b.next((m) => m.t === 'cars')).c[0][1], 40);
});

/** Two friends in one room. */
async function pair(t) {
  const { login, connect } = await setup(t), a = await connect(await login('ana')), b = await connect(await login('bob'));
  a.say({ t: 'create' });
  const { code } = await a.next((m) => m.t === 'room');
  b.say({ t: 'join', code });
  await b.next((m) => m.t === 'room'); await a.next((m) => m.t === 'room' && m.players.length === 2);
  return { a, b, login, connect, code };
}

test('a line of chat reaches everybody in the room, clean and short', async (t) => {
  const { a, b, login, connect } = await pair(t), c = await connect(await login('cat'));
  c.say({ t: 'chat', text: 'nobody hears me' });
  a.say({ t: 'chat', text: '  hi\n\u202e <b>Bob</b>\u0007  ' });
  for (const p of [a, b]) assert.deepEqual(await p.next((m) => m.t === 'chat'), { t: 'chat', seat: 0, text: 'hi <b>Bob</b>' });
  b.say({ t: 'chat', text: 'x'.repeat(500) });
  assert.equal((await a.next((m) => m.t === 'chat')).text.length, 120);
  for (const text of ['', '   ', 7, null, { a: 1 }]) b.say({ t: 'chat', text });
  await quiet();
  assert.ok(![...a.got, ...c.got].some((m) => m.t === 'chat'));
});

test('who writes too fast is slowed down', async (t) => {
  const { a, b } = await pair(t);
  for (let i = 0; i < 20; i++) a.say({ t: 'chat', text: `line ${i}` });
  await a.next((m) => m.t === 'slow'); await quiet();
  assert.equal(b.got.filter((m) => m.t === 'chat').length, 6);
});

test('the server helps two voices find each other, and nobody else', async (t) => {
  const { a, b, login, connect, code } = await pair(t), c = await connect(await login('cat')), sdp = 'v=0\r\n'.repeat(900);
  c.say({ t: 'join', code }); await c.next((m) => m.t === 'room');
  a.say({ t: 'voice', on: true });
  const first = (await b.next((m) => m.t === 'voice')).voice;
  assert.ok(first > 0);
  b.say({ t: 'link', to: 0, voice: first, type: 'offer', sdp });           // Bob is not in the voice chat yet
  b.say({ t: 'voice', on: true });
  const second = (await a.next((m) => m.t === 'voice' && m.seat === 1)).voice;
  await quiet();
  assert.ok(!a.got.some((m) => m.t === 'link'));
  a.say({ t: 'link', to: 1, voice: second, type: 'offer', sdp, more: 'dropped' });
  assert.deepEqual(await b.next((m) => m.t === 'link'), { t: 'link', seat: 0, voice: first, type: 'offer', sdp });
  b.say({ t: 'link', to: 0, voice: first, ice: { candidate: 'candidate:1', sdpMid: '0', sdpMLineIndex: 0 } });
  assert.deepEqual((await a.next((m) => m.t === 'link')).ice, { candidate: 'candidate:1', sdpMid: '0', sdpMLineIndex: 0 });
  for (const bad of [{ to: 2, voice: second }, { to: 1, voice: 999 }, { to: 1, voice: second, sdp: 'x'.repeat(7500) }, { to: 1, voice: second, type: 'other' }, { to: 0, voice: first }]) a.say({ t: 'link', type: 'offer', sdp: 'x', ...bad });
  await quiet();
  assert.ok(![...a.got, ...b.got, ...c.got].some((m) => m.t === 'link'));
  // A new visit has a new number, and the lobby tells who is talking.
  a.say({ t: 'voice', on: false }); a.say({ t: 'voice', on: true });
  assert.ok((await b.next((m) => m.t === 'voice' && m.seat === 0 && m.voice)).voice > second);
  a.say({ t: 'leave' });
  assert.deepEqual((await b.next((m) => m.t === 'room')).players.map((p) => [p.name, !!p.voice]), [['bob', true], ['cat', false]]);
});

test('only messages that connect voices may be long', async (t) => {
  const { a } = await pair(t), closed = new Promise((r) => a.ws.on('close', r));
  a.say({ t: 'chat', text: 'x'.repeat(4000) });
  assert.equal(await closed, 1009);
});
