// Tiny WebAudio synth: no audio files, every sound is generated.
let ctx = null;
export function ensureAudio() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', gain = 0.08, slide = 0, delay = 0) {
  if (!ensureAudio()) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}
export const sfx = {
  step: () => tone(190 + Math.random() * 60, 0.05, 'triangle', 0.025),
  bump: () => tone(90, 0.09, 'square', 0.04, -40),
  key: () => { tone(880, 0.16, 'sine', 0.09); tone(1318, 0.22, 'sine', 0.08, 0, 0.09); },
  bite: () => tone(320, 0.14, 'sawtooth', 0.06, -220),
  hurt: () => tone(160, 0.3, 'sawtooth', 0.1, -110),
  gate: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.24, 'triangle', 0.09, 0, i * 0.11)),
  win: () => [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.34, 'triangle', 0.1, 0, i * 0.13)),
  lose: () => [330, 262, 196, 131].forEach((f, i) => tone(f, 0.36, 'sine', 0.1, -20, i * 0.16)),
};
