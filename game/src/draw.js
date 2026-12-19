// Ember Run frame builder: the whole 1280x800 picture as a draw list of
// plain primitives, so the browser canvas and the screenshot renderer
// paint exactly the same code. Everything is procedural — no image files.
import { LEVELS } from './levels.js';
import { clamp, lerp } from './rng.js';
import { gradeOf, nextRing } from './engine.js';

export const W = 1280, H = 800;
const R = (x, y, w, h, fill, r = 0, stroke = null, lw = 2) => ({ t: 'rect', x, y, w, h, fill, r, stroke, lw });
const C = (x, y, r, fill, stroke = null, lw = 2) => ({ t: 'circle', x, y, r, fill, stroke, lw });
const E = (x, y, rx, ry, fill, stroke = null, lw = 2) => ({ t: 'ellipse', x, y, rx, ry, fill, stroke, lw });
const L = (x1, y1, x2, y2, color, lw = 2) => ({ t: 'line', x1, y1, x2, y2, color, lw });
const P = (pts, fill, stroke = null, lw = 2) => ({ t: 'poly', pts, fill, stroke, lw });
const A = (x, y, r, a1, a2, color, lw = 3) => ({ t: 'arc', x, y, r, a1, a2, color, lw });
const T = (s, x, y, size, color, align = 'left', bold = false) => ({ t: 'text', s: String(s), x, y, size, color, align, bold });
const hash = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

export function buildDrawList(s) {
  const out = [];
  const p = s.plane, Lv = s.level;
  const shakeX = s.shake > 0 ? Math.sin(s.time * 47) * 7 * s.shake : 0;
  const shakeY = s.shake > 0 ? Math.cos(s.time * 39) * 5 * s.shake : 0;
  drawSky(out, s);
  drawTerrain(out, s, shakeX, shakeY);
  if (s.phase === 'landing' || (s.phase === 'fly' && s.dist > Lv.length - 500)) drawRunway(out, s);
  drawObjects(out, s);
  drawParticles(out, s);
  drawPlane(out, s, shakeX, shakeY);
  if (Lv.rain) drawRain(out, s);
  if (s.flash > 0) out.push(R(0, 0, W, H, `rgba(255,220,150,${(s.flash * 0.55).toFixed(3)})`));
  drawHud(out, s);
  if (s.phase === 'title') drawTitle(out, s);
  if (s.phase === 'upgrade') drawUpgrade(out, s);
  if (s.phase === 'win' || s.phase === 'loss') drawSettlement(out, s);
  if (s.paused) {
    out.push(R(0, 0, W, H, 'rgba(10,14,30,0.55)'));
    out.push(T('PAUSED', 640, 390, 54, '#ffe9c4', 'center', true));
    out.push(T('P resume   ·   R new route   ·   M mute', 640, 435, 20, '#cfe0ee', 'center'));
  }
  return out;
}

function drawSky(out, s) {
  const Lv = s.level, bands = Lv.sky;
  for (let i = 0; i < 24; i++) {
    const t = i / 23, seg = Math.min(2, Math.floor(t * 3)), f = t * 3 - seg;
    out.push(R(0, i * 19, W, 20, mix(bands[seg], bands[seg + 1], f)));
  }
  if (Lv.night > 0.2) {
    for (let i = 0; i < 130; i++) {
      const x = hash(i * 3 + s.levelIndex) * W, y = hash(i * 7) * 330;
      out.push(C(x, y, hash(i) > 0.85 ? 2 : 1.2, `rgba(255,244,214,${0.35 + hash(i * 5) * 0.6 * Lv.night})`));
    }
  }
  const sunX = 930 - s.plane.x * 40, sunY = Lv.sunY - s.plane.y * 22;
  out.push(C(sunX, sunY, 74, 'rgba(255,190,120,0.16)'));
  out.push(C(sunX, sunY, 46, 'rgba(255,205,140,0.24)'));
  out.push(C(sunX, sunY, Lv.night > 0.8 ? 30 : 36, Lv.sun));
  if (Lv.night > 0.8) out.push(C(sunX + 16, sunY - 8, 30, Lv.sky[1]));
  // Clouds drift with distance and bank.
  for (let i = 0; i < 16; i++) {
    const speed = 6 + hash(i * 11) * 14;
    const x = ((hash(i * 13 + s.levelIndex * 40) * 1500 - s.dist * speed * 0.02 - s.plane.x * 60) % 1500 + 1500) % 1500 - 110;
    const y = 60 + hash(i * 17) * 300 - s.plane.y * 26;
    const sc = 0.6 + hash(i * 19) * 1.15;
    out.push(E(x, y, 74 * sc, 17 * sc, Lv.cloud));
    out.push(E(x - 42 * sc, y + 7 * sc, 48 * sc, 13 * sc, Lv.cloud));
    out.push(E(x + 46 * sc, y + 6 * sc, 54 * sc, 14 * sc, Lv.cloud));
    out.push(E(x + 4 * sc, y - 11 * sc, 44 * sc, 15 * sc, Lv.cloud));
  }
}

function horizonY(s) { return 408 - s.plane.y * 34; }

function drawTerrain(out, s, shakeX, shakeY) {
  const Lv = s.level, p = s.plane, hy = horizonY(s) + shakeY;
  const tilt = clamp(p.bank, -52, 52) * 1.05;
  // Far mountain / island silhouette, two parallax ridges.
  for (const [amp, col, par, base] of [[86, Lv.rock, 0.012, 6], [54, Lv.land, 0.03, 2]]) {
    const pts = [[-40, hy - tilt + base]];
    for (let x = -40; x <= W + 40; x += 80) {
      const n = hash(Math.floor((x + s.dist * par) / 80) + s.levelIndex * 91 + amp);
      const peak = 18 + n * amp + (Lv.boss && x > 760 && x < 1080 ? 95 : 0);
      pts.push([x + shakeX, hy + (x - 640) * tilt / 640 - peak + base]);
    }
    pts.push([W + 40, hy + tilt + base], [W + 40, hy + 60], [-40, hy + 60]);
    out.push(P(pts, col));
    if (Lv.boss && amp === 86) { // snow cap on Ember Peak
      out.push(P([[852, hy - 150], [922, hy - 196], [992, hy - 148], [952, hy - 158], [922, hy - 140], [892, hy - 160]], '#f6e8da'));
      out.push(C(922, hy - 202, 7, '#ffb36b'));
      out.push(C(922, hy - 202, 15, 'rgba(255,150,80,0.35)'));
    }
  }
  // Ground / sea plane with perspective bands rushing underneath.
  out.push(P([[-40, hy - tilt], [W + 40, hy + tilt], [W + 40, H], [-40, H]], Lv.sea));
  for (let i = 0; i < 15; i++) {
    const t0 = Math.pow(i / 15, 1.7), t1 = Math.pow((i + 1) / 15, 1.7);
    const y0 = lerp(hy, H + 30, t0), y1 = lerp(hy, H + 30, t1);
    const moving = Math.floor(s.dist / 130 + i) % 2 === 0;
    if (moving) out.push(P([[-40, y0 - tilt * (1 - t0)], [W + 40, y0 + tilt * (1 - t0)], [W + 40, y1], [-40, y1]], 'rgba(255,255,255,0.07)'));
  }
  // Converging field / channel lines.
  const vx = 640 - p.x * 130;
  for (let i = -6; i <= 6; i++) {
    out.push(L(vx + i * 26, hy + 4, 640 + i * 235 - p.x * 260, H, 'rgba(255,240,210,0.05)', 2));
  }
  // Islands / rooftops / reef teeth scattered on the plane.
  for (let i = 0; i < 22; i++) {
    const seg = Math.floor(s.dist / 240) + i;
    const z = ((i * 240 - (s.dist % 240)) % 5200 + 5200) % 5200;
    const sf = 150 / (z + 170);
    if (sf < 0.035) continue;
    const side = hash(seg * 3 + s.levelIndex) > 0.5 ? 1 : -1;
    const wx = side * (0.55 + hash(seg * 5) * 0.85);
    const x = lerp(vx, 640 + wx * 620, sf) + shakeX;
    const y = lerp(hy + 6, 760, sf);
    const wdt = 270 * sf + 10, hgt = 66 * sf + 4;
    out.push(E(x, y + 3, wdt * 1.08, Math.max(3, hgt * 0.22), 'rgba(255,240,210,0.20)'));
    out.push(P([[x - wdt, y], [x - wdt * 0.45, y - hgt], [x + wdt * 0.2, y - hgt * 1.25], [x + wdt, y]], Lv.land));
    out.push(P([[x - wdt * 0.45, y - hgt], [x + wdt * 0.2, y - hgt * 1.25], [x + wdt * 0.55, y]], Lv.landHi));
    if (Lv.lanterns && sf > 0.09) {
      for (let j = 0; j < 5; j++) out.push(C(x - wdt * 0.6 + j * wdt * 0.3, y - hgt * 0.55 - Math.sin(j * 1.4) * 4, 3.4, j % 2 ? '#ffb36b' : '#ffd98a'));
    }
    if (s.levelIndex === 0 && sf > 0.12 && i % 5 === 0) { // harbour crane + lighthouse
      out.push(L(x, y - hgt, x, y - hgt - 52 * sf - 8, '#2e2a44', 4));
      out.push(L(x, y - hgt - 52 * sf - 8, x + 58 * sf + 10, y - hgt - 46 * sf - 8, '#2e2a44', 3));
      out.push(C(x, y - hgt - 56 * sf - 10, 4, '#ffd98a'));
    }
  }
  if (Lv.canyon) { // canyon walls close in on both sides
    for (const side of [-1, 1]) {
      const bx = side < 0 ? 0 : W;
      out.push(P([[bx, 250], [bx + side * -1 * -210, 470], [bx + side * -1 * -120, H], [bx, H]], Lv.rock));
      out.push(P([[bx, 330], [bx - side * 150, 520], [bx - side * 80, H], [bx, H]], Lv.landHi));
      for (let i = 0; i < 5; i++) {
        const y = 360 + i * 82 + ((s.dist * 0.4) % 82);
        out.push(L(bx, y, bx - side * (120 - i * 12), y + 34, 'rgba(70,38,28,0.45)', 5));
      }
    }
  }
  out.push(R(0, hy - 70, W, 130, Lv.fog));
}

function project(s, o) {
  const p = s.plane, sf = 165 / (Math.max(-60, o.z) + 175);
  return {
    sf,
    x: lerp(640 - p.x * 72, 640 + o.x * 268, Math.min(1, sf)),
    y: lerp(horizonY(s) - 8, 458 - o.y * 152, Math.min(1, sf)),
  };
}

function drawRunway(out, s) {
  const p = s.plane;
  const near = s.phase === 'landing' ? clamp(1 - s.runwayZ / 1050, 0.12, 1) : 0.1;
  const cxFar = 640 - p.x * 90, cxNear = 640 - p.x * 330;
  const yFar = horizonY(s) + 26, yNear = lerp(560, 806, near);
  const wFar = 26 + near * 30, wNear = 120 + near * 330;
  out.push(P([[cxFar - wFar, yFar], [cxFar + wFar, yFar], [cxNear + wNear, yNear], [cxNear - wNear, yNear]], '#2c3140'));
  out.push(P([[cxFar - wFar, yFar], [cxFar - wFar + 7, yFar], [cxNear - wNear + 16, yNear], [cxNear - wNear, yNear]], '#e8e2d2'));
  out.push(P([[cxFar + wFar - 7, yFar], [cxFar + wFar, yFar], [cxNear + wNear, yNear], [cxNear + wNear - 16, yNear]], '#e8e2d2'));
  for (let i = 0; i < 7; i++) { // centreline dashes + threshold bars
    const t = i / 7, y = lerp(yFar + 8, yNear - 24, Math.pow(t, 1.5));
    const cx = lerp(cxFar, cxNear, t), wdt = lerp(3, 15, t), len = lerp(5, 44, t);
    out.push(R(cx - wdt / 2, y, wdt, len, '#f4ead2'));
  }
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    out.push(R(cxNear + i * wNear * 0.22 - 7, yNear - 58 * near - 8, 14, 44 * near + 8, '#f4ead2'));
  }
  for (let i = 0; i <= 8; i++) { // edge lights
    const t = i / 8, y = lerp(yFar, yNear, Math.pow(t, 1.45));
    const cx = lerp(cxFar, cxNear, t), wdt = lerp(wFar, wNear, t);
    out.push(C(cx - wdt - 9, y, 3 + t * 4, '#ffd98a'));
    out.push(C(cx + wdt + 9, y, 3 + t * 4, '#ffd98a'));
  }
  // PAPI glide lights: two white, two red means on the glide path.
  const onGlide = Math.abs(p.vspeed + 520) < 380;
  for (let i = 0; i < 4; i++) {
    out.push(C(cxFar - wFar - 34 + i * 15, yFar + 16, 5, i < 2 ? '#ffffff' : (onGlide ? '#ff5a4e' : '#ffffff')));
  }
  out.push(T('RUNWAY 27', cxFar - wFar - 96, yFar + 4, 17, '#ffe9c4', 'center', true));
}

function drawObjects(out, s) {
  const objs = [...s.objects].filter((o) => !o.done && o.z > -70 && o.z < 2400).sort((a, b) => b.z - a.z);
  const ring = nextRing(s);
  if (ring && s.phase === 'fly') { // guide line to the next ring
    const q = project(s, ring), px = 640 + s.plane.x * 252, py = 458 - s.plane.y * 148;
    for (let i = 1; i < 7; i++) {
      const t = i / 9;
      out.push(C(lerp(px, q.x, t), lerp(py - 30, q.y, t) - Math.sin(t * Math.PI) * 26, 3, 'rgba(255,217,138,0.65)'));
    }
  }
  for (const o of objs) {
    const q = project(s, o);
    if (o.kind === 'ring') {
      const r = Math.max(7, o.r * 900 * q.sf);
      const isNext = o === ring;
      out.push(C(q.x, q.y, r + 9, isNext ? 'rgba(255,190,90,0.16)' : 'rgba(255,190,90,0.06)'));
      out.push(C(q.x, q.y, r * 0.94, 'rgba(18,28,54,0.20)'));
      out.push(C(q.x, q.y, r, null, isNext ? '#ffd98a' : 'rgba(255,205,130,0.75)', Math.max(2.5, r * 0.075)));
      out.push(C(q.x, q.y, r * 0.86, null, 'rgba(255,150,80,0.55)', Math.max(1.5, r * 0.035)));
      for (let i = 0; i < 10; i++) {
        const a = o.spin + s.time * 0.7 + i * Math.PI / 5;
        out.push(C(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r, Math.max(1.6, r * 0.045), i % 2 ? '#ffb36b' : '#fff0c8'));
      }
      if (isNext) out.push(T(`${Math.max(0, Math.round(o.z))} m`, q.x, q.y - r - 14, 17, '#ffe9c4', 'center', true));
    } else if (o.kind === 'ember') {
      const bob = Math.sin(s.time * 3 + o.bob) * 5 * q.sf;
      const r = Math.max(2.5, 17 * q.sf);
      out.push(C(q.x, q.y + bob, r * 2.1, 'rgba(255,160,80,0.22)'));
      out.push(C(q.x, q.y + bob, r, '#ffb36b'));
      out.push(C(q.x - r * 0.3, q.y + bob - r * 0.3, r * 0.42, '#fff0c8'));
    } else if (o.kind === 'rock') {
      const wdt = Math.max(10, o.r * 620 * q.sf), hgt = wdt * 1.5;
      const base = q.y + hgt * 0.55;
      out.push(P([[q.x - wdt, base], [q.x - wdt * 0.4, q.y - hgt * 0.4], [q.x + wdt * 0.08, q.y - hgt], [q.x + wdt * 0.55, q.y - hgt * 0.25], [q.x + wdt, base]], s.level.rock));
      out.push(P([[q.x + wdt * 0.08, q.y - hgt], [q.x + wdt * 0.55, q.y - hgt * 0.25], [q.x + wdt, base], [q.x + wdt * 0.2, base]], s.level.landHi));
      out.push(C(q.x + wdt * 0.08, q.y - hgt, Math.max(2, wdt * 0.05), '#ffd98a'));
    } else if (o.kind === 'crow' || o.kind === 'warden') {
      drawCrow(out, s, o, q);
    }
  }
}

function drawCrow(out, s, o, q) {
  const boss = o.kind === 'warden';
  const sc = Math.max(0.16, q.sf * (boss ? 2.5 : 1.95));
  const flap = Math.sin(o.flap) * 26 * sc;
  const body = boss ? '#3a2440' : '#232838', wing = boss ? '#5e2d52' : '#39435c';
  out.push(P([[q.x, q.y], [q.x - 74 * sc, q.y - 20 * sc - flap], [q.x - 88 * sc, q.y + 2 * sc - flap], [q.x - 30 * sc, q.y + 12 * sc]], wing));
  out.push(P([[q.x, q.y], [q.x + 74 * sc, q.y - 20 * sc - flap], [q.x + 88 * sc, q.y + 2 * sc - flap], [q.x + 30 * sc, q.y + 12 * sc]], wing));
  out.push(E(q.x, q.y + 6 * sc, 26 * sc, 17 * sc, body));
  out.push(C(q.x, q.y - 12 * sc, 14 * sc, body));
  out.push(P([[q.x - 6 * sc, q.y - 10 * sc], [q.x + 6 * sc, q.y - 10 * sc], [q.x, q.y + 4 * sc]], '#f2a541'));
  out.push(C(q.x - 6 * sc, q.y - 15 * sc, 2.6 * sc, '#ff6a55'));
  out.push(C(q.x + 6 * sc, q.y - 15 * sc, 2.6 * sc, '#ff6a55'));
  if (boss) {
    for (let i = -2; i <= 2; i++) {
      out.push(L(q.x + i * 8 * sc, q.y - 24 * sc, q.x + i * 13 * sc, q.y - 44 * sc, '#ffb36b', 3.4 * sc));
      out.push(C(q.x + i * 13 * sc, q.y - 46 * sc, 3.6 * sc, '#ffd98a'));
    }
    for (let i = 0; i < 5; i++) out.push(C(q.x - 34 + i * 17, q.y - 62 * sc - 12, 5, i < o.hp ? '#ffb36b' : 'rgba(255,255,255,0.25)'));
    out.push(T('GALE WARDEN', q.x, q.y - 62 * sc - 28, 16, '#ffd98a', 'center', true));
  }
}

function drawParticles(out, s) {
  for (const pt of s.particles) {
    const x = 640 + pt.x * 268, y = 458 - pt.y * 152;
    out.push(C(x, y, pt.r, pt.color));
  }
}

function drawPlane(out, s, shakeX, shakeY) {
  // Chase view from behind and above: nose and propeller far ahead at the
  // top, wings mid-frame, tailplane nearest the camera at the bottom.
  const p = s.plane;
  const px = 640 + p.x * 252 + shakeX, py = 462 - p.y * 148 + shakeY;
  const lift = Math.sin(p.bank * Math.PI / 180);
  const wl = { x: px - 252, y: py + 34 - lift * 104 }, wr = { x: px + 252, y: py + 34 + lift * 104 };
  out.push(E(px + 34, Math.min(742, py + 272), 158, 17, 'rgba(10,18,34,0.28)'));
  // Propeller blur + blades at the far nose.
  const noseY = py - 84;
  out.push(E(px, noseY, 78, 13, `rgba(240,235,220,${(0.2 + p.throttle / 300).toFixed(3)})`));
  out.push(L(px - Math.cos(p.prop) * 74, noseY - Math.sin(p.prop) * 10, px + Math.cos(p.prop) * 74, noseY + Math.sin(p.prop) * 10, 'rgba(90,60,44,0.8)', 7));
  // Main wings, swept slightly back, cream stripes, lantern tips.
  out.push(P([[px - 20, py - 16], [wl.x, wl.y], [wl.x + 22, wl.y + 34], [px - 26, py + 34]], '#c2513f'));
  out.push(P([[px + 20, py - 16], [wr.x, wr.y], [wr.x - 22, wr.y + 34], [px + 26, py + 34]], '#c2513f'));
  out.push(P([[px - 20, py - 16], [wl.x, wl.y], [wl.x + 10, wl.y + 14], [px - 22, py + 2]], '#d96a4a'));
  out.push(P([[px + 20, py - 16], [wr.x, wr.y], [wr.x - 10, wr.y + 14], [px + 22, py + 2]], '#d96a4a'));
  for (const [tip, dir] of [[wl, 1], [wr, -1]]) {
    for (let i = 1; i <= 3; i++) {
      const tt = i / 4, x = lerp(tip.x, px, tt), y = lerp(tip.y + 12, py + 8, tt);
      out.push(L(x, y - 8, x + dir * 9, y + 16, '#f4ead2', 7));
    }
    out.push(C(tip.x + dir * 4, tip.y + 26, 16, 'rgba(255,180,90,0.35)'));
    out.push(E(tip.x + dir * 4, tip.y + 26, 9, 12, dir > 0 ? '#ff8a5c' : '#ffd98a'));
    out.push(L(tip.x + dir * 4, tip.y + 12, tip.x + dir * 4, tip.y + 38, '#7a3d2e', 2));
  }
  // Fuselage tapering from tail (near) to nose (far), spine stripe.
  out.push(P([[px - 13, noseY + 6], [px + 13, noseY + 6], [px + 30, py + 96], [px - 30, py + 96]], '#e8e2d2'));
  out.push(P([[px - 7, noseY + 8], [px + 7, noseY + 8], [px + 15, py + 96], [px - 15, py + 96]], '#f6efe0'));
  out.push(E(px, noseY + 8, 15, 12, '#b84a3c'));
  out.push(C(px, noseY, 7, '#5b3a2e'));
  // Canopy with the pilot, exhaust stubs glowing with throttle.
  out.push(E(px, py - 34, 19, 34, '#274a63'));
  out.push(E(px - 6, py - 46, 8, 19, 'rgba(190,225,245,0.8)'));
  out.push(C(px, py - 22, 9, '#5b3a2e'));
  out.push(E(px - 24, py + 30, 7, 5 + p.throttle * 0.1, 'rgba(255,160,80,0.8)'));
  out.push(E(px + 24, py + 30, 7, 5 + p.throttle * 0.1, 'rgba(255,160,80,0.8)'));
  // Tailplane nearest the camera + tall fin with the route mark.
  out.push(P([[px - 104, py + 84 - lift * 34], [px + 104, py + 84 + lift * 34], [px + 72, py + 110 + lift * 22], [px - 72, py + 110 - lift * 22]], '#b84a3c'));
  out.push(L(px - 78, py + 90 - lift * 27, px - 52, py + 104 - lift * 18, '#f4ead2', 6));
  out.push(L(px + 78, py + 90 + lift * 27, px + 52, py + 104 + lift * 18, '#f4ead2', 6));
  out.push(P([[px - 6, py + 30], [px + 16, py + 58], [px + 10, py + 104], [px - 10, py + 104]], '#8f362c'));
  out.push(P([[px - 6, py + 30], [px + 16, py + 58], [px + 4, py + 66], [px - 8, py + 52]], '#d96a4a'));
  out.push(C(px + 1, py + 82, 10, '#ffd98a'));
  out.push(T('ER', px + 1, py + 87, 12, '#7a3d2e', 'center', true));
}

function drawRain(out, s) {
  for (let i = 0; i < 90; i++) {
    const x = (hash(i * 3) * 1400 - s.time * 260) % 1400;
    const y = (hash(i * 7) * 900 + s.time * 640) % 900 - 50;
    out.push(L(x, y, x - 9, y + 26, 'rgba(200,220,235,0.55)', 2));
  }
}

function gauge(out, x, y, r, label, value, frac, color) {
  out.push(C(x, y, r, '#17233a', '#d9c9a8', 3));
  for (let i = 0; i <= 6; i++) {
    const a = Math.PI * 0.75 + i * Math.PI * 1.5 / 6;
    out.push(L(x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9), x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3), '#cfe0ee', 2));
  }
  const a = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  out.push(L(x, y, x + Math.cos(a) * (r - 12), y + Math.sin(a) * (r - 12), color, 4));
  out.push(C(x, y, 5, '#d9c9a8'));
  out.push(T(label, x, y + r + 17, 12, '#9fb6c9', 'center', true));
  out.push(T(value, x, y + 20, 17, '#ffe9c4', 'center', true));
}

function drawHud(out, s) {
  const p = s.plane, Lv = s.level;
  // Top bar: sortie, ring progress, score.
  out.push(R(0, 0, W, 54, 'rgba(13,20,38,0.82)'));
  out.push(T(`SORTIE ${s.levelIndex + 1}/5 · ${Lv.name.toUpperCase()}`, 22, 35, 20, '#ffe9c4', 'left', true));
  const ringsDone = s.objects.filter((o) => o.kind === 'ring' && o.passed).length;
  for (let i = 0; i < Lv.rings; i++) {
    out.push(C(468 + i * 30, 27, 10, null, i < ringsDone ? '#ffd98a' : 'rgba(255,255,255,0.4)', 3.4));
  }
  out.push(T(`SCORE ${s.score}`, 1256, 35, 21, '#ffe9c4', 'right', true));
  if (s.combo > 1) out.push(T(`COMBO ×${s.combo}`, 1256, 76, 18, '#ffb36b', 'right', true));
  // Compass tape (hidden on the title screen, panels sit there).
  if (s.phase !== 'title') {
  out.push(R(490, 62, 300, 36, 'rgba(13,20,38,0.72)', 8, 'rgba(217,201,168,0.6)', 2));
  const dirs = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let hdg = 0; hdg < 360; hdg += 5) {
    let rel = hdg - p.heading;
    if (rel > 180) rel -= 360; if (rel < -180) rel += 360;
    const x = 640 + rel * 2.2;
    if (x < 504 || x > 776) continue;
    out.push(L(x, 90, x, hdg % 10 === 0 ? 98 : 94, '#cfe0ee', 2));
    if (dirs[hdg]) out.push(T(dirs[hdg], x, 86, 14, '#ffd98a', 'center', true));
    else if (hdg % 20 === 0 && ![45,135,225,315].some((d) => Math.abs(hdg - d) <= 20)) out.push(T(String(hdg / 10), x, 86, 13, '#cfe0ee', 'center'));
  }
  out.push(P([[640, 100], [632, 112], [648, 112]], '#ffb36b'));
  out.push(T(`${String(Math.round(p.heading)).padStart(3, '0')}°`, 640, 130, 17, '#ffe9c4', 'center', true));
  }
  // Altitude and speed tapes.
  if (s.phase !== 'title') {
  tape(out, 18, 'ALT', Math.round(p.alt), 'ft', p.alt / 5200, '#8fd0a8');
  tape(out, 1172, 'SPD', Math.round(p.speed), 'kt', p.speed / 245, p.speed < 58 ? '#ff6a55' : '#ffd98a');
  }
  // Bottom instrument panel.
  out.push(R(238, 648, 804, 140, 'rgba(16,24,42,0.9)', 18, 'rgba(217,201,168,0.75)', 2.5));
  gauge(out, 330, 710, 52, 'THROTTLE', `${Math.round(p.throttle)}%`, p.throttle / 100, '#ffb36b');
  gauge(out, 462, 710, 52, 'FUEL', `${Math.round(s.fuel)}`, s.fuel / Math.max(1, s.maxFuel), s.fuel < 18 ? '#ff6a55' : '#8fd0a8');
  gauge(out, 594, 710, 52, 'HULL', `${Math.round(s.hull)}%`, s.hull / s.maxHull, s.hull < 32 ? '#ff6a55' : '#8fd0a8');
  // Artificial horizon.
  out.push(C(726, 710, 52, '#17233a', '#d9c9a8', 3));
  const tilt = clamp(p.bank, -52, 52) * 0.62, pitchOff = clamp(p.pitch, -1, 1) * 20;
  out.push(P([[726 - 46, 710 + pitchOff - tilt], [726 + 46, 710 + pitchOff + tilt], [726 + 40, 750], [726 - 40, 750]], '#7a4a3c'));
  out.push(L(726 - 46, 710 + pitchOff - tilt, 726 + 46, 710 + pitchOff + tilt, '#ffe9c4', 3));
  out.push(L(700, 710, 716, 710, '#ffd98a', 4)); out.push(L(736, 710, 752, 710, '#ffd98a', 4));
  out.push(C(726, 710, 4, '#ffd98a'));
  out.push(T('ATTITUDE', 726, 779, 12, '#9fb6c9', 'center', true));
  gauge(out, 858, 710, 52, 'VERT SPD', `${p.vspeed >= 0 ? '+' : ''}${Math.round(p.vspeed)}`, (p.vspeed + 1600) / 3200, '#cfe0ee');
  // Wind + flare readouts.
  out.push(T('WIND', 968, 682, 14, '#9fb6c9', 'center', true));
  const gust = Math.round(s.gust || 0);
  out.push(T(`${gust === 0 ? 'CALM' : (gust > 0 ? '→ ' : '← ') + Math.abs(gust) + ' kt'}`, 968, 712, 21, Math.abs(gust) > 13 ? '#ffb36b' : '#ffe9c4', 'center', true));
  out.push(T('FLARE [SPACE]', 968, 744, 13, '#9fb6c9', 'center', true));
  out.push(R(912, 752, 112, 12, 'rgba(255,255,255,0.16)', 6));
  out.push(R(912, 752, 112 * (1 - s.flareCd / 4), 12, s.flareCd <= 0 ? '#ffd98a' : '#8a7a5c', 6));
  // Objective / phase banner + transient message.
  const objective = s.phase === 'landing'
    ? `LANDING — strip ${Math.max(0, Math.round(s.runwayZ))} m · centre up, 70–110 kt`
    : s.phase === 'fly' ? `Thread ${Lv.rings} rings, then land at ${Lv.name}` : '';
  if (objective) {
    out.push(R(390, 140, 500, 34, 'rgba(13,20,38,0.62)', 17));
    out.push(T(objective, 640, 163, 17, '#ffe9c4', 'center', true));
  }
  if (s.messageT > 0 && s.phase !== 'title') {
    out.push(R(290, 598, 700, 38, 'rgba(13,20,38,0.72)', 19));
    out.push(T(s.message, 640, 624, 18, '#fff0c8', 'center', true));
  }
  if (s.stalled && (s.phase === 'fly' || s.phase === 'landing')) {
    out.push(R(520, 196, 240, 44, 'rgba(150,30,24,0.88)', 10));
    out.push(T('⚠ STALL — nose down, add power', 640, 225, 18, '#ffffff', 'center', true));
  } else if (s.fuel < 16 && s.phase === 'fly') {
    out.push(R(545, 196, 190, 40, 'rgba(150,90,24,0.88)', 10));
    out.push(T('LOW FUEL', 640, 223, 19, '#ffffff', 'center', true));
  }
  // Route progress strip.
  out.push(R(24, 612, 190, 10, 'rgba(255,255,255,0.2)', 5));
  out.push(R(24, 612, 190 * clamp(s.dist / Lv.length, 0, 1), 10, '#ffd98a', 5));
  out.push(T(s.phase === 'landing' ? 'ON FINAL' : 'ROUTE', 24, 604, 13, '#ffe9c4', 'left', true));
  if (s.upgrades.length) out.push(T('Fitted: ' + s.upgrades.join(' · '), 24, 646, 14, 'rgba(255,240,200,0.85)'));
}

function tape(out, x, label, value, unit, frac, color) {
  out.push(R(x, 250, 90, 300, 'rgba(13,20,38,0.66)', 12, 'rgba(217,201,168,0.55)', 2));
  out.push(T(label, x + 45, 284, 16, '#9fb6c9', 'center', true));
  out.push(T(String(value), x + 45, 326, 27, '#ffe9c4', 'center', true));
  out.push(T(unit, x + 45, 350, 15, '#9fb6c9', 'center'));
  for (let i = 0; i <= 8; i++) {
    const y = 532 - i * 20;
    out.push(L(x + 14, y, x + (i % 2 ? 34 : 46), y, 'rgba(207,224,238,0.7)', 2));
  }
  const y = 532 - clamp(frac, 0, 1) * 160;
  out.push(P([[x + 52, y], [x + 86, y - 15], [x + 86, y + 15]], color));
}

function drawTitle(out, s) {
  out.push(R(44, 84, 560, 252, 'rgba(13,20,38,0.78)', 20, 'rgba(255,217,138,0.7)', 2.5));
  out.push(T('EMBER RUN', 76, 158, 62, '#ffd98a', 'left', true));
  out.push(T('Five sorties. One lantern-lit plane.', 78, 196, 22, '#ffe9c4'));
  out.push(T('Thread the gold rings, flare the storm crows,', 78, 232, 19, '#cfe0ee'));
  out.push(T('mind stall, fuel and hull — then land it home.', 78, 258, 19, '#cfe0ee'));
  out.push(R(76, 278, 300, 42, '#c2513f', 21));
  out.push(T('▶  ENTER — TAKE OFF', 226, 307, 20, '#ffffff', 'center', true));
  out.push(R(876, 84, 360, 252, 'rgba(13,20,38,0.72)', 20, 'rgba(217,201,168,0.55)', 2));
  out.push(T('THE ROUTE', 1056, 122, 19, '#ffd98a', 'center', true));
  LEVELS.forEach((Lv, i) => {
    out.push(C(916, 156 + i * 36, 11, null, '#ffd98a', 3));
    out.push(T(String(i + 1), 916, 162 + i * 36, 14, '#ffe9c4', 'center', true));
    out.push(T(Lv.name, 940, 163 + i * 36, 18, '#ffe9c4', 'left', true));
    out.push(T(`${Lv.rings} rings`, 1212, 163 + i * 36, 15, '#9fb6c9', 'right'));
  });
  out.push(R(44, 356, 430, 128, 'rgba(13,20,38,0.66)', 16));
  out.push(T('←→ / A D  bank        ↑↓ / W S  pitch', 68, 392, 18, '#cfe0ee'));
  out.push(T('SHIFT / CTRL  throttle   SPACE  flare', 68, 422, 18, '#cfe0ee'));
  out.push(T('Mouse steers too · P pause · M mute · R restart', 68, 452, 16, '#9fb6c9'));
}

function drawUpgrade(out, s) {
  out.push(R(0, 54, W, H - 54, 'rgba(10,14,30,0.58)'));
  out.push(T(`${s.level.name.toUpperCase()} — LANDED`, 640, 150, 40, '#ffd98a', 'center', true));
  out.push(T('The ground crew offers one fitting before the next sortie. Press 1, 2 or 3.', 640, 190, 20, '#ffe9c4', 'center'));
  s.draft.forEach((u, i) => {
    const x = 190 + i * 310;
    out.push(R(x, 240, 280, 300, 'rgba(20,30,52,0.96)', 20, '#ffd98a', 3));
    out.push(C(x + 140, 330, 46, '#c2513f', '#ffd98a', 3));
    out.push(T(u.icon, x + 140, 342, 24, '#ffffff', 'center', true));
    out.push(T(u.name, x + 140, 424, 24, '#ffe9c4', 'center', true));
    wrapText(out, u.text, x + 140, 462, 19, '#cfe0ee', 24);
    out.push(R(x + 95, 496, 90, 34, '#ffd98a', 17));
    out.push(T(`KEY ${i + 1}`, x + 140, 520, 17, '#3a2a1a', 'center', true));
  });
  out.push(T(`Hull ${Math.round(s.hull)}% · Score ${s.score} · Next: ${LEVELS[s.levelIndex + 1].name}`, 640, 606, 20, '#ffe9c4', 'center', true));
}

function wrapText(out, text, cx, y, size, color, maxChars) {
  const words = text.split(' '); let line = '', yy = y;
  for (const w of words) {
    if ((line + ' ' + w).trim().length > maxChars) { out.push(T(line.trim(), cx, yy, size, color, 'center')); yy += size + 6; line = w; }
    else line += ' ' + w;
  }
  if (line.trim()) out.push(T(line.trim(), cx, yy, size, color, 'center'));
}

function drawSettlement(out, s) {
  const win = s.phase === 'win';
  out.push(R(0, 54, W, H - 54, 'rgba(10,14,30,0.55)'));
  out.push(R(340, 118, 600, 520, 'rgba(16,24,42,0.96)', 24, win ? '#ffd98a' : '#e07856', 3));
  out.push(T(win ? 'THE LAST FIRE IS LIT' : 'DOWN IN THE DUSK', 640, 188, 40, win ? '#ffd98a' : '#ffb09a', 'center', true));
  if (win) {
    out.push(C(640, 282, 58, '#c2513f', '#ffd98a', 4));
    out.push(T(gradeOf(s), 640, 306, 66, '#ffffff', 'center', true));
    out.push(T('ROUTE GRADE', 640, 362, 16, '#9fb6c9', 'center', true));
  } else {
    wrapText(out, s.lossReason || 'The route ends here.', 640, 252, 21, '#ffe9c4', 44);
    out.push(T(`Reached sortie ${s.levelIndex + 1} of 5 — ${s.level.name}`, 640, 330, 20, '#cfe0ee', 'center'));
  }
  const rows = [
    ['Final score', s.score],
    ['Rings threaded', `${s.stats.rings} / ${s.stats.ringsTotal}`],
    ['Best combo', `×${s.bestCombo}`],
    ['Embers gathered', s.stats.embers],
    ['Crows scattered', s.stats.crows],
    ['Landings (G/S/B/H/O)', s.stats.landings.map((g) => ({ 'GREASED IT': 'G', 'SMOOTH': 'S', 'BOUNCY': 'B', 'HARD ARRIVAL': 'H', 'OFF STRIP': 'O' }[g] || '?')).join(' · ') || '—'],
    ['Hull remaining', `${Math.round(s.hull)}%`],
  ];
  rows.forEach(([k, v], i) => {
    const y = 402 + i * 30;
    out.push(T(k, 420, y, 18, '#9fb6c9'));
    out.push(T(String(v), 860, y, String(v).length > 22 ? 13.5 : 18, '#ffe9c4', 'right', true));
  });
  out.push(T('ENTER / R — fly the route again', 640, 620, 19, '#ffd98a', 'center', true));
}

function mix(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return '#' + pa.map((v, i) => Math.round(lerp(v, pb[i], t)).toString(16).padStart(2, '0')).join('');
}
