# Turbo Yeti

<img src="assets/logo.svg" width="160" alt="A yeti with a racing helmet">

An arcade racer in three.js: sixteen cars, eight maps and an open festival map to drive around on, on a computer or a phone. Race alone, or with up to three friends.

Needs Node 20 or newer:

```sh
npm install
npm start        # http://localhost:3000
```

Open a room and send the link: friends pick a name and they're in. The room stays open from race to race: the host picks the next map and starts again. *Menu* during a race brings you back to the room, and only *Leave the room* leaves it. Who loses the connection or loads the page again comes back to the same seat. To try it alone, open the link in a private window.

## The game

- **Maps:** Winter lake, Red canyon, Palm coast, Neon city, Autumn pass, Grand Prix, High pass (a rally stage
  of 4.8 km from start to finish, with gravel and jumps) and Dock drift (a short, wide course for sliding).
- **Festival:** two by two kilometres of open country. *Free drive* lets you go anywhere: four roads that cross, traffic, and
  12 places marked by columns of light: races, speed traps, jumps and a drift plaza, with three stars each. Friends can
  drop in while you drive. Its four roads are also race courses for every other way to play.
- **Cars:** a rally car, a sports car, a muscle car, a turbo coupe, a grand tourer, an all-wheel turbo, two GT racers, a supercar, six hypercars (one of them electric), an extreme track car and a formula racer. All are our own designs. The wing at the back of every car moves: it rises with the speed, and stands up as a brake. Each
  has its own top speed, pull, brakes and grip on tarmac and snow. The computer drives cars of the same league as yours.
- **Make it yours:** paint, stripes, rims and a wing for every car, kept on your device. Friends see them.
- **Nitro, stunts and shortcuts:** nitro burns for four seconds and fills again, faster when you slide or jump. Wooden ramps
  lift you off the ground, and turns, rolls and long jumps give points. The two mountain maps have dirt shortcuts (dashed on the small map).
- **Moves:** horn, flashing lights, doors that open (when you stand) and a dance. Friends see and hear them.
- **The people:** they wait, look after the cars, and cheer when one comes. You hear them from the side they stand on.
- **The sound of each place:** birds and crows in the autumn woods, waves and gulls at the coast, bells in the high pass, ravens in the snow, sirens in the city, a harbour at the docks. Crickets and owls at night, and thunder in the rain.
- **Roads with a history:** cracks, tar seams, patches, worn paint and dusty edges, different on every map.
- **Slipstream:** close behind another car you go faster. The bar over the dial shows how much it pulls.
- **Damage:** crashes leave dents, scratches, cracked glass and sparks, and friends see them too. The car drives as before, and is like new in the next race. Settings can turn it off.
- **You at the wheel:** the camera inside the car shows your hands at work, in gloves or bare, in four skin colours (Settings, Hands and Skin).
- **Music:** fifteen songs the game makes itself while you drive, eight of them dark and hard. They open up the faster you go. Nothing is recorded or borrowed.
  You can also add songs from your own device: they stay in your browser and are never sent anywhere.
- **Sound:** effects, surroundings and music each have their own slider in Settings.
- **Scenes:** the camera goes round your car before the start, and the winner gets confetti and a victory spin. Settings can turn them off.
- **Ways to play:** race, cup over all maps, time trial against the ghost of your best lap, knockout, drift, checkpoint
  rush, and a career with credits, cars and parts. Friends can play race, free drive, knockout, drift and checkpoint rush together.
- **Weather and time of day:** clear, rain, fog or snow; day, sunset or night. Rain and snow take grip away.
- **Easier driving:** road help and brake help start on Light: you steer, and the car helps a little in bends and slows down when you
  are too fast for one. On Strong it goes round bends by itself, and both can be Off. The computer cars start on Easy. All three are in
  Settings (Road help, Brake help, Bots).
- **Handling:** real tires, springs, gears and weight. The first, simpler handling is still there: Settings, or
  `?physics=classic`.
- **After a race:** a replay with cameras beside the road; *Save clip* keeps up to 15 seconds of it as a video file. Photo mode (P) works any time you race alone.
- **Cameras:** behind, far behind, on the bonnet, in the driver's seat (C).
- **Phones:** slide the left thumb to steer, pedals on the right. `?phone` tries it on a computer.

| Key | |
|---|---|
| Arrows or WASD | gas, brake, steer |
| Space | handbrake |
| N or Shift | nitro |
| G / F / V / T | horn / lights / doors / dance |
| J | next song |
| &larr; &rarr; in the menu | next car |
| C / R / Esc | camera / start again / menu |
| B / P | look back / photo mode |
| Mouse in a race | hold the left button: drive to where the cursor is; right: brake; wheel button: nitro |
| Mouse in the menu | drag: turn the car; wheel: closer; click the nose, a door or the back: lights, doors, dance |
| M / H | sound / show the picture switches |
| Tab / Enter / R | in free drive: big map / start the race you stand at / back to the road |
| F3 | driving data |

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
| `MAIL_FROM` | sender on a domain you verified there, such as `Turbo Yeti <play@example.com>` |
| `SESSION_SECRET` | needed in this case |

`LOGIN=email npm start` tries the email login on your own computer; the code is printed in the terminal.

Email addresses are not stored. Every player's own computer drives their car, and the server only refuses impossible
positions and times, so this is made for friends, not for prizes.

## On itch.io

`node tools/itch.mjs` makes `dist/turbo-yeti-itch.zip`, the whole game without the server, ready to upload as an HTML game. *Race friends* opens the online version there.

## The picture

The picture is on Automatic: it starts with a guess from the name of the graphics chip, and then goes up or down through seven steps until the game runs smoothly
(`src/render/pace.js`, the steps are in `src/ui/effects.js`). The first steps draw fewer points and let each effect do less work; only the last three switch effects off.
It goes up only in the menu, never in a race. Low, Medium, High and Ultra in Settings stay as you picked them. Settings also shows the step and the graphics chip in use.

Twelve steps make the picture, plus fresh tire marks from every car. All of them are on from the start. Each has a switch
in the list that H opens; while it is open the keys 1 to 9 work too, and 0 switches all of them. On a slow computer the game first draws fewer points and then switches off the
dearest steps.

The skies are photographs from [Poly Haven](https://polyhaven.com) (CC0), loaded from their server: Belfast Sunset,
Kloofendal 43d Clear, Kloofendal 48d Partly Cloudy, Qwantani Night, Autumn Field and Qwantani Dusk 2 (all Pure Sky).
Without them, painted skies stand in.

The mountains were worn down by computed rain (`tools/mountains.mjs`); trees, grass and rocks are light copies of scanned ones. The people beside the road and the driver were made with the scripts in `tools/people`. All of it is listed in [CREDITS.md](CREDITS.md).

### Chat and voice

In a room there is a chat (`Y` while driving, or the quick lines) and a voice chat (`K` joins, then mutes). Nothing that is
said or written is kept. The voices go straight from browser to browser, so friends in the voice chat can see each other's
internet address; the server only introduces them. Two public servers (Google and Cloudflare STUN) tell each browser its own
address. Some strict or mobile networks do not let two browsers meet; the lobby then shows "no voice".

## Code

No build step: the browser loads the modules as they are.

| Folder | What is in it |
|---|---|
| `shared/catalog.js` | maps, cars and laps that the page and the server must agree on |
| `src/maps/` | `data.js` (one entry a map), the course, scenery and building a map |
| `src/cars/` | `specs.js` (one entry a car), models, and putting them on the ground |
| `src/physics/` | how cars move |
| `src/modes/` | the ways to play, one file each, the career, replay and photo mode |
| `src/race/` | laps, places, the cup and the computer's drivers |
| `src/render/` | ground, sky, light, tire marks, spray, cameras and the picture steps |
| `src/audio/`, `src/net/`, `src/ui/` | sound, friends, and everything on the screen |
| `server.js` | hands out the game, login, rooms and passing cars on |

A new file must also be listed in `index.html` (`modulepreload`); `npm test` says so when it is missing.

For trying things out: `?map=city&car=hyper&laps=1&mode=drift&weather=rain&time=night` picks for you, `?auto` drives by itself, and `?stats` shows the
frame rate and keeps the quality fixed.
