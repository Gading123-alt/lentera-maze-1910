// Tiny WebAudio synth: footsteps, keys, blink shutters, keeper whispers.
let context = null;
function audioContext() {
  if (!context) context = new (window.AudioContext || window.webkitAudioContext)();
  if (context.state === 'suspended') context.resume();
  return context;
}
function tone(freq, seconds, type = 'sine', gain = .05, slide = 0) {
  try {
    const ctx = audioContext(), osc = ctx.createOscillator(), amp = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ctx.currentTime + seconds);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + seconds);
    osc.connect(amp).connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + seconds);
  } catch { /* sound is decoration; the run never depends on it */ }
}
export const soundStep = () => tone(150 + Math.random() * 40, .07, 'triangle', .025);
export const soundWall = () => tone(82, .12, 'square', .035, -30);
export const soundKey = () => { tone(880, .16, 'sine', .06); setTimeout(() => tone(1318, .22, 'sine', .05), 90); };
export const soundBlink = () => { tone(1200, .08, 'sawtooth', .025, -900); tone(210, .18, 'triangle', .04, 120); };
export const soundFlare = () => tone(520, .35, 'sawtooth', .035, 700);
export const soundKeeper = () => tone(196, .4, 'sine', .045, -70);
export const soundFinish = () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, .3, 'triangle', .06), i * 130));
