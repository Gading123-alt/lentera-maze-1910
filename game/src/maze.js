// Maze generation and solving.
// A recursive-backtracker carves a perfect maze, then a few walls are knocked
// down so the player gets loops to escape through instead of one forced route.
import { makeRng, rngInt, shuffle } from './rng.js';

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, wall: 1, opposite: 4 },
  { name: 'east', dx: 1, dy: 0, wall: 2, opposite: 8 },
  { name: 'south', dx: 0, dy: 1, wall: 4, opposite: 1 },
  { name: 'west', dx: -1, dy: 0, wall: 8, opposite: 2 },
];

export function generateMaze(cols, rows, seed, loopChance = 0.09) {
  const rng = makeRng(seed);
  const walls = new Uint8Array(cols * rows).fill(15);
  const visited = new Uint8Array(cols * rows);
  const stack = [[0, rows - 1]];
  visited[(rows - 1) * cols] = 1;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = x + d.dx, ny = y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !visited[ny * cols + nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const dir = options[rngInt(rng, options.length)];
    const nx = x + dir.dx, ny = y + dir.dy;
    walls[y * cols + x] &= ~dir.wall;
    walls[ny * cols + nx] &= ~dir.opposite;
    visited[ny * cols + nx] = 1;
    stack.push([nx, ny]);
  }
  // Knock down extra interior walls: loops reward explorers who backtrack.
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      for (const dir of [DIRS[1], DIRS[2]]) {
        const nx = x + dir.dx, ny = y + dir.dy;
        if (nx >= cols || ny >= rows) continue;
        if ((walls[y * cols + x] & dir.wall) && rng() < loopChance) {
          walls[y * cols + x] &= ~dir.wall;
          walls[ny * cols + nx] &= ~dir.opposite;
        }
      }
    }
  }
  return { cols, rows, walls, seed };
}

export function canMove(maze, x, y, dir) {
  return !(maze.walls[y * maze.cols + x] & dir.wall);
}

export function neighbours(maze, x, y) {
  return DIRS.filter((d) => canMove(maze, x, y, d))
    .map((d) => ({ x: x + d.dx, y: y + d.dy, dir: d }));
}

// Breadth-first shortest path; also powers the hint thread and click-to-walk.
export function shortestPath(maze, from, to) {
  const { cols, rows } = maze;
  const prev = new Int32Array(cols * rows).fill(-2);
  const queue = [from.y * cols + from.x];
  prev[queue[0]] = -1;
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    const x = cell % cols, y = Math.floor(cell / cols);
    if (x === to.x && y === to.y) break;
    for (const next of neighbours(maze, x, y)) {
      const id = next.y * cols + next.x;
      if (prev[id] === -2) { prev[id] = cell; queue.push(id); }
    }
  }
  const target = to.y * cols + to.x;
  if (prev[target] === -2) return [];
  const path = [];
  for (let cell = target; cell !== -1; cell = prev[cell]) {
    path.push({ x: cell % cols, y: Math.floor(cell / cols) });
  }
  return path.reverse();
}

// Scatter ember pickups on dead ends first: the maze pays you for detours.
export function placeEmbers(maze, count, seed, keepClear) {
  const rng = makeRng(seed ^ 0x51ab);
  const deadEnds = [], others = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (keepClear.some((c) => c.x === x && c.y === y)) continue;
      const open = neighbours(maze, x, y).length;
      (open === 1 ? deadEnds : others).push({ x, y });
    }
  }
  shuffle(rng, deadEnds); shuffle(rng, others);
  return [...deadEnds, ...others].slice(0, count)
    .map((c, i) => ({ ...c, id: i, taken: false, phase: rng() * Math.PI * 2 }));
}
