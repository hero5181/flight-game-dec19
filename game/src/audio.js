// Synthesized WebAudio: engine hum tracks throttle, chimes for rings,
// a soft thud for damage, a flare whoosh. No audio files anywhere.
let ctx = null, engine = null, engineGain = null, muted = false;

export function ensureAudio() {
  if (ctx || typeof AudioContext === 'undefined') return;
  ctx = new AudioContext();
  engine = ctx.createOscillator();
  engine.type = 'sawtooth';
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 420;
  engineGain = ctx.createGain(); engineGain.gain.value = 0;
  engine.connect(filter).connect(engineGain).connect(ctx.destination);
  engine.start();
}
export function setEngine(throttle, speed) {
  if (!ctx || !engine) return;
  const t = ctx.currentTime;
  engine.frequency.setTargetAtTime(48 + throttle * 0.9 + speed * 0.12, t, 0.1);
  engineGain.gain.setTargetAtTime(muted ? 0 : 0.015 + throttle * 0.00045, t, 0.1);
}
function tone(freq, dur, type = 'sine', gain = 0.12, slide = 0) {
  if (!ctx || muted) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur);
}
export const sfx = {
  ring: (combo) => { tone(660 + combo * 60, 0.22, 'sine', 0.14); tone(990 + combo * 60, 0.3, 'sine', 0.08); },
  ember: () => tone(1320, 0.12, 'triangle', 0.07),
  miss: () => tone(220, 0.25, 'triangle', 0.08, -80),
  hit: () => tone(90, 0.35, 'square', 0.16, -40),
  flare: () => tone(1400, 0.4, 'sawtooth', 0.05, -1100),
  warn: () => tone(880, 0.12, 'square', 0.045),
  land: () => { tone(523, 0.3); setTimeout(() => tone(659, 0.3), 140); setTimeout(() => tone(784, 0.5), 280); },
  crash: () => tone(60, 0.9, 'square', 0.2, -30),
  upgrade: () => { tone(587, 0.2); setTimeout(() => tone(880, 0.35), 120); },
};
export function toggleMute() { muted = !muted; return muted; }
export const isMuted = () => muted;
