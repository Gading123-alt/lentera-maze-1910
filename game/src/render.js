// Canvas renderer: lantern-lit stone, a golden thread, and the thing eating it.
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967296; };

export function drawWorld(g, s, t) {
  const W = g.canvas.width, H = g.canvas.height;
  const cell = Math.min(W / s.cols, H / s.rows);
  const ox = (W - cell * s.cols) / 2, oy = (H - cell * s.rows) / 2;
  const px = (x) => ox + (x + 0.5) * cell, py = (y) => oy + (y + 0.5) * cell;
  const bg = g.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, W * 0.72);
  bg.addColorStop(0, '#17352e'); bg.addColorStop(0.55, '#0b201d'); bg.addColorStop(1, '#04100f');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);

  for (let y = 0; y < s.rows; y++) for (let x = 0; x < s.cols; x++) {
    const r = hash(x, y), X = ox + x * cell, Y = oy + y * cell;
    if (s.wall[y][x]) {
      const shade = 16 + r * 16;
      g.fillStyle = `rgb(${shade * 0.6},${shade + 26},${shade + 30})`;
      g.fillRect(X, Y, cell + 1, cell + 1);
      g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(X, Y, cell, 3);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(X, Y + cell - 4, cell, 4);
      g.strokeStyle = 'rgba(0,0,0,0.28)'; g.strokeRect(X + 0.5, Y + 0.5, cell - 1, cell - 1);
      if (r > 0.55) { // moss
        g.fillStyle = `rgba(74,222,128,${0.16 + r * 0.22})`;
        for (let i = 0; i < 4; i++)
          g.beginPath(), g.arc(X + hash(x * 9 + i, y) * cell, Y + hash(x, y * 7 + i) * cell, 2 + r * 4, 0, 7), g.fill();
      }
      if (r < 0.14) { g.fillStyle = 'rgba(251,191,36,0.5)'; g.fillRect(X + cell * r * 4, Y + cell * 0.4, 3, 3); }
    } else {
      g.fillStyle = s.visited.has(x + ',' + y) ? '#2f7d63' : '#22604d';
      g.fillRect(X, Y, cell + 1, cell + 1);
      g.fillStyle = `rgba(255,255,255,${0.025 + r * 0.04})`;
      g.fillRect(X + 2, Y + 2, cell - 4, cell - 4);
      if (r > 0.82) { g.fillStyle = 'rgba(167,243,208,0.35)'; g.beginPath(); g.arc(px(x), py(y), 1.8, 0, 7); g.fill(); }
    }
  }

  // The golden thread: your whole route, glowing — and edible.
  if (s.trail.length > 1) {
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [width, style] of [[9, 'rgba(251,191,36,0.20)'], [4, '#fbbf24'], [1.6, '#fff7cc']]) {
      g.strokeStyle = style; g.lineWidth = width; g.beginPath();
      s.trail.forEach(([x, y], i) => i ? g.lineTo(px(x), py(y)) : g.moveTo(px(x), py(y)));
      g.stroke();
    }
    s.trail.forEach(([x, y], i) => {
      if (i % 6 === 0) { g.fillStyle = '#fff7cc'; g.beginPath(); g.arc(px(x), py(y), 2.4, 0, 7); g.fill(); }
    });
  }

  // Moon keys.
  for (const k of s.keys) {
    if (k.taken) continue;
    const bob = Math.sin(t / 280 + k.x) * 3, X = px(k.x), Y = py(k.y) + bob;
    g.save(); g.shadowColor = '#fde68a'; g.shadowBlur = 30;
    g.fillStyle = 'rgba(253,230,138,0.18)';
    g.beginPath(); g.arc(X, Y, cell * 0.62 + Math.sin(t / 200 + k.y) * 3, 0, 7); g.fill();
    g.strokeStyle = '#fde68a'; g.lineWidth = 4;
    g.beginPath(); g.arc(X - 6, Y - 4, 7, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(X - 1, Y + 1); g.lineTo(X + 11, Y + 12);
    g.moveTo(X + 6, Y + 7); g.lineTo(X + 11, Y + 3);
    g.moveTo(X + 10, Y + 11); g.lineTo(X + 15, Y + 7); g.stroke(); g.restore();
  }

  // The gate out.
  const [gx, gy] = s.gate, GX = px(gx), GY = py(gy), open = s.keys.every((k) => k.taken);
  g.save(); g.shadowColor = open ? '#34d399' : '#f59e0b'; g.shadowBlur = 30;
  g.fillStyle = open ? '#065f46' : '#451a03';
  g.beginPath(); g.arc(GX, GY + cell * 0.32, cell * 0.42, Math.PI, 0);
  g.lineTo(GX + cell * 0.42, GY + cell * 0.46); g.lineTo(GX - cell * 0.42, GY + cell * 0.46);
  g.closePath(); g.fill();
  g.strokeStyle = open ? '#6ee7b7' : '#fbbf24'; g.lineWidth = 4; g.stroke();
  g.fillStyle = '#fff7cc'; g.font = `900 ${cell * 0.5}px sans-serif`;
  g.textAlign = 'center'; g.fillText(open ? 'EXIT' : '🔒', GX, GY + cell * 0.28); g.restore();

  // The devourer: a maw travelling up your thread.
  if (s.devourer) {
    const [dx, dy] = s.devourer, X = px(dx), Y = py(dy), R = cell * 0.46;
    const chomp = Math.abs(Math.sin(t / 130)) * 0.5;
    g.save(); g.shadowColor = '#ef4444'; g.shadowBlur = 26;
    g.fillStyle = '#7f1d1d'; g.beginPath(); g.arc(X, Y, R, 0, 7); g.fill();
    g.fillStyle = '#ef4444'; g.beginPath();
    g.moveTo(X, Y); g.arc(X, Y, R * 0.92, -0.4 - chomp, 0.4 + chomp); g.closePath(); g.fill();
    g.fillStyle = '#fff';
    for (let i = 0; i < 7; i++) {
      const a = -0.75 + i * 0.25;
      g.beginPath();
      g.moveTo(X + Math.cos(a) * R * 0.95, Y + Math.sin(a) * R * 0.95);
      g.lineTo(X + Math.cos(a + 0.11) * R * 0.55, Y + Math.sin(a + 0.11) * R * 0.55);
      g.lineTo(X + Math.cos(a + 0.22) * R * 0.95, Y + Math.sin(a + 0.22) * R * 0.95);
      g.fill();
    }
    g.fillStyle = '#fde68a'; g.beginPath(); g.arc(X - R * 0.3, Y - R * 0.45, 3.4, 0, 7); g.fill();
    g.restore();
  }

  // You, with a lantern.
  const X = px(s.player[0]), Y = py(s.player[1]);
  const glow = g.createRadialGradient(X, Y, 4, X, Y, cell * 5.2);
  glow.addColorStop(0, 'rgba(253,224,71,0.34)'); glow.addColorStop(1, 'rgba(253,224,71,0)');
  g.fillStyle = glow; g.beginPath(); g.arc(X, Y, cell * 5.2, 0, 7); g.fill();
  g.save(); g.shadowColor = '#fde047'; g.shadowBlur = 18;
  g.fillStyle = '#0ea5e9'; g.beginPath(); g.arc(X, Y + 3, cell * 0.3, 0, 7); g.fill();
  g.fillStyle = '#fde68a'; g.beginPath(); g.arc(X, Y - cell * 0.22, cell * 0.2, 0, 7); g.fill();
  g.fillStyle = '#111827';
  g.beginPath(); g.arc(X - 3.4, Y - cell * 0.24, 1.9, 0, 7); g.arc(X + 3.4, Y - cell * 0.24, 1.9, 0, 7); g.fill();
  g.fillStyle = '#f59e0b'; g.fillRect(X + cell * 0.26, Y - 2, 8, 11);
  g.fillStyle = '#fff7cc'; g.fillRect(X + cell * 0.26 + 2, Y, 4, 7);
  g.restore();

  for (const p of s.particles) {
    g.globalAlpha = Math.max(0, p.life); g.fillStyle = p.color;
    g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
  // Grain + vignette for a printed-storybook feel.
  for (let i = 0; i < 420; i++) {
    g.fillStyle = `rgba(255,255,255,${hash(i, Math.floor(t / 900)) * 0.05})`;
    g.fillRect(hash(i, 3) * W, hash(7, i) * H, 1.4, 1.4);
  }
  const v = g.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, W * 0.72);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.5)');
  g.fillStyle = v; g.fillRect(0, 0, W, H);
}

export function drawMinimap(g, s) {
  const W = g.canvas.width, H = g.canvas.height;
  const cell = Math.min(W / s.cols, H / s.rows);
  const ox = (W - cell * s.cols) / 2, oy = (H - cell * s.rows) / 2;
  g.fillStyle = '#071a17'; g.fillRect(0, 0, W, H);
  for (let y = 0; y < s.rows; y++) for (let x = 0; x < s.cols; x++) {
    if (!s.visited.has(x + ',' + y) && s.wall[y][x]) continue;
    g.fillStyle = s.wall[y][x] ? '#27584c' : '#3f7d6a';
    g.fillRect(ox + x * cell, oy + y * cell, cell, cell);
  }
  g.fillStyle = '#fbbf24';
  for (const [x, y] of s.trail) g.fillRect(ox + x * cell, oy + y * cell, cell, cell);
  g.fillStyle = '#34d399';
  g.fillRect(ox + s.gate[0] * cell - 1, oy + s.gate[1] * cell - 1, cell + 2, cell + 2);
  g.fillStyle = '#38bdf8';
  g.beginPath(); g.arc(ox + (s.player[0] + 0.5) * cell, oy + (s.player[1] + 0.5) * cell, cell * 0.8, 0, 7); g.fill();
  if (s.devourer) {
    g.fillStyle = '#ef4444';
    g.beginPath(); g.arc(ox + (s.devourer[0] + 0.5) * cell, oy + (s.devourer[1] + 0.5) * cell, cell * 0.8, 0, 7); g.fill();
  }
}
