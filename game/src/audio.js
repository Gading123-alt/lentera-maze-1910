// Procedural WebAudio: no audio files, every sound is synthesized live.
// A soft footstep tick, an ember chime, a wall thud and a win arpeggio.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, seconds, type = 'sine', gain = 0.08, when = 0, slideTo = null) {
  if (muted) return;
  const audio = ensureContext();
  if (!audio) return;
  const start = audio.currentTime + when;
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(amp).connect(audio.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

export const sounds = {
  step() { tone(180 + Math.random() * 40, 0.05, 'triangle', 0.018); },
  bump() { tone(90, 0.09, 'sine', 0.05, 0, 55); },
  ember() { tone(880, 0.16, 'sine', 0.06); tone(1318, 0.22, 'sine', 0.045, 0.07); },
  hint() { tone(523, 0.14, 'triangle', 0.04); tone(784, 0.18, 'triangle', 0.04, 0.09); },
  door() { tone(392, 0.3, 'triangle', 0.06); tone(587, 0.4, 'triangle', 0.06, 0.12); },
  win() {
    [523, 659, 784, 1046, 1318].forEach((f, i) =>
      tone(f, 0.42, 'triangle', 0.07, i * 0.11));
  },
  lowOil() { tone(220, 0.2, 'square', 0.02, 0, 196); },
};
