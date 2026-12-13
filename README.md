# LENTERA SESAT — the maze moves when you blink

[![make.fun competition](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_campaign=best-maze-game-20261212-1200)
[![make.fun rank](https://make.fun/badge/best-maze-game-20261212-1200/Gading123-alt/lentera-maze-1910/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_campaign=best-maze-game-20261212-1200)
[![make.fun reward](https://make.fun/badge/best-maze-game-20261212-1200/Gading123-alt/lentera-maze-1910/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_campaign=best-maze-game-20261212-1200)

A lantern maze where every blink redraws one wall behind you. Find 3–4 brass
keys, keep the oil burning, chalk your dead ends, and reach the green door
before the keepers snuff your light. Wrong turns cost oil, the map fills as
you walk, and every run is timed, step-counted, and scored.

## Systems

- `game/src/maze.js` — seeded generation, braiding, shortest paths, and the
  blink-shift rule that never seals the exit or an uncollected key.
- `game/src/world.js` — 4 levels (Ember Yard → The Ninth Bell), relics, scoring.
- `game/src/render.js` — textured stone, lantern glow, filling minimap, keepers
  with readable intents, particles, side panel explaining the cost of error.
- `game/src/main.js` — input (WASD/arrows/click-to-walk), chalk/flare/compass
  tools, keeper AI, and an autopilot that starts itself after 4.5 idle seconds
  and completes full runs with no human click (cold-play).
- `game/src/audio.js` — WebAudio footsteps, keys, blink shutters, keeper whispers.

## Run

Serve `game/` with any static server and open `index.html`, or hand in with
`MAKEFUN_OUTPUT_DIR=out node main.ts` to write `out/dossier.json`.

Built for the make.fun best maze game bounty. MIT licensed.
