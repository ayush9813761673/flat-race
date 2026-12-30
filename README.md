# Flat race

A 3 km snow rally in three.js. Race alone against three rivals, or with up to three friends.

**Alone:** open `index.html` in a browser.

**With friends** (needs Node 20 or newer):

```sh
npm install
npm start        # http://localhost:3000
```

Without email settings, the login code is printed in the terminal, so you can try everything on one computer.

## Putting it online

Run `npm start` on any Node host that allows WebSockets, one copy only (rooms live in memory), with:

| Setting | What it is |
|---|---|
| `NODE_ENV` | `production` |
| `SESSION_SECRET` | a random text of 32 letters or more; signs the login cookie |
| `RESEND_API_KEY` | key from resend.com, sends the login codes |
| `MAIL_FROM` | sender on a domain you verified there, such as `Flat race <play@example.com>` |
| `TRUST_PROXY` | `1` when the host puts a proxy in front, as Render does |

Email addresses are not stored. Every player's own computer drives their car, and the server only refuses impossible
positions and times, so this is made for friends, not for prizes.

## Code

- `index.html`: the whole game. Each effect is one line in `WORDS`; `?auto` drives by itself.
- `server.js`: login, rooms and passing cars on. `npm test` checks it.
