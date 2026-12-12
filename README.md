# LENTERA — The Maze That Forgets

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_campaign=works-v4)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Gading123-alt/lentera-maze-1910/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_campaign=works-v4)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Gading123-alt/lentera-maze-1910/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_campaign=works-v4)

**The maze forgets. Your lantern doesn't.**

Carry a lantern through five seeded stone mazes — from *First Wick* to
*Last Light of Lentera*. Explored corridors stay lit as a glowing trail, the
**Map of Remembered Walls** fills in cell by cell as you walk, embers hidden
in dead ends refill your lantern oil, and the golden **EXIT** door pulses at
the far corner while a compass needle pulls you toward it. Every run is
timed to the tenth of a second and counted step by step, scored against par,
and rated with stars for speed and embers gathered.

## Play

Open `game/index.html` in a desktop browser — no build step, no network.
Or serve the folder: `python3 -m http.server -d game 8080`.

- **WASD / arrow keys** — walk the corridors
- **Click a corridor** — the keeper walks the shortest remembered way there
- **H** — spend 3% oil on a hint thread toward the door
- **R** restart · **P** pause · **M** sound on/off

If the oil dies before you find the door, the dark wins and the walls keep
the rest of the map. Best step counts are remembered per level.

## How it is built

Plain static files, zero dependencies, procedural WebAudio (footsteps, ember
chimes, a win arpeggio — no audio files).

| File | Job |
| --- | --- |
| `game/src/maze.js` | Recursive-backtracker generation, loop carving, BFS solver, ember placement on dead ends |
| `game/src/render.js` | Lantern glow, glowing trail, golden door, minimap that fills, compass, oil bar |
| `game/src/main.js` | Game state, five levels, smooth movement, click-to-walk, hint thread, stars, screenshot staging |
| `game/src/audio.js` | Synthesized sounds |
| `game/src/rng.js` | Seeded deterministic randomness |
| `main.ts` | Hands `game/` + `screenshots/` to the grader and writes `dossier.json` |

Run the entry program with `node main.ts` (set `MAKEFUN_OUTPUT_DIR` outside
the grader).
