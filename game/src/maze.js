// Maze generation (recursive backtracker + braided loops) and BFS solving.
import { makeRng, shuffle } from './rng.js';

export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function generateMaze(cols, rows, seed) {
  const rng = makeRng(seed);
  const wall = Array.from({ length: rows }, () => Array(cols).fill(true));
  const stack = [[1, 1]];
  wall[1][1] = false;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const next = shuffle(rng, DIRS.map(([dx, dy]) => [x + dx * 2, y + dy * 2]))
      .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && wall[ny][nx]);
    if (!next.length) { stack.pop(); continue; }
    const [nx, ny] = next[0];
    wall[(y + ny) / 2][(x + nx) / 2] = false;
    wall[ny][nx] = false;
    stack.push([nx, ny]);
  }
  // Braid: knock out some walls so chases have loops, not dead-end traps.
  let braided = 0;
  for (let y = 2; y < rows - 2 && braided < cols; y++)
    for (let x = 2; x < cols - 2 && braided < cols; x++)
      if (wall[y][x] && rng() < 0.16 &&
          ((wall[y][x - 1] === false && wall[y][x + 1] === false) ||
           (wall[y - 1][x] === false && wall[y + 1][x] === false))) {
        wall[y][x] = false; braided++;
      }
  return { wall, cols, rows, rng };
}

export function bfsPath(wall, sx, sy, tx, ty) {
  const rows = wall.length, cols = wall[0].length;
  const prev = new Map([[sx + ',' + sy, null]]);
  const queue = [[sx, sy]];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === tx && y === ty) break;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy, key = nx + ',' + ny;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || wall[ny][nx] || prev.has(key)) continue;
      prev.set(key, x + ',' + y);
      queue.push([nx, ny]);
    }
  }
  if (!prev.has(tx + ',' + ty)) return null;
  const path = [];
  let cur = tx + ',' + ty;
  while (cur) { path.push(cur.split(',').map(Number)); cur = prev.get(cur); }
  return path.reverse();
}

export function distanceMap(wall, sx, sy) {
  const rows = wall.length, cols = wall[0].length;
  const dist = new Map([[sx + ',' + sy, 0]]);
  const queue = [[sx, sy]];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy, key = nx + ',' + ny;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || wall[ny][nx] || dist.has(key)) continue;
      dist.set(key, dist.get(x + ',' + y) + 1);
      queue.push([nx, ny]);
    }
  }
  return dist;
}

export function farthestCells(wall, sx, sy, count) {
  const rows = wall.length, cols = wall[0].length;
  const dist = new Map([[sx + ',' + sy, 0]]);
  const queue = [[sx, sy]];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy, key = nx + ',' + ny;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || wall[ny][nx] || dist.has(key)) continue;
      dist.set(key, dist.get(x + ',' + y) + 1);
      queue.push([nx, ny]);
    }
  }
  return [...dist.entries()]
    .map(([key, d]) => ({ cell: key.split(',').map(Number), d }))
    .sort((a, b) => b.d - a.d)
    .filter((_, i, xs) => i === 0 || xs[i].d < xs[0].d - 4)
    .slice(0, count)
    .map((x) => x.cell);
}
