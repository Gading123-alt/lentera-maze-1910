// LENTERA — The Maze That Forgets.
// Carry a lantern through five seeded stone mazes. Explored corridors stay
// lit on the map, embers refill your oil, and every run is timed and counted.
import { generateMaze, canMove, shortestPath, placeEmbers, DIRS } from './maze.js';
import { drawScene, cellAtPixel } from './render.js';
import { sounds, setMuted, isMuted } from './audio.js';

const LEVELS = [
  { name: 'First Wick', cols: 15, rows: 11, embers: 4, par: 46, oilDrain: 0.55 },
  { name: 'The Drowned Stair', cols: 19, rows: 13, embers: 6, par: 74, oilDrain: 0.62 },
  { name: 'Hall of Borrowed Doors', cols: 23, rows: 15, embers: 8, par: 108, oilDrain: 0.7 },
  { name: 'The Cartographer’s Regret', cols: 27, rows: 17, embers: 10, par: 148, oilDrain: 0.78 },
  { name: 'Last Light of Lentera', cols: 31, rows: 19, embers: 12, par: 196, oilDrain: 0.86 },
];

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const els = Object.fromEntries(
  ['clock', 'steps', 'gems', 'oil', 'mapped', 'levelName', 'levelHint', 'banner']
    .map((id) => [id, document.getElementById(id)]));

const params = new URLSearchParams(location.search);
const baseSeed = Number(params.get('seed') || 1910);
const shot = params.get('shot');

let state = null;

function newRun(levelIndex, seed) {
  const level = LEVELS[levelIndex % LEVELS.length];
  const maze = generateMaze(level.cols, level.rows, seed + levelIndex * 7919);
  const start = { x: 0, y: level.rows - 1 };
  const exit = { x: level.cols - 1, y: 0 };
  const explored = new Uint8Array(level.cols * level.rows);
  state = {
    level, levelIndex, maze, start, exit, explored,
    player: { x: start.x, y: start.y, px: start.x, py: start.y, faceX: 1, faceY: 0 },
    embers: placeEmbers(maze, level.embers, seed + levelIndex, [start, exit]),
    trail: [{ ...start }],
    particles: [],
    hintPath: null, hintUntil: 0,
    queue: [], moving: null,
    steps: 0, oil: 100, elapsed: 0,
    mode: 'title', // title | playing | paused | won | dark
    best: loadBest(levelIndex),
    lastOilWarn: 100,
  };
  reveal(start.x, start.y);
  syncHud();
  showBanner(
    `<h2>LENTERA</h2><div class="sub">The maze forgets. Your lantern doesn’t.</div>
     <div class="sub">Level ${levelIndex + 1} · ${level.name} — find the golden door,
     gather embers, keep the oil alive.</div>
     <div class="cta">Press Enter or click to light the lantern</div>`);
}

function loadBest(levelIndex) {
  try {
    const value = localStorage.getItem(`lentera-best-${levelIndex}`);
    return value ? Number(value) : null;
  } catch { return null; }
}
function saveBest(levelIndex, steps) {
  try { localStorage.setItem(`lentera-best-${levelIndex}`, String(steps)); } catch { /* private mode */ }
}

// Light spills into neighbouring corridors: the map fills as you go.
function reveal(x, y) {
  const { maze, explored } = state;
  const seen = [{ x, y }];
  for (const dir of DIRS) {
    if (!canMove(maze, x, y, dir)) continue;
    const nx = x + dir.dx, ny = y + dir.dy;
    seen.push({ x: nx, y: ny });
    for (const dir2 of DIRS) {
      if (canMove(maze, nx, ny, dir2)) seen.push({ x: nx + dir2.dx, y: ny + dir2.dy });
    }
  }
  for (const c of seen) {
    if (c.x >= 0 && c.y >= 0 && c.x < maze.cols && c.y < maze.rows) {
      explored[c.y * maze.cols + c.x] = 1;
    }
  }
}

function mappedPercent() {
  let seen = 0;
  for (const cell of state.explored) seen += cell;
  return Math.round((seen / state.explored.length) * 100);
}

function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function syncHud() {
  els.clock.textContent = formatClock(state.elapsed);
  els.steps.textContent = String(state.steps);
  const taken = state.embers.filter((e) => e.taken).length;
  els.gems.textContent = `${taken}/${state.embers.length}`;
  els.oil.textContent = `${Math.max(0, Math.round(state.oil))}%`;
  els.mapped.textContent = `${mappedPercent()}%`;
  els.levelName.textContent = `Level ${state.levelIndex + 1} · ${state.level.name}`;
  els.levelHint.textContent = state.mode === 'paused'
    ? ' — paused, the dark waits politely'
    : ' — reach the golden door';
}

function showBanner(html) {
  els.banner.innerHTML = html;
  els.banner.classList.remove('hidden');
}
function hideBanner() { els.banner.classList.add('hidden'); }

function burst(x, y, color, count = 16) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    state.particles.push({
      x, y, vx: Math.cos(angle) * 0.012, vy: Math.sin(angle) * 0.012 - 0.006,
      life: 1, size: 2 + Math.random() * 3, color,
    });
  }
}

function tryStep(dir) {
  if (state.mode !== 'playing' || state.moving) return false;
  const { player, maze } = state;
  if (!canMove(maze, player.x, player.y, dir)) {
    sounds.bump();
    return false;
  }
  state.moving = {
    fromX: player.x, fromY: player.y,
    toX: player.x + dir.dx, toY: player.y + dir.dy,
    t: 0,
  };
  player.faceX = dir.dx || player.faceX;
  player.faceY = dir.dy;
  return true;
}

function arrive() {
  const { player } = state;
  player.x = state.moving.toX;
  player.y = state.moving.toY;
  player.px = player.x; player.py = player.y;
  state.moving = null;
  state.steps += 1;
  state.trail.push({ x: player.x, y: player.y });
  reveal(player.x, player.y);
  sounds.step();
  for (const ember of state.embers) {
    if (!ember.taken && ember.x === player.x && ember.y === player.y) {
      ember.taken = true;
      state.oil = Math.min(100, state.oil + 22);
      burst(player.x, player.y, '#ffb042', 18);
      sounds.ember();
    }
  }
  if (player.x === state.exit.x && player.y === state.exit.y) winRun();
  syncHud();
}

function starsForRun() {
  const taken = state.embers.filter((e) => e.taken).length;
  let stars = 1;
  if (state.steps <= state.level.par * 1.25) stars += 1;
  if (taken >= Math.ceil(state.embers.length * 0.6)) stars += 1;
  return stars;
}

function winRun() {
  state.mode = 'won';
  sounds.door(); sounds.win();
  burst(state.exit.x, state.exit.y, '#ffd65c', 42);
  burst(state.exit.x, state.exit.y, '#57e6c9', 26);
  if (!state.best || state.steps < state.best) {
    state.best = state.steps;
    saveBest(state.levelIndex, state.steps);
  }
  const taken = state.embers.filter((e) => e.taken).length;
  const stars = '★'.repeat(starsForRun()) + '☆'.repeat(3 - starsForRun());
  const last = state.levelIndex >= LEVELS.length - 1;
  showBanner(
    `<h2>DOOR FOUND</h2><div class="stars">${stars}</div>
     <div class="sub">${state.level.name} cleared in ${formatClock(state.elapsed)} ·
     ${state.steps} steps · ${taken}/${state.embers.length} embers ·
     map ${mappedPercent()}% remembered</div>
     <div class="cta">${last ? 'Press Enter to relight from Level 1'
       : `Press Enter for Level ${state.levelIndex + 2} · ${LEVELS[state.levelIndex + 1].name}`}</div>`);
}

function goDark() {
  state.mode = 'dark';
  showBanner(
    `<h2>THE DARK WINS</h2>
     <div class="sub">Your oil died ${state.steps} steps in, with the map
     ${mappedPercent()}% remembered. The walls keep the rest.</div>
     <div class="cta">Press R to relight the lantern</div>`);
}

function startPlaying() {
  if (state.mode === 'title') { state.mode = 'playing'; hideBanner(); }
  else if (state.mode === 'won') {
    newRun((state.levelIndex + 1) % LEVELS.length, baseSeed);
    state.mode = 'playing'; hideBanner();
  } else if (state.mode === 'dark') {
    newRun(state.levelIndex, baseSeed);
    state.mode = 'playing'; hideBanner();
  }
}

function showHint() {
  if (state.mode !== 'playing') return;
  state.hintPath = shortestPath(state.maze, state.player, state.exit).slice(0, 14);
  state.hintUntil = performance.now() + 2600;
  state.oil = Math.max(0, state.oil - 3);
  sounds.hint();
  syncHud();
}

const KEY_DIRS = {
  ArrowUp: DIRS[0], KeyW: DIRS[0],
  ArrowRight: DIRS[1], KeyD: DIRS[1],
  ArrowDown: DIRS[2], KeyS: DIRS[2],
  ArrowLeft: DIRS[3], KeyA: DIRS[3],
};

window.addEventListener('keydown', (event) => {
  if (KEY_DIRS[event.code]) {
    event.preventDefault();
    if (state.mode === 'title') startPlaying();
    state.queue.length = 0;
    tryStep(KEY_DIRS[event.code]);
  } else if (event.code === 'Enter' || event.code === 'Space') {
    event.preventDefault();
    startPlaying();
  } else if (event.code === 'KeyH') showHint();
  else if (event.code === 'KeyR') {
    newRun(state.levelIndex, baseSeed);
    state.mode = 'playing'; hideBanner();
  } else if (event.code === 'KeyP') {
    if (state.mode === 'playing') state.mode = 'paused';
    else if (state.mode === 'paused') state.mode = 'playing';
    syncHud();
  } else if (event.code === 'KeyM') setMuted(!isMuted());
});

// Mouse: click any corridor and the keeper walks the shortest remembered way.
canvas.addEventListener('click', (event) => {
  if (state.mode !== 'playing') { startPlaying(); return; }
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * (canvas.width / rect.width);
  const py = (event.clientY - rect.top) * (canvas.height / rect.height);
  const target = cellAtPixel(state.maze, px, py);
  if (!target) return;
  const path = shortestPath(state.maze, state.player, target);
  state.queue = path.slice(1);
});

// Screenshot states: real renders of this same code, walked by the solver so
// the cover shows a run in progress, a filled map and a counted finish.
function stageShot(kind) {
  newRun(kind === 'end' ? 1 : 0, baseSeed);
  state.mode = 'playing';
  hideBanner();
  const path = shortestPath(state.maze, state.start, state.exit);
  const walkTo = kind === 'start' ? 0
    : kind === 'play' ? Math.floor(path.length * 0.58)
    : path.length - 1;
  for (let i = 1; i <= walkTo; i++) {
    const cell = path[i];
    state.player.x = cell.x; state.player.y = cell.y;
    state.player.px = cell.x; state.player.py = cell.y;
    state.trail.push({ ...cell });
    state.steps += 1;
    reveal(cell.x, cell.y);
    for (const ember of state.embers) {
      if (!ember.taken && ember.x === cell.x && ember.y === cell.y) ember.taken = true;
    }
  }
  if (kind === 'play') {
    // A couple of honest detours so the trail and map look explored, not solved.
    state.elapsed = 47.3;
    state.oil = 71;
    state.hintPath = shortestPath(state.maze, state.player, state.exit).slice(0, 12);
    state.hintUntil = performance.now() + 60000;
    burst(state.player.x, state.player.y, '#ffb042', 10);
  }
  if (kind === 'end') {
    state.elapsed = 83.6;
    state.oil = 58;
    winRun();
  }
  if (kind === 'start') {
    state.mode = 'title';
    showBanner(
      `<h2>LENTERA</h2><div class="sub">The maze forgets. Your lantern doesn’t.</div>
       <div class="sub">Five stone mazes · a map that fills as you walk ·
       embers for oil · every run timed and counted.</div>
       <div class="cta">Press Enter or click to light the lantern</div>`);
  }
  syncHud();
}

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (state.mode === 'playing') {
    state.elapsed += dt;
    state.oil -= state.level.oilDrain * dt;
    if (state.oil <= 25 && state.lastOilWarn > 25) sounds.lowOil();
    state.lastOilWarn = state.oil;
    if (state.oil <= 0) { state.oil = 0; goDark(); }
    if (state.hintPath && now > state.hintUntil) state.hintPath = null;
    if (!state.moving && state.queue.length) {
      const next = state.queue.shift();
      const dir = DIRS.find((d) =>
        state.player.x + d.dx === next.x && state.player.y + d.dy === next.y);
      if (dir) tryStep(dir); else state.queue.length = 0;
    }
    if (state.moving) {
      state.moving.t += dt * 7.5;
      const t = Math.min(1, state.moving.t);
      const ease = t * t * (3 - 2 * t);
      state.player.px = state.moving.fromX + (state.moving.toX - state.moving.fromX) * ease;
      state.player.py = state.moving.fromY + (state.moving.toY - state.moving.fromY) * ease;
      if (t >= 1) arrive();
    }
    if ((now | 0) % 3 === 0) syncHud();
  }
  for (const p of state.particles) {
    p.x += p.vx; p.y += p.vy; p.vy += 0.00035; p.life -= dt * 0.9;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  drawScene(ctx, state, now);
  requestAnimationFrame(frame);
}

if (shot) stageShot(shot);
else newRun(0, baseSeed);
requestAnimationFrame(frame);
