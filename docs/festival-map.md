# The festival map

A free-roam map of 2 × 2 km with four roads that cross. This is how it is made.

**Two ways to say where something is.** Races use metres along a road and metres beside it (`d`, `s`), as on every map. In
free drive `path` is a plain line, so `d` is x and `s` is -z. `use(line)` in `src/maps/course.js` changes between them, and
`use(null)` is the open country. So laps, records, rooms and the career work on the festival's roads without changes.

| Part | Where |
|---|---|
| Roads, hills, ramps, the plaza, places and stars | `src/maps/festival.js` |
| Heights, with the roads pressed into them, and solid things | `src/maps/land.js` |
| Which road is near, and which way | `src/maps/roads.js` |
| Road help for whichever road you are on, and traffic | `src/physics/roam.js` |
| Ground in tiles of 200 m, fine near and coarse far | `src/render/openGround.js`, grass in `src/render/meadow.js` |
| Woods, villages, stage, big wheel, stalls | `src/maps/festivalScenery.js` |
| Free drive: places, results, coming back from a race | `src/modes/roam.js` |

**Adding a place:** one entry in `PLACES`. **Adding a road:** one entry in `LOOPS`, plus its id in `shared/catalog.js`.
`npm test` checks that roads are not too steep and that every car gets round.
