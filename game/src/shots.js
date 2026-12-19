// Deterministic staged states for the four screenshots (?shot=cover|play|landing|win).
// Each is a real engine state with the plane, objects and HUD arranged mid-action.
import { newGame, startLevel } from './engine.js';

function place(s, kind, z, x, y, extra = {}) {
  const o = s.objects.find((q) => q.kind === kind && !q.done && !q.staged);
  if (o) Object.assign(o, { z, x, y, staged: true }, extra);
  return o;
}

export function stagedState(name, seed = 'ember-7') {
  const s = newGame(seed);
  if (name === 'cover') {
    s.phase = 'title'; s.time = 6.4;
    Object.assign(s.plane, { x: -0.06, y: 0.02, bank: -17, pitch: 0.18, speed: 132, throttle: 66, alt: 2140, heading: 42, vspeed: 420 });
    place(s, 'ring', 470, 0.16, 0.14);
    place(s, 'ring', 980, -0.3, 0.3);
    place(s, 'ember', 300, -0.42, -0.1);
    place(s, 'ember', 620, 0.5, -0.28);
    place(s, 'crow', 860, -0.62, 0.34);
    s.messageT = 0;
  } else if (name === 'play') {
    startLevel(s, 2); s.time = 38.2; s.dist = 1650;
    s.score = 4850; s.combo = 3; s.bestCombo = 4; s.hull = 76; s.fuel = 54;
    s.upgrades = ['wings', 'flare'];
    Object.assign(s.plane, { x: 0.12, y: 0.1, bank: 26, pitch: 0.3, speed: 148, throttle: 74, alt: 2680, heading: 171, vspeed: 640 });
    s.objects.forEach((o, i) => { if (o.kind === 'ring' && i % 3 === 0) { o.passed = true; o.done = true; } });
    place(s, 'ring', 430, 0.22, 0.18);
    place(s, 'ring', 1010, -0.34, 0.36);
    place(s, 'crow', 265, -0.58, 0.44, { flap: 2.2 });
    place(s, 'crow', 640, 0.72, 0.22, { flap: 4.1 });
    place(s, 'ember', 260, 0.52, -0.34);
    place(s, 'rock', 560, -0.78, -0.72);
    s.gust = -17; s.flareCd = 1.4;
    s.message = 'Ring threaded  +420   combo ×3'; s.messageT = 2;
  } else if (name === 'landing') {
    startLevel(s, 3); s.time = 71.5; s.dist = s.level.length;
    s.phase = 'landing'; s.runwayZ = 540;
    s.score = 8920; s.hull = 84; s.fuel = 31; s.upgrades = ['wings', 'tank', 'flare'];
    Object.assign(s.plane, { x: 0.07, y: -0.18, bank: 6, pitch: -0.28, speed: 97, throttle: 36, alt: 640, heading: 270, vspeed: -505 });
    s.objects.forEach((o) => { if (o.kind === 'ring') { o.passed = true; o.done = true; } });
    place(s, 'ember', 380, -0.55, -0.3);
    place(s, 'crow', 900, 0.72, 0.4, { flap: 1.1 });
    s.message = 'Strip in sight — line up, slow to 70–110 kt, sink gently'; s.messageT = 3;
  } else if (name === 'win') {
    startLevel(s, 4); s.time = 124.8; s.dist = s.level.length;
    s.phase = 'win'; s.score = 11240; s.hull = 71; s.fuel = 38;
    s.bestCombo = 6; s.upgrades = ['wings', 'tank', 'flare', 'engine'];
    Object.assign(s.stats, {
      rings: 31, ringsTotal: 36, embers: 42, crows: 13,
      landings: ['GREASED IT', 'SMOOTH', 'SMOOTH', 'GREASED IT', 'GREASED IT'],
    });
    Object.assign(s.plane, { x: 0, y: 0.16, bank: -10, pitch: 0.22, speed: 126, throttle: 58, alt: 1980, heading: 318, vspeed: 380 });
    place(s, 'ring', 620, -0.2, 0.28);
    place(s, 'ember', 340, 0.48, -0.16);
    s.messageT = 0;
  }
  return s;
}
