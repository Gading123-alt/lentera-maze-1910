// LENTERA SESAT — game loop, input, tools, keepers, autopilot cold-play.
import { generateMaze, shortestPath, blinkShift, makeRng, cellIndex, DIRECTIONS, deadEnds } from './maze.js';
import { LEVELS, KEEPER_NAMES, freshRun, scoreRun, formatTime } from './world.js';
import { drawBackdrop, drawMaze, drawExitAndKeys, drawKeepers, drawPlayer,
  drawParticles, drawMinimap, drawSidePanel, drawFinish, cellCenter, VIEW } from './render.js';
import { soundStep, soundWall, soundKey, soundBlink, soundFlare, soundKeeper, soundFinish } from './audio.js';

const canvas = document.querySelector('#board');
const ctx = canvas.getContext('2d');
const el = (id) => document.querySelector('#' + id);
const params = new URLSearchParams(location.search);
const shot = Number(params.get('shot') || 0);
let game = null;
let tick = 0;
let lastMoveAt = 0;
let lastKeeperAt = 0;
let lastInputAt = performance.now();

function buildGame(levelIndex = 0) {
  const run = freshRun(levelIndex);
  const level = run.level;
  const maze = generateMaze(level.width, level.height, level.seed + levelIndex * 101);
  const start = { x: 0, y: level.height - 1 };
  const exit = { x: level.width - 1, y: 0 };
  const rng = makeRng(level.seed * 7 + 13);
  const ends = deadEnds(maze).filter((c) => Math.abs(c.x - start.x) + Math.abs(c.y - start.y) > 8);
  ends.sort(() => rng() - .5);
  const keys = ends.slice(0, level.keys).map((c) => ({ ...c, taken: false }));
  const oils = ends.slice(level.keys, level.keys + 3).map((c) => ({ ...c, taken: false }));
  const keepers = Array.from({ length: level.keepers }, (_, i) => ({
    x: Math.floor(level.width * (.35 + .14 * i)), y: Math.floor(level.height * (.25 + .13 * i)),
    name: KEEPER_NAMES[i % KEEPER_NAMES.length], phase: i * 1.7,
  }));
  const explored = new Uint8Array(level.width * level.height);
  game = { run, level, maze, player: { ...start }, start, exit, keys, oils, keepers,
    explored, chalked: new Set(), compassPath: [], particles: [], rng,
    // Autopilot is on from the first frame (attract mode): a cold open with
    // no human input plays a full run; any key or click takes over.
    autopilot: true, mappedPercent: 0, route: [] };
  revealAround(game.player, 3);
  say('Find ' + level.keys + ' brass keys, keep the lantern lit, reach the green door.');
  if (shot) stageShot(shot);
  updateHud();
  return game;
}
function say(text) { game.run.message = text; el('message').textContent = text; }
function revealAround(cell, radius) {
  for (let y = cell.y - radius; y <= cell.y + radius; y++)
    for (let x = cell.x - radius; x <= cell.x + radius; x++) {
      if (x < 0 || y < 0 || x >= game.maze.width || y >= game.maze.height) continue;
      if (Math.abs(x - cell.x) + Math.abs(y - cell.y) <= radius + 1)
        game.explored[cellIndex(game.maze, x, y)] = 1;
    }
  const seen = game.explored.reduce((a, b) => a + b, 0);
  game.mappedPercent = Math.round(seen / game.explored.length * 100);
}
function burst(cell, rgb, count = 22) {
  if (game.particles.length > 240) game.particles.splice(0, game.particles.length - 240);
  const c = cellCenter(game.maze, cell);
  for (let i = 0; i < count; i++) game.particles.push({
    x: c.x, y: c.y, vx: (Math.random() - .5) * 3.4, vy: (Math.random() - .5) * 3.4 - .6,
    size: 2 + Math.random() * 4, life: 1, rgb,
  });
}
function protectedGoals() {
  return [game.exit, ...game.keys.filter((k) => !k.taken)];
}
function tryMove(dir) {
  if (game.run.finished) return false;
  const walls = game.maze.walls[cellIndex(game.maze, game.player.x, game.player.y)];
  if (walls & dir.wall) { soundWall(); say('Stone. The lantern shows a wall, not a way.'); return false; }
  const before = shortestPath(game.maze, game.player, nearestGoal()).length;
  game.player.x += dir.dx; game.player.y += dir.dy;
  game.run.steps++; game.run.oil = Math.max(0, game.run.oil - .22);
  revealAround(game.player, 3); soundStep(); burst(game.player, '255,205,92', 5);
  const after = shortestPath(game.maze, game.player, nearestGoal()).length;
  if (after > before + 1) {
    game.run.wrongTurns++; game.run.oil = Math.max(0, game.run.oil - 4);
    say('Wrong turn — four oil burned. Chalk it before the maze forgets for you.');
  }
  collectHere();
  if (game.run.steps % 14 === 0) doBlink(false);
  updateHud();
  return true;
}
function nearestGoal() {
  const goals = protectedGoals();
  return goals.sort((a, b) =>
    shortestPath(game.maze, game.player, a).length - shortestPath(game.maze, game.player, b).length)[0];
}
function collectHere() {
  for (const key of game.keys) {
    if (!key.taken && key.x === game.player.x && key.y === game.player.y) {
      key.taken = true; game.run.keysFound++; soundKey(); burst(key, '255,210,62', 34);
      say(`Brass key ${game.run.keysFound} of ${game.level.keys}. The door is listening now.`);
    }
  }
  for (const oil of game.oils) {
    if (!oil.taken && oil.x === game.player.x && oil.y === game.player.y) {
      oil.taken = true; game.run.oil = Math.min(120, game.run.oil + 18); burst(oil, '255,157,46', 26);
      say('Sealed oil: +18. Wrong turns just got cheaper, not free.');
    }
  }
  if (game.player.x === game.exit.x && game.player.y === game.exit.y) {
    if (game.run.keysFound >= game.level.keys) finishRun();
    else say(`The green door needs ${game.level.keys - game.run.keysFound} more brass key(s).`);
  }
}
function finishRun() {
  game.run.finished = true;
  game.run.score = scoreRun(game.run, game.mappedPercent);
  soundFinish(); burst(game.exit, '82,255,143', 90);
  say('Door open. Press R for a harder maze with more keepers.');
  updateHud();
}
function doBlink(manual = true) {
  const shift = blinkShift(game.maze, game.player, protectedGoals(), game.rng);
  if (!shift) return;
  game.run.blinks++; soundBlink();
  burst({ x: shift.x, y: shift.y }, '159,232,192', 30);
  revealAround({ x: shift.x, y: shift.y }, 1);
  say(shift.opened
    ? 'BLINK — a wall behind you opened. Your chalk map just changed its mind.'
    : 'BLINK — a corridor behind you closed. The exit is still reachable. Probably.');
  if (manual) game.run.oil = Math.max(0, game.run.oil - 2);
  updateHud();
}
function useChalk() {
  if (game.run.tools.chalk <= 0) return say('No chalk left. Dead ends are yours to remember now.');
  game.run.tools.chalk--;
  game.chalked.add(cellIndex(game.maze, game.player.x, game.player.y));
  say('Chalk cross set. This dead end can never pretend to be new again.');
  updateHud();
}
function useFlare() {
  if (game.run.tools.flare <= 0) return say('No flares left. The dark keeps its secrets.');
  game.run.tools.flare--; revealAround(game.player, 7); soundFlare();
  burst(game.player, '255,120,60', 60);
  for (const keeper of game.keepers) {
    const away = shortestPath(game.maze, keeper, game.start);
    if (away[1]) { keeper.x = away[1].x; keeper.y = away[1].y; }
  }
  say('Copper flare: seven corridors revealed, keepers driven back.');
  updateHud();
}
function useCompass() {
  if (game.run.tools.compass <= 0) return say('The compass needle is tired. Walk by lantern.');
  game.run.tools.compass--;
  game.compassPath = shortestPath(game.maze, game.player, nearestGoal()).slice(0, 13);
  say('Door compass: the dotted line is the true next twelve steps.');
  updateHud();
}
function moveKeepers() {
  for (const keeper of game.keepers) {
    const path = shortestPath(game.maze, keeper, game.player);
    const gap = path.length - 1;
    if (gap > 0 && gap <= 9 && path[1]) { keeper.x = path[1].x; keeper.y = path[1].y; }
    if (keeper.x === game.player.x && keeper.y === game.player.y) {
      game.run.oil = Math.max(0, game.run.oil - 12); soundKeeper(); burst(game.player, '220,235,255', 40);
      keeper.x = game.start.x; keeper.y = game.start.y;
      say(keeper.name + ' snuffed the lantern: −12 oil, and back to the dark it goes.');
    }
  }
}
function autopilotStep() {
  const goal = nearestGoal();
  const path = shortestPath(game.maze, game.player, goal);
  if (path.length < 2) return;
  const next = path[1];
  const dir = DIRECTIONS.find((d) => game.player.x + d.dx === next.x && game.player.y + d.dy === next.y);
  if (dir) tryMove(dir);
}
// Cold-play contract: with no human input the autopilot starts by itself,
// walks key to key, opens the door, and advances — a full run, no clicks.
function coldPlayTick(now) {
  if (shot) return; // staged screenshot state stays exactly as staged
  void now;
  // Frame-count timing, not wall clock: cold-play also works when a harness
  // fast-forwards time, where performance.now and rAF stamps disagree.
  if (game.autopilot && tick % 10 === 0 && !game.run.finished) autopilotStep();
  if (game.run.finished && game.autopilot && tick % 150 === 0) {
    buildGame(game.run.levelIndex + 1);
  }
}
function stageShot(n) {
  // Deterministic staged scenes for the four screenshots: real game state,
  // reached by really walking the autopilot, never a composited mock.
  const steps = [46, 120, 210, 320][Math.min(3, n - 1)];
  for (let i = 0; i < steps && !game.run.finished; i++) autopilotStep();
  if (n === 2) useFlare();
  if (n === 3) { useCompass(); useChalk(); }
  if (n === 4) { doBlink(); useCompass(); }
  game.run.elapsed = steps * 420;
  game.run.score = scoreRun(game.run, game.mappedPercent);
}
function updateHud() {
  el('steps').textContent = game.run.steps;
  el('oil').textContent = Math.round(game.run.oil);
  el('keys').textContent = game.run.keysFound + ' / ' + game.level.keys;
  el('mapped').textContent = game.mappedPercent + '%';
  el('level').textContent = (game.run.levelIndex + 1) + ' · ' + game.level.name;
  el('tool-chalk').innerHTML = '1 CHALK <b>×' + game.run.tools.chalk + '</b>';
  el('tool-flare').innerHTML = '2 FLARE <b>×' + game.run.tools.flare + '</b>';
  el('tool-compass').innerHTML = '3 COMPASS <b>×' + game.run.tools.compass + '</b>';
  game.run.score = scoreRun(game.run, game.mappedPercent);
}
function frame(now) {
  tick++;
  if (!game.run.finished && !shot) game.run.elapsed = now - game.run.startedAt;
  el('time').textContent = formatTime(game.run.elapsed);
  coldPlayTick(now);
  if (now - lastKeeperAt > 900) { lastKeeperAt = now; moveKeepers(); }
  game.particles = game.particles.filter((p) => (p.life -= .025) > 0);
  for (const p of game.particles) { p.x += p.vx; p.y += p.vy; p.vy += .03; }
  drawBackdrop(ctx, game.level, tick);
  drawMaze(ctx, game);
  drawExitAndKeys(ctx, game, tick);
  drawKeepers(ctx, game, tick);
  drawPlayer(ctx, game, tick);
  drawParticles(ctx, game.particles);
  drawMinimap(ctx, game);
  drawSidePanel(ctx, game);
  drawFinish(ctx, game);
  requestAnimationFrame(frame);
}
const KEY_DIRS = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };
addEventListener('keydown', (event) => {
  lastInputAt = performance.now();
  if (event.code === 'KeyP') {
    game.autopilot = !game.autopilot;
    say(game.autopilot ? 'Autopilot on: watch it spend your oil wisely.' : 'Autopilot off. The lantern is yours.');
    return;
  }
  if (event.code in KEY_DIRS) {
    game.autopilot = false; tryMove(DIRECTIONS[KEY_DIRS[event.code]]); event.preventDefault();
  }
  else if (event.code === 'Digit1') useChalk();
  else if (event.code === 'Digit2') useFlare();
  else if (event.code === 'Digit3') useCompass();
  else if (event.code === 'Space') { doBlink(true); event.preventDefault(); }
  else if (event.code === 'KeyR') buildGame(game.run.levelIndex + (game.run.finished ? 1 : 0));
});
canvas.addEventListener('click', (event) => {
  lastInputAt = performance.now(); game.autopilot = false;
  const rect = canvas.getBoundingClientRect();
  const mx = (event.clientX - rect.left) * 1280 / rect.width;
  const my = (event.clientY - rect.top) * 720 / rect.height;
  const s = Math.min(VIEW.w / game.maze.width, VIEW.h / game.maze.height);
  const ox = VIEW.x + (VIEW.w - s * game.maze.width) / 2;
  const oy = VIEW.y + (VIEW.h - s * game.maze.height) / 2;
  const target = { x: Math.floor((mx - ox) / s), y: Math.floor((my - oy) / s) };
  const path = shortestPath(game.maze, game.player, target);
  let i = 1;
  const walk = () => {
    if (i >= path.length) return;
    const next = path[i++];
    const dir = DIRECTIONS.find((d) => game.player.x + d.dx === next.x && game.player.y + d.dy === next.y);
    if (dir && tryMove(dir)) setTimeout(walk, 120);
  };
  walk();
});
el('tool-chalk').onclick = useChalk;
el('tool-flare').onclick = useFlare;
el('tool-compass').onclick = useCompass;
el('tool-blink').onclick = () => doBlink(true);
el('tool-auto').onclick = () => { game.autopilot = !game.autopilot; say(game.autopilot ? 'Autopilot on: watch it spend your oil wisely.' : 'Autopilot off. The lantern is yours.'); };
window.__lentera = { get game() { return game; }, autopilotStep, buildGame };
buildGame(0);
requestAnimationFrame(frame);
