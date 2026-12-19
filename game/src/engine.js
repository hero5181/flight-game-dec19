// Ember Run rules engine — DOM-free, seeded, bot-testable.
// You fly a lantern-winged courier plane through five sorties: thread the
// gold rings, mind throttle / stall / fuel / hull, flare the storm crows
// off your tail, then land on the lit strip to earn an upgrade draft.
import { LEVELS, UPGRADES } from './levels.js';
import { makeRng, clamp } from './rng.js';

export function newGame(seed = 'ember-run') {
  const s = {
    seed, rng: makeRng(seed), phase: 'title', paused: false, time: 0,
    levelIndex: 0, score: 0, combo: 0, bestCombo: 0,
    hull: 100, maxHull: 100, fuelBonus: 0, upgrades: [], draft: [],
    stats: { rings: 0, ringsTotal: 0, embers: 0, crows: 0, landings: [], damage: 0, flares: 0 },
    message: '', messageT: 0, events: [], shake: 0, flash: 0,
    plane: null, objects: [], particles: [], level: null,
  };
  startLevel(s, 0, true);
  s.phase = 'title';
  return s;
}

export function startLevel(s, idx, fresh = false) {
  const L = LEVELS[idx];
  s.levelIndex = idx; s.level = L;
  s.phase = 'fly'; s.dist = 0; s.runwayZ = 0; s.landingT = 0;
  s.fuel = L.fuel + s.fuelBonus; s.maxFuel = s.fuel;
  if (fresh) { s.hull = s.maxHull; }
  s.combo = 0; s.gust = 0; s.flareCd = 0; s.warnCd = 0;
  s.plane = {
    x: 0, y: 0.05, alt: 1850, speed: 118, throttle: 58, bank: 0, pitch: 0,
    heading: L.heading, vspeed: 0, prop: 0,
  };
  const rng = s.rng, objs = [];
  for (let i = 0; i < L.rings; i++) {
    objs.push({
      kind: 'ring', z: 420 + (L.length * 0.78) * (i + 0.5) / L.rings,
      x: (rng() * 2 - 1) * 0.5, y: (rng() * 2 - 1) * 0.42, r: 0.4, done: false, spin: rng() * 6,
    });
  }
  for (let i = 0; i < L.crows; i++) {
    objs.push({
      kind: 'crow', z: 700 + rng() * L.length * 0.75, x: (rng() * 2 - 1) * 0.9,
      y: (rng() * 2 - 1) * 0.6, r: 0.16, hp: 1, flap: rng() * 6, vx: 0, vy: 0, done: false,
    });
  }
  if (L.boss) objs.push({
    kind: 'warden', z: L.length * 0.55, x: 0.4, y: 0.3, r: 0.3, hp: 5, flap: 0, vx: 0, vy: 0, done: false,
  });
  for (let i = 0; i < L.rocks; i++) {
    objs.push({
      kind: 'rock', z: 600 + rng() * L.length * 0.8, x: (rng() * 2 - 1) * 0.95,
      y: -0.55 - rng() * 0.3, r: 0.3 + rng() * 0.18, seed: rng() * 10, done: false,
    });
  }
  for (let i = 0; i < 14; i++) {
    objs.push({
      kind: 'ember', z: 300 + rng() * L.length * 0.85, x: (rng() * 2 - 1) * 0.85,
      y: (rng() * 2 - 1) * 0.65, r: 0.13, done: false, bob: rng() * 6,
    });
  }
  s.objects = objs.sort((a, b) => b.z - a.z);
  s.stats.ringsTotal += L.rings;
  say(s, `${L.name} — ${L.sub}`, 4.5);
  return s;
}

function say(s, text, t = 2.6) { s.message = text; s.messageT = t; }
function burst(s, x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = s.rng() * Math.PI * 2, v = 0.15 + s.rng() * 0.5;
    s.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.7 + s.rng() * 0.5, color, r: 2 + s.rng() * 3 });
  }
}
const has = (s, id) => s.upgrades.includes(id);

export function fireFlare(s) {
  if (s.phase !== 'fly' && s.phase !== 'landing') return;
  if (s.flareCd > 0) return;
  s.flareCd = 4; s.stats.flares++; s.flash = 0.35;
  s.events.push('flare');
  const reach = has(s, 'flare') ? 620 : 340;
  for (const o of s.objects) {
    if (o.done || o.z > reach || o.z < -40) continue;
    if (o.kind === 'crow') {
      o.done = true; s.stats.crows++; s.score += 100;
      burst(s, o.x, o.y, '#ffd98a', 12); say(s, 'Flare! Crow scattered  +100');
    } else if (o.kind === 'warden') {
      o.hp--; o.x += o.x > s.plane.x ? 0.45 : -0.45; o.z += 260;
      burst(s, o.x, o.y, '#ffb36b', 22);
      if (o.hp <= 0) { o.done = true; s.score += 800; s.stats.crows++; say(s, 'The Gale Warden breaks away!  +800', 3.5); }
      else say(s, `Warden singed — ${o.hp} flare${o.hp === 1 ? '' : 's'} to drive it off`);
    }
  }
}

// input: {bank:-1..1, pitch:-1..1, throttle:-1..1, flare:bool}
export function step(s, input, dt) {
  if (s.paused || s.phase === 'title' || s.phase === 'upgrade' || s.phase === 'win' || s.phase === 'loss') return s;
  const p = s.plane, L = s.level;
  s.time += dt;
  if (s.messageT > 0) s.messageT -= dt;
  s.flareCd = Math.max(0, s.flareCd - dt);
  s.flash = Math.max(0, s.flash - dt);
  s.shake = Math.max(0, s.shake - dt * 2.2);
  if (input.flare) fireFlare(s);

  const agility = has(s, 'wings') ? 1.35 : 1;
  const targetBank = clamp(input.bank, -1, 1) * 52;
  p.bank += (targetBank - p.bank) * Math.min(1, dt * 4.2 * agility);
  const targetPitch = clamp(input.pitch, -1, 1);
  p.pitch += (targetPitch - p.pitch) * Math.min(1, dt * 3.6 * agility);
  p.throttle = clamp(p.throttle + clamp(input.throttle, -1, 1) * dt * 46, 0, 100);
  if (s.fuel <= 0) p.throttle = Math.max(0, p.throttle - dt * 30);

  const topSpeed = has(s, 'engine') ? 228 : 205;
  const cruise = 42 + (p.throttle / 100) * (topSpeed - 42);
  p.speed += (cruise - p.speed) * Math.min(1, dt * 0.55);
  p.speed -= p.pitch * dt * (has(s, 'engine') ? 9 : 13); // climbing bleeds speed
  p.speed = clamp(p.speed, 30, 245);
  p.prop += dt * (6 + p.throttle * 0.55);

  const stalled = p.speed < 58;
  s.stalled = stalled;
  const lift = stalled ? -0.55 : p.pitch * clamp(p.speed / 120, 0.4, 1.5);
  p.y = clamp(p.y + lift * dt * 0.62, -0.92, 0.92);
  p.vspeed = lift * 1450;
  p.alt = clamp(p.alt + p.vspeed * dt, 0, 5200);

  s.gust = L.wind * Math.sin(s.time * 0.55 + s.levelIndex * 2.1) * (0.6 + 0.4 * Math.sin(s.time * 1.7));
  p.x = clamp(p.x + (p.bank / 52) * dt * 1.02 * agility + s.gust * dt * 0.004, -1.05, 1.05);
  p.heading = ((p.heading + p.bank * dt * 0.55) % 360 + 360) % 360;

  s.fuel = Math.max(0, s.fuel - dt * (0.55 + p.throttle * 0.016));
  if (s.fuel <= 0 && s.phase === 'fly') say(s, 'Tank dry — glide for the strip!', 3);
  if (p.speed > 222) { s.shake = Math.max(s.shake, 0.35); damage(s, dt * 1.6, 'Airframe screaming — ease the throttle'); }
  if (stalled && s.warnCd <= 0) { s.events.push('warn'); s.warnCd = 1.2; }
  s.warnCd = Math.max(0, s.warnCd - dt);

  const advance = p.speed * dt * 1.55;
  s.dist += advance;
  for (const o of s.objects) {
    if (o.done) continue;
    o.z -= advance;
    if (o.kind === 'crow' || o.kind === 'warden') {
      // Enemy AI: lagged pursuit of the plane, warden adds a swoop weave.
      const hunt = o.kind === 'warden' ? 0.42 : 0.25;
      const weave = o.kind === 'warden' ? Math.sin(s.time * 2.2) * 0.35 : 0;
      o.vx += ((p.x + weave - o.x) * hunt - o.vx) * dt * 1.6;
      o.vy += ((p.y - o.y) * hunt - o.vy) * dt * 1.6;
      o.x += o.vx * dt * 2.4; o.y += o.vy * dt * 2.4; o.flap += dt * 11;
    }
    if (o.kind === 'ember' && has(s, 'magnet') && o.z < 260 && o.z > 0) {
      o.x += (p.x - o.x) * dt * 1.8; o.y += (p.y - o.y) * dt * 1.8;
    }
    if (o.z <= 0 && !o.passed) { o.passed = true; resolvePass(s, o); }
    if (o.z < -160) o.done = true;
  }
  for (const pt of s.particles) { pt.life -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy -= dt * 0.25; }
  s.particles = s.particles.filter((pt) => pt.life > 0);
  if (s.rng() < 0.75) {
    s.particles.push({ x: p.x + (s.rng() - 0.5) * 0.05, y: p.y - 0.16, vx: 0, vy: -0.12, life: 0.55, color: 'rgba(255,190,130,0.8)', r: 2.5 });
  }

  if (p.alt <= 130 && s.phase === 'fly') {
    damage(s, 14, 'Belly scrape on the rooftops!');
    p.alt = 420; p.y = Math.max(p.y, -0.2); s.shake = 1;
  }
  if (s.hull <= 0) return lose(s, 'The lanterns guttered out over ' + L.name + '.');

  if (s.phase === 'fly' && s.dist >= L.length) {
    s.phase = 'landing'; s.runwayZ = 1050; s.landingT = 0;
    say(s, 'Strip in sight — line up, slow to 70–110 kt, sink gently', 4.5);
    s.events.push('landing');
  } else if (s.phase === 'landing') {
    s.landingT += dt;
    s.runwayZ -= advance;
    if (p.alt <= 60 || s.runwayZ <= 0) touchdown(s);
  }
  return s;
}

function resolvePass(s, o) {
  const p = s.plane;
  const d = Math.hypot(o.x - p.x, (o.y - p.y) * 1.25);
  if (o.kind === 'ring') {
    if (d <= o.r) {
      s.combo++; s.bestCombo = Math.max(s.bestCombo, s.combo);
      const pts = 300 + (s.combo - 1) * 60;
      s.score += pts; s.stats.rings++;
      burst(s, o.x, o.y, '#ffd98a', 20);
      s.events.push('ring'); say(s, `Ring threaded  +${pts}${s.combo > 1 ? `   combo ×${s.combo}` : ''}`);
    } else {
      s.combo = 0; s.events.push('miss'); say(s, 'Ring missed — combo lost');
    }
    o.done = true;
  } else if (o.kind === 'ember') {
    if (d <= 0.3) {
      s.score += 50; s.stats.embers++; s.fuel = Math.min(s.maxFuel, s.fuel + 4);
      burst(s, o.x, o.y, '#ffb36b', 10); s.events.push('ember');
    }
    o.done = true;
  } else if (o.kind === 'crow' || o.kind === 'warden') {
    if (d <= o.r + 0.1) {
      damage(s, o.kind === 'warden' ? 20 : 10, o.kind === 'warden' ? 'The Warden raked your wing!' : 'Crow strike!');
      s.shake = 1; burst(s, p.x, p.y, '#e07856', 18); s.events.push('hit');
    }
    o.done = true;
  } else if (o.kind === 'rock') {
    if (d <= o.r * 0.8 && p.alt < 1500) {
      damage(s, 18, 'Clipped a spire!'); s.shake = 1; s.events.push('hit');
      p.y = Math.min(0.6, p.y + 0.35); p.alt += 260;
    }
    o.done = true;
  }
}

function damage(s, amount, why) {
  s.hull = Math.max(0, s.hull - amount);
  s.stats.damage += amount;
  if (amount >= 5) say(s, `${why}  Hull ${Math.round(s.hull)}%`, 3);
}

function touchdown(s) {
  const p = s.plane;
  const centred = Math.abs(p.x), sink = -p.vspeed;
  let grade, bonus, hurt = 0;
  if (centred > 0.62) { grade = 'OFF STRIP'; hurt = 30; bonus = 0; }
  else if (p.speed > 145 || sink > 1150) { grade = 'HARD ARRIVAL'; hurt = 24; bonus = 150; }
  else if (centred < 0.16 && p.speed >= 68 && p.speed <= 112 && sink < 620) { grade = 'GREASED IT'; bonus = 900; }
  else if (centred < 0.34 && p.speed <= 128) { grade = 'SMOOTH'; bonus = 550; }
  else { grade = 'BOUNCY'; hurt = 9; bonus = 280; }
  s.stats.landings.push(grade);
  s.score += bonus;
  if (hurt) damage(s, hurt, `Landing: ${grade}`);
  s.events.push(hurt >= 24 ? 'crash' : 'land');
  if (s.hull <= 0) return lose(s, `The ${grade.toLowerCase()} at ${s.level.name} was one too many.`);
  say(s, `${s.level.name} landing: ${grade}${bonus ? `  +${bonus}` : ''}`, 4);
  if (s.levelIndex >= LEVELS.length - 1) {
    s.phase = 'win';
    s.score += Math.round(s.hull) * 8 + Math.round(s.fuel) * 4;
  } else {
    const pool = UPGRADES.filter((u) => !s.upgrades.includes(u.id) || u.id === 'hull' || u.id === 'tank');
    s.draft = [];
    const copy = [...pool];
    while (s.draft.length < 3 && copy.length) {
      s.draft.push(copy.splice(Math.floor(s.rng() * copy.length), 1)[0]);
    }
    s.phase = 'upgrade';
  }
}

export function chooseUpgrade(s, i) {
  if (s.phase !== 'upgrade' || !s.draft[i]) return s;
  const u = s.draft[i];
  s.upgrades.push(u.id);
  if (u.id === 'tank') s.fuelBonus += 30;
  if (u.id === 'hull') { s.maxHull += 15; s.hull = Math.min(s.maxHull, s.hull + 45); }
  s.events.push('upgrade');
  startLevel(s, s.levelIndex + 1);
  say(s, `${u.name} fitted. ${s.level.name} ahead — ${s.level.sub}`, 4.5);
  return s;
}

function lose(s, why) {
  s.phase = 'loss'; s.lossReason = why; s.events.push('crash');
  return s;
}

export function gradeOf(s) {
  const ringRate = s.stats.ringsTotal ? s.stats.rings / s.stats.ringsTotal : 0;
  const score = s.score + ringRate * 2600 + s.hull * 6;
  if (s.phase !== 'win') return '—';
  return score > 15400 ? 'S' : score > 13300 ? 'A' : score > 10900 ? 'B' : 'C';
}
export const nextRing = (s) => s.objects.find((o) => o.kind === 'ring' && !o.done && o.z > 0) || null;
