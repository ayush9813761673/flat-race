# Flat race

A 3 km snow rally in three.js. Race alone against three rivals, or with up to three friends.

**Alone:** open `index.html` in a browser.

**With friends** (needs Node 20 or newer):

```sh
npm install
npm start        # http://localhost:3000
```

Open a room and send the link: friends pick a name and they're in. To try it alone, open the link in a private window.

## Putting it online

Run `npm start` on any Node host that allows WebSockets, one copy only (rooms live in memory), with:

| Setting | What it is |
|---|---|
| `NODE_ENV` | `production` |
| `TRUST_PROXY` | `1` when the host puts a proxy in front, as Render does |
| `SESSION_SECRET` | optional: a random text of 32 letters or more. Without it, players pick their name again after a restart |

To have players sign in with a code sent by email instead, also set:

| Setting | What it is |
|---|---|
| `RESEND_API_KEY` | key from resend.com, sends the login codes |
| `MAIL_FROM` | sender on a domain you verified there, such as `Flat race <play@example.com>` |
| `SESSION_SECRET` | needed in this case |

`LOGIN=email npm start` tries the email login on your own computer; the code is printed in the terminal.

Email addresses are not stored. Every player's own computer drives their car, and the server only refuses impossible
positions and times, so this is made for friends, not for prizes.

## The picture

Twelve steps make the picture, plus fresh tire marks from every car. Each has a switch in the panel (keys 1 to 9, the
rest by click; 0 switches all of them). On a slow computer the game first draws fewer points and then switches off
Volumetric light and Ambient occlusion.

The evening sky is the photograph [Belfast Sunset (Pure Sky)](https://polyhaven.com/a/belfast_sunset_puresky) from
Poly Haven (CC0), loaded from their server. Without it, a painted sky stands in.

## Code

- `index.html`: the whole game. Each effect is one line in `WORDS`; `?auto` drives by itself.
- `server.js`: login, rooms and passing cars on. `npm test` checks it.
