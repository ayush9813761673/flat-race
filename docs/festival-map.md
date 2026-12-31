# Plan: the festival map

Not built. This is the plan to agree on first. It would be a free-roam map of about 2 × 2 km with roads that cross.

**Why it is a job of its own.** Everything in the game finds its place by one line: metres along the road and metres beside
it. Laps, the computer's drivers, tire marks, the ground, the network messages and the walls all use it. Roads that cross
need places in x and z instead.

| Step | What | Done when |
|---|---|---|
| 1 | The physics asks a "world" for height, ground and walls at (x, z). The eight maps answer through their line, as now | All tests pass, driving traces are the same as before |
| 2 | A height map with roads pressed into it, cut into tiles of 128 m. Near tiles fine, far tiles coarse, built a little per frame | Driving across at 300 km/h never stops the picture |
| 3 | Trees and houses per tile, tire marks in a square around the player | No more than 500 draw calls |
| 4 | Roads as a net: the computer's drivers and events follow routes through it | Four cars finish three routes |
| 5 | Friends drive freely in one room, messages carry x and z | Two browsers see each other everywhere |
| 6 | The festival: a stage, lights, a drift place, jumps, and the career's events as places to drive to | |

**Risks.** Memory and frame rate on phones, and step 1 touches the handling. So it should start only after the handling on
the eight maps has been approved.
