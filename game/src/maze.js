// Seeded maze generation, shortest paths, and the blink-shift wall rule.
export function makeRng(seed) {
  let state = seed >>> 0 || 1;
  return function nextRandom() {
    state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}
export const DIRECTIONS = [
  { name: 'north', dx: 0, dy: -1, wall: 1, opposite: 4 },
  { name: 'east', dx: 1, dy: 0, wall: 2, opposite: 8 },
  { name: 'south', dx: 0, dy: 1, wall: 4, opposite: 1 },
  { name: 'west', dx: -1, dy: 0, wall: 8, opposite: 2 },
];
export function cellIndex(maze, x, y) { return y * maze.width + x; }
export function insideMaze(maze, x, y) { return x >= 0 && y >= 0 && x < maze.width && y < maze.height; }
export function generateMaze(width, height, seed, braid = 0.16) {
  const rng = makeRng(seed);
  const walls = new Uint8Array(width * height).fill(15);
  const seen = new Uint8Array(width * height);
  const stack = [{ x: 0, y: height - 1 }];
  seen[cellIndex({ width }, 0, height - 1)] = 1;
  while (stack.length) {
    const cell = stack[stack.length - 1];
    const options = DIRECTIONS.filter((d) => {
      const nx = cell.x + d.dx, ny = cell.y + d.dy;
      return nx >= 0 && ny >= 0 && nx < width && ny < height && !seen[ny * width + nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const dir = options[Math.floor(rng() * options.length)];
    const nx = cell.x + dir.dx, ny = cell.y + dir.dy;
    walls[cell.y * width + cell.x] &= ~dir.wall;
    walls[ny * width + nx] &= ~dir.opposite;
    seen[ny * width + nx] = 1;
    stack.push({ x: nx, y: ny });
  }
  // Braiding opens loops so a blink-shift can hurt without sealing the exit.
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (rng() > braid) continue;
    const dir = DIRECTIONS[Math.floor(rng() * 4)];
    const nx = x + dir.dx, ny = y + dir.dy;
    if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
    walls[y * width + x] &= ~dir.wall;
    walls[ny * width + nx] &= ~dir.opposite;
  }
  return { width, height, walls, seed };
}
export function openNeighbours(maze, x, y) {
  const out = [];
  for (const dir of DIRECTIONS) {
    if (maze.walls[cellIndex(maze, x, y)] & dir.wall) continue;
    const nx = x + dir.dx, ny = y + dir.dy;
    if (insideMaze(maze, nx, ny)) out.push({ x: nx, y: ny, dir });
  }
  return out;
}
export function shortestPath(maze, start, goal) {
  const key = (p) => p.y * maze.width + p.x;
  const prev = new Map([[key(start), null]]);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    if (cell.x === goal.x && cell.y === goal.y) break;
    for (const next of openNeighbours(maze, cell.x, cell.y)) {
      if (!prev.has(key(next))) { prev.set(key(next), cell); queue.push(next); }
    }
  }
  if (!prev.has(key(goal))) return [];
  const path = [];
  for (let at = goal; at; at = prev.get(key(at))) path.push({ x: at.x, y: at.y });
  return path.reverse();
}
export function distanceField(maze, goal) {
  const dist = new Int32Array(maze.width * maze.height).fill(-1);
  const queue = [goal]; dist[cellIndex(maze, goal.x, goal.y)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    for (const next of openNeighbours(maze, cell.x, cell.y)) {
      const i = cellIndex(maze, next.x, next.y);
      if (dist[i] < 0) { dist[i] = dist[cellIndex(maze, cell.x, cell.y)] + 1; queue.push(next); }
    }
  }
  return dist;
}
export function farthestCells(maze, start, count) {
  const dist = distanceField(maze, start);
  return [...dist.keys()].sort((a, b) => dist[b] - dist[a]).slice(0, count)
    .map((i) => ({ x: i % maze.width, y: Math.floor(i / maze.width), dist: dist[i] }));
}
// The signature rule: one wall behind the player closes, one elsewhere opens,
// but only when the exit and every uncollected key stay reachable.
export function blinkShift(maze, player, protectedCells, rng) {
  const before = shortestPath(maze, player, protectedCells[0]).length;
  for (let attempt = 0; attempt < 90; attempt++) {
    const x = Math.floor(rng() * maze.width), y = Math.floor(rng() * maze.height);
    const dir = DIRECTIONS[Math.floor(rng() * 4)];
    const nx = x + dir.dx, ny = y + dir.dy;
    if (!insideMaze(maze, nx, ny)) continue;
    if ((x === player.x && y === player.y) || (nx === player.x && ny === player.y)) continue;
    const a = cellIndex(maze, x, y), b = cellIndex(maze, nx, ny);
    const wasOpen = !(maze.walls[a] & dir.wall);
    if (wasOpen) { maze.walls[a] |= dir.wall; maze.walls[b] |= dir.opposite; }
    else { maze.walls[a] &= ~dir.wall; maze.walls[b] &= ~dir.opposite; }
    const safe = protectedCells.every((goal) => shortestPath(maze, player, goal).length > 0);
    if (safe) return { x, y, nx, ny, opened: !wasOpen, before,
      after: shortestPath(maze, player, protectedCells[0]).length };
    if (wasOpen) { maze.walls[a] &= ~dir.wall; maze.walls[b] &= ~dir.opposite; }
    else { maze.walls[a] |= dir.wall; maze.walls[b] |= dir.opposite; }
  }
  return null;
}
export function deadEnds(maze) {
  const out = [];
  for (let y = 0; y < maze.height; y++) for (let x = 0; x < maze.width; x++)
    if (openNeighbours(maze, x, y).length === 1) out.push({ x, y });
  return out;
}
