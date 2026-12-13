// Canvas rendering: textured stone, lantern falloff, filling map, particles.
import { cellIndex } from './maze.js';
import { keeperIntent } from './world.js';
export const VIEW = { x: 34, y: 92, w: 884, h: 548 };
export const MAP = { x: 946, y: 92, w: 300, h: 300 };
function hashNoise(x, y, seed) {
  let n = (x * 374761393 + y * 668265263 + seed * 974634) >>> 0;
  n = (n ^ (n >> 13)) * 1274126177 >>> 0;
  return ((n ^ (n >> 16)) >>> 0) / 4294967296;
}
export function drawBackdrop(ctx, level, tick) {
  const grad = ctx.createLinearGradient(0, 0, 1280, 720);
  grad.addColorStop(0, '#0a1220'); grad.addColorStop(.55, level.floor); grad.addColorStop(1, '#05070b');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 720);
  for (let i = 0; i < 260; i++) {
    const x = hashNoise(i, 7, level.seed) * 1280, y = hashNoise(i, 13, level.seed) * 720;
    ctx.fillStyle = `rgba(255,214,140,${.05 + .12 * hashNoise(i, 3, level.seed)})`;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.strokeStyle = 'rgba(255,201,102,.28)'; ctx.lineWidth = 2;
  ctx.strokeRect(VIEW.x - 8, VIEW.y - 8, VIEW.w + 16, VIEW.h + 16);
  ctx.strokeRect(MAP.x - 8, MAP.y - 8, MAP.w + 16, MAP.h + 16);
  ctx.fillStyle = 'rgba(255,233,173,.9)';
  ctx.font = '700 13px Verdana'; ctx.fillText('MAP FILLS AS YOU WALK', MAP.x, MAP.y - 16);
  if (tick % 2 === 0) ctx.fillStyle = 'rgba(159,232,192,.75)';
}
export function cellSize(maze) {
  return Math.min(VIEW.w / maze.width, VIEW.h / maze.height);
}
export function cellCenter(maze, cell) {
  const s = cellSize(maze);
  const ox = VIEW.x + (VIEW.w - s * maze.width) / 2;
  const oy = VIEW.y + (VIEW.h - s * maze.height) / 2;
  return { x: ox + (cell.x + .5) * s, y: oy + (cell.y + .5) * s, s, ox, oy };
}
export function drawMaze(ctx, game) {
  const { maze, level, explored, chalked, compassPath } = game;
  const s = cellSize(maze);
  const ox = VIEW.x + (VIEW.w - s * maze.width) / 2;
  const oy = VIEW.y + (VIEW.h - s * maze.height) / 2;
  for (let y = 0; y < maze.height; y++) for (let x = 0; x < maze.width; x++) {
    const i = cellIndex(maze, x, y), px = ox + x * s, py = oy + y * s;
    const n = hashNoise(x, y, level.seed);
    ctx.fillStyle = explored[i] ? shade(level.floor, 18 + n * 22) : shade(level.floor, n * 8);
    ctx.fillRect(px, py, s + .5, s + .5);
    // Stone grain: deterministic speckles make walls read at thumbnail size.
    for (let g = 0; g < 5; g++) {
      ctx.fillStyle = `rgba(255,235,190,${.04 + hashNoise(x * 9 + g, y, level.seed) * .09})`;
      ctx.fillRect(px + hashNoise(g, x + y, level.seed) * s, py + hashNoise(x, g + y, level.seed) * s, 2, 2);
    }
    if (chalked.has(i)) {
      ctx.strokeStyle = '#fff8dc'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(px + 5, py + 5); ctx.lineTo(px + s - 5, py + s - 5);
      ctx.moveTo(px + s - 5, py + 5); ctx.lineTo(px + 5, py + s - 5); ctx.stroke();
    }
  }
  if (compassPath.length) {
    ctx.strokeStyle = '#62e6c8'; ctx.lineWidth = Math.max(3, s * .18); ctx.lineCap = 'round';
    ctx.setLineDash([2, 8]); ctx.beginPath();
    compassPath.forEach((cell, i) => {
      const c = cellCenter(maze, cell);
      if (i === 0) ctx.moveTo(c.x, c.y); else ctx.lineTo(c.x, c.y);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.lineCap = 'square';
  for (let y = 0; y < maze.height; y++) for (let x = 0; x < maze.width; x++) {
    const walls = maze.walls[cellIndex(maze, x, y)];
    const px = ox + x * s, py = oy + y * s;
    ctx.strokeStyle = level.wall; ctx.lineWidth = Math.max(5, s * .24);
    ctx.beginPath();
    if (walls & 1) { ctx.moveTo(px, py); ctx.lineTo(px + s, py); }
    if (walls & 2) { ctx.moveTo(px + s, py); ctx.lineTo(px + s, py + s); }
    if (walls & 4) { ctx.moveTo(px, py + s); ctx.lineTo(px + s, py + s); }
    if (walls & 8) { ctx.moveTo(px, py); ctx.lineTo(px, py + s); }
    ctx.stroke();
    ctx.strokeStyle = level.wallTop; ctx.lineWidth = Math.max(2, s * .09);
    ctx.beginPath();
    if (walls & 1) { ctx.moveTo(px, py - 2); ctx.lineTo(px + s, py - 2); }
    if (walls & 8) { ctx.moveTo(px - 2, py); ctx.lineTo(px - 2, py + s); }
    ctx.stroke();
  }
}
function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, (n >> 16) + amount), g = Math.min(255, ((n >> 8) & 255) + amount);
  const b = Math.min(255, (n & 255) + amount);
  return `rgb(${r},${g},${b})`;
}
export function drawExitAndKeys(ctx, game, tick) {
  const door = cellCenter(game.maze, game.exit);
  const pulse = 1 + Math.sin(tick / 9) * .08;
  ctx.save(); ctx.translate(door.x, door.y); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#0d5c38'; ctx.strokeStyle = '#7dffb0'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(-door.s * .34, -door.s * .42, door.s * .68, door.s * .84, 8);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d8ffe2'; ctx.font = `700 ${Math.max(11, door.s * .42)}px Verdana`;
  ctx.textAlign = 'center'; ctx.fillText('EXIT', 0, 4); ctx.restore();
  for (const key of game.keys) {
    if (key.taken) continue;
    const c = cellCenter(game.maze, key);
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(Math.sin(tick / 11 + key.x) * .25);
    ctx.strokeStyle = '#ffd23e'; ctx.fillStyle = '#fff0a0'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(-6, 0, 7, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(15, 0); ctx.lineTo(15, 7); ctx.moveTo(9, 0); ctx.lineTo(9, 6); ctx.stroke();
    ctx.restore();
  }
  for (const oil of game.oils) {
    if (oil.taken) continue;
    const c = cellCenter(game.maze, oil);
    ctx.fillStyle = '#ff9d2e'; ctx.beginPath(); ctx.arc(c.x, c.y, Math.max(6, c.s * .24), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3cf'; ctx.font = '700 11px Verdana'; ctx.textAlign = 'center'; ctx.fillText('OIL', c.x, c.y + 4);
  }
}
export function drawKeepers(ctx, game, tick) {
  for (const keeper of game.keepers) {
    const c = cellCenter(game.maze, keeper);
    const bob = Math.sin(tick / 7 + keeper.phase) * 3;
    ctx.save(); ctx.translate(c.x, c.y + bob);
    ctx.fillStyle = 'rgba(238,244,255,.92)';
    ctx.beginPath(); ctx.moveTo(-13, 15); ctx.quadraticCurveTo(-16, -18, 0, -20);
    ctx.quadraticCurveTo(16, -18, 13, 15); ctx.lineTo(7, 9); ctx.lineTo(0, 16); ctx.lineTo(-7, 9);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#182236';
    ctx.beginPath(); ctx.arc(-5, -6, 3, 0, Math.PI * 2); ctx.arc(5, -6, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#eaf2ff'; ctx.font = '700 11px Verdana'; ctx.textAlign = 'center';
    ctx.fillText(`${keeper.name}: ${keeperIntent(keeper, game.player)}`, c.x, c.y - c.s * .72);
  }
}
export function drawPlayer(ctx, game, tick) {
  const c = cellCenter(game.maze, game.player);
  const glow = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, 190);
  glow.addColorStop(0, 'rgba(255,205,92,.48)'); glow.addColorStop(.45, 'rgba(255,157,46,.16)');
  glow.addColorStop(1, 'rgba(255,157,46,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(c.x, c.y, 190, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(c.x, c.y);
  ctx.fillStyle = '#274b73'; ctx.beginPath(); ctx.arc(0, 4, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c48d'; ctx.beginPath(); ctx.arc(0, -8, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#17324f'; ctx.beginPath(); ctx.arc(0, -13, 10, Math.PI, 0); ctx.fill();
  const swing = Math.sin(tick / 5) * 5;
  ctx.strokeStyle = '#ffd977'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(10, 2); ctx.lineTo(20 + swing, 10); ctx.stroke();
  ctx.fillStyle = '#ffca55'; ctx.strokeStyle = '#7a4b0d';
  ctx.beginPath(); ctx.roundRect(14 + swing, 8, 13, 17, 3); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff8dc'; ctx.beginPath(); ctx.arc(20.5 + swing, 16, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
export function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.fillStyle = `rgba(${p.rgb},${Math.max(0, p.life)})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
}
export function drawMinimap(ctx, game) {
  const { maze, explored } = game;
  const s = Math.min(MAP.w / maze.width, MAP.h / maze.height);
  const ox = MAP.x + (MAP.w - s * maze.width) / 2, oy = MAP.y + (MAP.h - s * maze.height) / 2;
  ctx.fillStyle = '#0a111c'; ctx.fillRect(MAP.x, MAP.y, MAP.w, MAP.h);
  for (let y = 0; y < maze.height; y++) for (let x = 0; x < maze.width; x++) {
    const i = cellIndex(maze, x, y);
    if (!explored[i]) continue;
    ctx.fillStyle = game.chalked.has(i) ? '#8b93a1' : '#31506e';
    ctx.fillRect(ox + x * s, oy + y * s, s - .5, s - .5);
    ctx.strokeStyle = '#9db8cc'; ctx.lineWidth = 1;
    const walls = maze.walls[i], px = ox + x * s, py = oy + y * s;
    ctx.beginPath();
    if (walls & 1) { ctx.moveTo(px, py); ctx.lineTo(px + s, py); }
    if (walls & 2) { ctx.moveTo(px + s, py); ctx.lineTo(px + s, py + s); }
    if (walls & 4) { ctx.moveTo(px, py + s); ctx.lineTo(px + s, py + s); }
    if (walls & 8) { ctx.moveTo(px, py); ctx.lineTo(px, py + s); }
    ctx.stroke();
  }
  const dot = (cell, color, r) => {
    ctx.fillStyle = color; ctx.beginPath();
    ctx.arc(ox + (cell.x + .5) * s, oy + (cell.y + .5) * s, r, 0, Math.PI * 2); ctx.fill();
  };
  game.keys.filter((k) => !k.taken).forEach((k) => dot(k, '#ffd23e', 4));
  dot(game.exit, '#52ff8f', 6); dot(game.player, '#ffffff', 5);
  ctx.fillStyle = '#dbeafe'; ctx.font = '12px Verdana'; ctx.textAlign = 'left';
  ctx.fillText('● you   ● key   ● EXIT', MAP.x, MAP.y + MAP.h + 24);
}
export function drawSidePanel(ctx, game) {
  const x = 946, y = 438;
  ctx.fillStyle = 'rgba(13,22,36,.92)'; ctx.strokeStyle = 'rgba(255,201,102,.45)';
  ctx.beginPath(); ctx.roundRect(x, y, 300, 176, 14); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffd977'; ctx.font = '700 16px Georgia'; ctx.textAlign = 'left';
  ctx.fillText('WHY A WRONG TURN HURTS', x + 16, y + 30);
  ctx.fillStyle = '#e8eef5'; ctx.font = '14px Georgia';
  const lines = [
    `Oil ${Math.round(game.run.oil)} · wrong turns ${game.run.wrongTurns}`,
    `Blinks ${game.run.blinks} · walls redrawn behind you`,
    `Score ${game.run.score} · map ${game.mappedPercent}% filled`,
    'Chalk a dead end and it stays crossed.',
    'Flare reveals corridors, repels keepers.',
    'Compass draws the true next 12 steps.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + 16, y + 58 + i * 20));
}
export function drawFinish(ctx, game) {
  if (!game.run.finished) return;
  ctx.fillStyle = 'rgba(3,10,8,.72)'; ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center'; ctx.fillStyle = '#7dffb0';
  ctx.font = '700 64px Georgia'; ctx.fillText('YOU FOUND THE DOOR', 640, 300);
  ctx.fillStyle = '#fff3cf'; ctx.font = '26px Georgia';
  ctx.fillText(`Score ${game.run.score} · ${game.run.steps} steps · oil ${Math.round(game.run.oil)} left`, 640, 352);
  ctx.font = '18px Verdana'; ctx.fillText('Press R for the next, harder maze', 640, 396);
}
