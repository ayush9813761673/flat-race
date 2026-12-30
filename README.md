# Flat race

An arcade racer in three.js: seven cars, six maps, on a computer or a phone. Race alone, or with up to three friends.

**Alone:** open `index.html` in a browser.

**With friends** (needs Node 20 or newer):

```sh
npm install
npm start        # http://localhost:3000
```

Open a room and send the link: friends pick a name and they're in. To try it alone, open the link in a private window.

## The game

- **Maps:** Winter lake, Red canyon, Palm coast, Neon city, Autumn pass and Grand Prix, each a circuit of 3.0 to 3.6 km.
- **Cars:** a rally car, a sports car, a muscle car, a supercar, a hypercar, an electric hypercar and a formula racer. Each
  has its own top speed, pull, brakes and grip on tarmac and snow. The computer drives cars of the same league as yours.
- **Races:** 1, 2, 3 or 5 laps; a cup over all six maps; a time trial that remembers your best lap.
- **Cameras:** behind, far behind, on the bonnet, in the driver's seat (C).
- **Phones:** slide the left thumb to steer, pedals on the right. The picture is lighter there; `?phone` tries it on a computer.

| Key | |
|---|---|
| Arrows or WASD | gas, brake, steer |
| Space | handbrake |
| C / R / Esc | camera / start again / menu |
| M / H | sound / hide the switches |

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
rest by click; 0 switches all of them). On a slow computer the game first draws fewer points and then switches off the
dearest steps.

The skies are photographs from [Poly Haven](https://polyhaven.com) (CC0), loaded from their server: Belfast Sunset,
Kloofendal 43d Clear, Kloofendal 48d Partly Cloudy, Qwantani Night, Autumn Field and Qwantani Dusk 2 (all Pure Sky).
Without them, painted skies stand in.

## Code

- `index.html`: the whole game. A map is one entry in `MAPS`, a car one in `CARS`, an effect one line in `WORDS`.
  `?map=city&car=hyper&laps=1` picks for you, `?auto` drives by itself.
- `server.js`: login, rooms and passing cars on. It knows the
  maps and cars too, and `npm test` checks that both files agree.
