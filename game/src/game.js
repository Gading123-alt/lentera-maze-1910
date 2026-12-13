// The Maze Eats Your Trail — state, input, devourer, autopilot, run timer.
import { generateMaze, bfsPath, farthestCells, distanceMap } from './maze.js';
import { drawWorld, drawMinimap } from './render.js';
import { sfx, ensureAudio } from './audio.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const mapG = document.getElementById('map').getContext('2d');
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);

const S = {
  mode: 'title', level: 1, seed: 20261213, cols: 31, rows: 21, wall: [],
  player: [1, 1], trail: [], visited: new Set(), keys: [], gate: [29, 19],
  devourer: null, eatIndex: 0, eatTimer: 0, grace: 0, hearts: 3,
  steps: 0, score: 0, startedAt: 0, elapsed: 0, particles: [], autopilot: false,
  autoPath: [], autoTimer: 0, banner: '', finished: false,
};
window.__mazeGame = S;

function burst(x, y, color, n = 26) {
  const cell = Math.min(canvas.width / S.cols, canvas.height / S.rows);
  const ox = (canvas.width - cell * S.cols) / 2, oy = (canvas.height - cell * S.rows) / 2;
  for (let i = 0; i < n; i++)
    S.particles.push({
      x: ox + (x + 0.5) * cell, y: oy + (y + 0.5) * cell,
      vx: (Math.random() - 0.5) * 4.4, vy: (Math.random() - 0.5) * 4.4 - 1,
      r: 1.6 + Math.random() * 3.2, life: 1, color,
    });
}

function newLevel(level, seed) {
  S.level = level; S.seed = seed;
  S.cols = 27 + level * 4; S.rows = 19 + level * 2;
  if (S.cols % 2 === 0) S.cols++;
  if (S.rows % 2 === 0) S.rows++;
  const { wall } = generateMaze(S.cols, S.rows, seed);
  S.wall = wall;
  S.player = [1, 1];
  S.trail = [[1, 1]];
  S.visited = new Set(['1,1']);
  const far = farthestCells(wall, 1, 1, 14);
  S.gate = far[0] || [S.cols - 2, S.rows - 2];
  // Keys spread across the maze at rising depths, never clustered at the gate.
  const dist = distanceMap(wall, 1, 1);
  const maxDist = Math.max(...dist.values());
  const candidates = [...dist.entries()]
    .map(([key, d]) => ({ cell: key.split(',').map(Number), d }))
    .filter(({ cell }) => !(cell[0] === S.gate[0] && cell[1] === S.gate[1]));
  const keyCells = [];
  for (const frac of [0.38, 0.62, 0.86]) {
    const target = maxDist * frac;
    const best = candidates
      .filter(({ cell }) => keyCells.every(([x, y]) => Math.abs(x - cell[0]) + Math.abs(y - cell[1]) > 8))
      .sort((a, b) => Math.abs(a.d - target) - Math.abs(b.d - target))[0];
    if (best) keyCells.push(best.cell);
  }
  while (keyCells.length < 3) keyCells.push(far[keyCells.length + 2] || [3, 3]);
  S.keys = keyCells.map(([x, y]) => ({ x, y, taken: false }));
  S.devourer = null; S.eatIndex = 0; S.eatTimer = 0;
  S.grace = 260; S.steps = 0; S.elapsed = 0; S.startedAt = performance.now();
  S.autoPath = []; S.finished = false; S.banner = '';
  reveal();
}
function reveal() {
  const [x, y] = S.player;
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++)
    if (Math.abs(dx) + Math.abs(dy) <= 4) S.visited.add((x + dx) + ',' + (y + dy));
}
function threadLeft() { return Math.max(0, S.trail.length - 1 - S.eatIndex); }

function move(dx, dy) {
  if (S.mode !== 'play' || S.finished) return;
  const [x, y] = S.player, nx = x + dx, ny = y + dy;
  if (nx < 0 || ny < 0 || nx >= S.cols || ny >= S.rows || S.wall[ny][nx]) { sfx.bump(); return; }
  S.player = [nx, ny]; S.steps++;
  const last = S.trail[S.trail.length - 1];
  if (!last || last[0] !== nx || last[1] !== ny) S.trail.push([nx, ny]);
  reveal(); sfx.step();
  for (const k of S.keys)
    if (!k.taken && k.x === nx && k.y === ny) {
      k.taken = true; S.score += 300; burst(nx, ny, '#fde68a', 34); sfx.key();
      S.banner = S.keys.every((q) => q.taken) ? 'GATE OPEN — RUN!' : `MOON KEY ${S.keys.filter((q) => q.taken).length}/3`;
      if (S.keys.every((q) => q.taken)) sfx.gate();
      setTimeout(() => { if (!S.finished) S.banner = ''; }, 1500);
    }
  if (nx === S.gate[0] && ny === S.gate[1] && S.keys.every((k) => k.taken)) winLevel();
}
function winLevel() {
  S.finished = true; S.mode = 'won';
  const secs = Math.max(1, Math.round(S.elapsed));
  S.score += 1000 + threadLeft() * 12 + Math.max(0, 600 - secs * 4);
  S.banner = `ESCAPED IN ${secs}s · +${1000 + threadLeft() * 12} THREAD BONUS`;
  burst(S.gate[0], S.gate[1], '#34d399', 70); sfx.win();
}
function caught() {
  S.hearts--; sfx.hurt(); burst(S.player[0], S.player[1], '#ef4444', 44);
  if (S.hearts <= 0) {
    S.finished = true; S.mode = 'lost';
    S.banner = 'THE MAZE ATE THE WHOLE THREAD'; sfx.lose(); return;
  }
  S.banner = `CAUGHT! ${S.hearts} HEART${S.hearts > 1 ? 'S' : ''} LEFT`;
  S.player = [1, 1]; S.trail = [[1, 1]]; S.eatIndex = 0; S.devourer = null; S.grace = 300;
  S.autoPath = []; reveal();
  setTimeout(() => { if (!S.finished) S.banner = ''; }, 1700);
}
function tickDevourer() {
  if (S.grace > 0) { S.grace--; return; }
  const speed = Math.max(6, 19 - S.level * 2); // frames per thread cell eaten; level 1 is fair, level 6+ is a chase
  if (++S.eatTimer < speed) return;
  S.eatTimer = 0;
  if (S.eatIndex < S.trail.length - 1) {
    S.eatIndex++;
    S.devourer = S.trail[S.eatIndex];
    if (S.eatIndex % 5 === 0) sfx.bite();
    if (threadLeft() <= 0) caught();
  } else if (S.trail.length > 4) caught();
}
function autopilotStep() {
  if (!S.autoPath.length) {
    const target = S.keys.find((k) => !k.taken);
    const [tx, ty] = target ? [target.x, target.y] : S.gate;
    S.autoPath = (bfsPath(S.wall, S.player[0], S.player[1], tx, ty) || []).slice(1);
    if (!S.autoPath.length) return;
  }
  const [nx, ny] = S.autoPath.shift();
  move(nx - S.player[0], ny - S.player[1]);
}
function hud() {
  const secs = Math.floor(S.elapsed);
  const time = Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0');
  $('hud').innerHTML = [
    [S.level, 'maze'], [time, 'run time'], [S.steps, 'steps'],
    [S.keys.filter((k) => k.taken).length + '/3', 'moon keys'],
    ['♥'.repeat(Math.max(0, S.hearts)), 'hearts'], [S.score, 'score'],
  ].map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('');
  const total = Math.max(1, S.trail.length - 1);
  $('threadBar').style.width = Math.round(threadLeft() / total * 100) + '%';
  $('threadText').textContent = S.grace > 0
    ? 'The maw wakes soon — lay thread!'
    : `${threadLeft()} cells of thread between you and the maw`;
  $('banner').textContent = S.mode === 'title'
    ? 'PRESS START — OR WATCH THE AUTOPILOT' : S.banner;
}
let frame = 0;
function loop(t) {
  frame++;
  if (S.mode === 'play' && !S.finished) {
    S.elapsed = (performance.now() - S.startedAt) / 1000;
    tickDevourer();
    if (S.autopilot && frame % 6 === 0) autopilotStep();
  }
  S.particles = S.particles.filter((p) => (p.life -= 0.022) > 0);
  for (const p of S.particles) { p.x += p.vx; p.y += p.vy; p.vy += 0.05; }
  drawWorld(g, S, t);
  drawMinimap(mapG, S);
  if (frame % 6 === 0) hud();
  requestAnimationFrame(loop);
}
function start(auto = false) {
  ensureAudio();
  S.hearts = 3; S.score = 0; S.autopilot = auto; S.mode = 'play';
  newLevel(1, 20261213 + Math.floor(Math.random() * 999));
  hud();
}
$('startBtn').onclick = () => start(false);
$('autoBtn').onclick = () => start(true);
$('pauseBtn').onclick = () => {
  if (S.mode === 'play') { S.mode = 'pause'; S.banner = 'PAUSED'; }
  else if (S.mode === 'pause') { S.mode = 'play'; S.banner = ''; S.startedAt = performance.now() - S.elapsed * 1000; }
  hud();
};
$('nextBtn').onclick = () => {
  S.mode = 'play';
  newLevel(S.level + 1, S.seed + 7919);
  hud();
};
const KEYMAP = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1],
  ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] };
addEventListener('keydown', (e) => {
  const d = KEYMAP[e.key];
  if (d) { e.preventDefault(); S.autopilot = false; move(d[0], d[1]); }
  if (e.key === ' ' && S.mode !== 'play') start(false);
});
document.querySelectorAll('.pad button').forEach((b) =>
  b.onclick = () => { const [x, y] = b.dataset.dir.split(',').map(Number); S.autopilot = false; move(x, y); });
canvas.onclick = (e) => {
  const rect = canvas.getBoundingClientRect();
  const cell = Math.min(canvas.width / S.cols, canvas.height / S.rows);
  const ox = (canvas.width - cell * S.cols) / 2, oy = (canvas.height - cell * S.rows) / 2;
  const cx = Math.floor(((e.clientX - rect.left) * canvas.width / rect.width - ox) / cell);
  const cy = Math.floor(((e.clientY - rect.top) * canvas.height / rect.height - oy) / cell);
  const dx = Math.sign(cx - S.player[0]), dy = Math.sign(cy - S.player[1]);
  S.autopilot = false;
  if (Math.abs(cx - S.player[0]) > Math.abs(cy - S.player[1])) move(dx, 0); else move(0, dy);
};

// Deterministic screenshot states, all real gameplay positions.
newLevel(1, 20261213);
if (params.get('shot') === 'play' || params.get('shot') === 'chase' || params.get('shot') === 'win') {
  S.mode = 'play'; S.autopilot = true;
  const steps = params.get('shot') === 'play' ? 46 : params.get('shot') === 'chase' ? 95 : 400;
  S.grace = 0;
  for (let i = 0; i < steps && !S.finished; i++) {
    S.elapsed = i / 6; // autopilot moves every 6 frames at 60fps
    autopilotStep(); if (i % 3 === 0) tickDevourer();
  }
  S.startedAt = performance.now() - S.elapsed * 1000;
  if (params.get('shot') !== 'win') { S.mode = 'pause'; }
  if (params.get('shot') === 'chase') {
    S.eatIndex = Math.max(0, S.trail.length - 19);
    S.devourer = S.trail[S.eatIndex];
  }
  S.banner = params.get('shot') === 'chase' ? 'IT IS EATING YOUR THREAD!' : S.banner;
}
if (params.get('demo') === '1') start(true);
hud();
requestAnimationFrame(loop);
