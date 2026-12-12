// Rendering: a lantern-lit stone maze on the left, a map that fills in as
// you explore on the right, and the golden door always worth finding.
export const VIEW = { width: 1280, height: 800 };
export const MAZE_RECT = { x: 34, y: 118, w: 884, h: 648 };
export const MAP_RECT = { x: 946, y: 150, w: 300, h: 330 };

function cellSize(maze) {
  return Math.min(MAZE_RECT.w / maze.cols, MAZE_RECT.h / maze.rows);
}
export function mazeOrigin(maze) {
  const s = cellSize(maze);
  return {
    s,
    x: MAZE_RECT.x + (MAZE_RECT.w - s * maze.cols) / 2,
    y: MAZE_RECT.y + (MAZE_RECT.h - s * maze.rows) / 2,
  };
}
export function cellAtPixel(maze, px, py) {
  const o = mazeOrigin(maze);
  const x = Math.floor((px - o.x) / o.s);
  const y = Math.floor((py - o.y) / o.s);
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return null;
  return { x, y };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFloor(ctx, state, o) {
  const { maze, explored, trail } = state;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const seen = explored[y * maze.cols + x];
      const px = o.x + x * o.s, py = o.y + y * o.s;
      const checker = (x + y) % 2 === 0;
      ctx.fillStyle = seen
        ? (checker ? '#3d2c17' : '#46331b')
        : (checker ? '#1c2431' : '#212b3a');
      ctx.fillRect(px, py, o.s + 1, o.s + 1);
    }
  }
  // The glowing trail: every corridor your lantern has already blessed.
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const pass of [
    { width: o.s * 0.52, style: 'rgba(255,150,50,0.16)' },
    { width: o.s * 0.2, style: 'rgba(255,196,84,0.5)' },
  ]) {
    ctx.beginPath();
    trail.forEach((c, i) => {
      const px = o.x + (c.x + 0.5) * o.s, py = o.y + (c.y + 0.5) * o.s;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.strokeStyle = pass.style;
    ctx.lineWidth = pass.width;
    ctx.stroke();
  }
}

function drawWalls(ctx, state, o) {
  const { maze, explored } = state;
  ctx.lineCap = 'round';
  for (const pass of [
    { grow: 0.34, style: '#120c06' },
    { grow: 0.24, style: null },
  ]) {
    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        const walls = maze.walls[y * maze.cols + x];
        const px = o.x + x * o.s, py = o.y + y * o.s;
        const seen = explored[y * maze.cols + x];
        ctx.strokeStyle = pass.style ?? (seen ? '#8a6a3c' : '#46586e');
        ctx.lineWidth = Math.max(3, o.s * pass.grow);
        ctx.beginPath();
        if (walls & 1) { ctx.moveTo(px, py); ctx.lineTo(px + o.s, py); }
        if (walls & 8) { ctx.moveTo(px, py); ctx.lineTo(px, py + o.s); }
        if (y === maze.rows - 1 && (walls & 4)) {
          ctx.moveTo(px, py + o.s); ctx.lineTo(px + o.s, py + o.s);
        }
        if (x === maze.cols - 1 && (walls & 2)) {
          ctx.moveTo(px + o.s, py); ctx.lineTo(px + o.s, py + o.s);
        }
        ctx.stroke();
      }
    }
  }
}

function drawExitDoor(ctx, state, o, now) {
  const { exit } = state;
  const cx = o.x + (exit.x + 0.5) * o.s;
  const cy = o.y + (exit.y + 0.5) * o.s;
  const pulse = 1 + Math.sin(now / 320) * 0.08;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, o.s * 1.7 * pulse);
  glow.addColorStop(0, 'rgba(255,214,92,0.85)');
  glow.addColorStop(0.45, 'rgba(255,158,44,0.32)');
  glow.addColorStop(1, 'rgba(255,158,44,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - o.s * 1.8, cy - o.s * 1.8, o.s * 3.6, o.s * 3.6);
  const w = o.s * 0.62, h = o.s * 0.86;
  ctx.fillStyle = '#5a3405';
  roundRect(ctx, cx - w / 2, cy - h / 2, w, h, w / 2); ctx.fill();
  ctx.fillStyle = '#ffd65c';
  roundRect(ctx, cx - w / 2 + 3, cy - h / 2 + 3, w - 6, h - 6, w / 2); ctx.fill();
  ctx.fillStyle = '#fff3c4';
  roundRect(ctx, cx - w / 4, cy - h / 2 + 7, w / 2, h - 14, w / 4); ctx.fill();
  ctx.fillStyle = '#7a4a08';
  ctx.beginPath(); ctx.arc(cx + w * 0.24, cy, Math.max(2.4, o.s * 0.06), 0, 7); ctx.fill();
  ctx.font = `bold ${Math.max(11, o.s * 0.34)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.shadowColor = '#000'; ctx.shadowBlur = 6;
  ctx.fillText('EXIT', cx, exit.y === 0 ? cy + h / 2 + o.s * 0.42 : cy - h / 2 - 6);
  ctx.shadowBlur = 0;
}

function drawEmbers(ctx, state, o, now) {
  for (const ember of state.embers) {
    if (ember.taken) continue;
    const cx = o.x + (ember.x + 0.5) * o.s;
    const cy = o.y + (ember.y + 0.5) * o.s + Math.sin(now / 380 + ember.phase) * o.s * 0.07;
    const r = o.s * (0.17 + Math.sin(now / 260 + ember.phase) * 0.025);
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 3.2);
    glow.addColorStop(0, 'rgba(255,176,66,0.9)');
    glow.addColorStop(1, 'rgba(255,120,30,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - r * 3.2, cy - r * 3.2, r * 6.4, r * 6.4);
    ctx.fillStyle = '#ffb042';
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 1.5);
    ctx.quadraticCurveTo(cx + r, cy - r * 0.2, cx + r * 0.62, cy + r * 0.8);
    ctx.quadraticCurveTo(cx, cy + r * 1.25, cx - r * 0.62, cy + r * 0.8);
    ctx.quadraticCurveTo(cx - r, cy - r * 0.2, cx, cy - r * 1.5);
    ctx.fill();
    ctx.fillStyle = '#fff0bc';
    ctx.beginPath(); ctx.arc(cx, cy + r * 0.35, r * 0.38, 0, 7); ctx.fill();
  }
}

function drawHintThread(ctx, state, o) {
  if (!state.hintPath || state.hintPath.length < 2) return;
  ctx.save();
  ctx.setLineDash([2, o.s * 0.34]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  state.hintPath.forEach((c, i) => {
    const px = o.x + (c.x + 0.5) * o.s, py = o.y + (c.y + 0.5) * o.s;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.strokeStyle = 'rgba(87,230,201,0.95)';
  ctx.lineWidth = Math.max(3, o.s * 0.13);
  ctx.stroke();
  ctx.restore();
}

function drawKeeper(ctx, state, o, now) {
  const px = o.x + (state.player.px + 0.5) * o.s;
  const py = o.y + (state.player.py + 0.5) * o.s;
  const bob = Math.sin(now / 170) * o.s * 0.03;
  const radius = o.s * (2.6 + state.oil / 55);
  const glow = ctx.createRadialGradient(px, py, 4, px, py, radius);
  glow.addColorStop(0, 'rgba(255,205,110,0.5)');
  glow.addColorStop(0.55, 'rgba(255,160,60,0.16)');
  glow.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - radius, py - radius, radius * 2, radius * 2);
  // Cloak
  ctx.fillStyle = '#274b5e';
  ctx.beginPath();
  ctx.moveTo(px, py - o.s * 0.42 + bob);
  ctx.quadraticCurveTo(px + o.s * 0.34, py - o.s * 0.1, px + o.s * 0.3, py + o.s * 0.42);
  ctx.quadraticCurveTo(px, py + o.s * 0.3, px - o.s * 0.3, py + o.s * 0.42);
  ctx.quadraticCurveTo(px - o.s * 0.34, py - o.s * 0.1, px, py - o.s * 0.42 + bob);
  ctx.fill();
  ctx.strokeStyle = '#57e6c9'; ctx.lineWidth = 2; ctx.stroke();
  // Hooded head
  ctx.fillStyle = '#f2c894';
  ctx.beginPath(); ctx.arc(px, py - o.s * 0.22 + bob, o.s * 0.17, 0, 7); ctx.fill();
  ctx.fillStyle = '#1d3a4a';
  ctx.beginPath(); ctx.arc(px, py - o.s * 0.28 + bob, o.s * 0.19, Math.PI, 0); ctx.fill();
  // The lantern itself, swung toward the facing direction.
  const lx = px + state.player.faceX * o.s * 0.36;
  const ly = py + o.s * 0.08 + bob + state.player.faceY * o.s * 0.18;
  ctx.strokeStyle = '#d9b36a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(lx, ly - o.s * 0.16); ctx.stroke();
  ctx.fillStyle = '#3a2a10';
  roundRect(ctx, lx - o.s * 0.13, ly - o.s * 0.16, o.s * 0.26, o.s * 0.34, 4); ctx.fill();
  ctx.fillStyle = '#ffd65c';
  roundRect(ctx, lx - o.s * 0.09, ly - o.s * 0.11, o.s * 0.18, o.s * 0.24, 3); ctx.fill();
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath(); ctx.arc(lx, ly, o.s * 0.055, 0, 7); ctx.fill();
}

function drawParticles(ctx, state, o) {
  for (const p of state.particles) {
    const px = o.x + (p.x + 0.5) * o.s, py = o.y + (p.y + 0.5) * o.s;
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(px, py, p.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawMinimap(ctx, state) {
  const { maze, explored } = state;
  ctx.fillStyle = 'rgba(18,13,7,0.88)';
  roundRect(ctx, MAP_RECT.x, MAP_RECT.y, MAP_RECT.w, MAP_RECT.h, 14); ctx.fill();
  ctx.strokeStyle = '#4a3820'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#ffc94d';
  ctx.font = 'bold 17px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('MAP OF REMEMBERED WALLS', MAP_RECT.x + 16, MAP_RECT.y + 28);
  const inner = { x: MAP_RECT.x + 16, y: MAP_RECT.y + 42, w: MAP_RECT.w - 32, h: MAP_RECT.h - 92 };
  const s = Math.min(inner.w / maze.cols, inner.h / maze.rows);
  const ox = inner.x + (inner.w - s * maze.cols) / 2;
  const oy = inner.y + (inner.h - s * maze.rows) / 2;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const seen = explored[y * maze.cols + x];
      ctx.fillStyle = seen ? '#c98f3d' : '#26313f';
      ctx.fillRect(ox + x * s + 0.5, oy + y * s + 0.5, s - 1, s - 1);
    }
  }
  // Exit star and keeper dot.
  const ex = ox + (state.exit.x + 0.5) * s, ey = oy + (state.exit.y + 0.5) * s;
  ctx.fillStyle = '#ffe066';
  ctx.font = `${Math.max(13, s * 1.15)}px Georgia, serif`; ctx.textAlign = 'center';
  ctx.fillText('★', ex, ey + s * 0.42);
  const px = ox + (state.player.px + 0.5) * s, py = oy + (state.player.py + 0.5) * s;
  ctx.fillStyle = '#57e6c9';
  ctx.beginPath(); ctx.arc(px, py, Math.max(3.4, s * 0.34), 0, 7); ctx.fill();
  ctx.strokeStyle = '#eafffa'; ctx.lineWidth = 1.6; ctx.stroke();
  // Compass: the door pulls north-east of your lantern.
  const angle = Math.atan2(state.exit.y - state.player.py, state.exit.x - state.player.px);
  const cx = MAP_RECT.x + MAP_RECT.w - 42, cy = MAP_RECT.y + MAP_RECT.h - 34;
  ctx.strokeStyle = '#8a6a3c'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(cx, cy, 20, 0, 7); ctx.stroke();
  ctx.fillStyle = '#ffc94d';
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle);
  ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(-7, -6); ctx.lineTo(-3, 0); ctx.lineTo(-7, 6);
  ctx.closePath(); ctx.fill(); ctx.restore();
  ctx.fillStyle = '#b9a888'; ctx.font = '14px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('★ golden door · ● you', MAP_RECT.x + 16, MAP_RECT.y + MAP_RECT.h - 26);
}

function drawObjective(ctx, state) {
  const x = MAP_RECT.x, y = MAP_RECT.y + MAP_RECT.h + 16, w = MAP_RECT.w, h = 118;
  ctx.fillStyle = 'rgba(18,13,7,0.88)';
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = '#4a3820'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#57e6c9'; ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText('THE RUN', x + 16, y + 28);
  ctx.fillStyle = '#f4e9d4'; ctx.font = '15.5px Georgia, serif';
  const lines = [
    `Reach the EXIT before the oil dies.`,
    `Embers refill oil: ${state.embers.filter((e) => e.taken).length} of ${state.embers.length} gathered.`,
    `Par ${state.level.par} steps · best ${state.best ?? '—'}`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + 16, y + 54 + i * 22));
  // Oil bar
  const bw = w - 32;
  ctx.fillStyle = '#2c2010'; roundRect(ctx, x + 16, y + h - 18, bw, 8, 4); ctx.fill();
  ctx.fillStyle = state.oil > 28 ? '#ffb042' : '#ff5a3d';
  roundRect(ctx, x + 16, y + h - 18, bw * Math.max(0, state.oil) / 100, 8, 4); ctx.fill();
}

export function drawScene(ctx, state, now) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  const backdrop = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  backdrop.addColorStop(0, '#241708');
  backdrop.addColorStop(0.55, '#150d05');
  backdrop.addColorStop(1, '#0a0502');
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const o = mazeOrigin(state.maze);
  ctx.save();
  ctx.shadowColor = '#000'; ctx.shadowBlur = 34;
  ctx.fillStyle = '#101722';
  roundRect(ctx, o.x - 14, o.y - 14, o.s * state.maze.cols + 28, o.s * state.maze.rows + 28, 16);
  ctx.fill();
  ctx.restore();
  drawFloor(ctx, state, o);
  drawHintThread(ctx, state, o);
  drawEmbers(ctx, state, o, now);
  drawExitDoor(ctx, state, o, now);
  drawWalls(ctx, state, o);
  drawKeeper(ctx, state, o, now);
  drawParticles(ctx, state, o);
  drawMinimap(ctx, state);
  drawObjective(ctx, state);
}
