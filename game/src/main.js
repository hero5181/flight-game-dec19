// Ember Run browser shell: paints the draw list on canvas, feeds keyboard
// and mouse into the engine, and voices engine events through WebAudio.
import { newGame, step, chooseUpgrade } from './engine.js';
import { buildDrawList, W, H } from './draw.js';
import { stagedState } from './shots.js';
import { ensureAudio, setEngine, sfx, toggleMute, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = params.get('seed') || 'ember-run';
let state = params.get('shot') ? stagedState(params.get('shot'), seed) : newGame(seed);
const keys = new Set();
let mouse = null, last = performance.now(), announced = '';

function resize() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.width = W; canvas.height = H;
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
addEventListener('resize', resize); resize();

function paint(prims) {
  for (const p of prims) {
    ctx.globalAlpha = 1;
    if (p.t === 'rect') {
      ctx.beginPath(); ctx.roundRect(p.x, p.y, p.w, p.h, p.r || 0);
      if (p.fill) { ctx.fillStyle = p.fill; ctx.fill(); }
      if (p.stroke) { ctx.strokeStyle = p.stroke; ctx.lineWidth = p.lw || 2; ctx.stroke(); }
    } else if (p.t === 'circle' || p.t === 'ellipse') {
      ctx.beginPath();
      if (p.t === 'circle') ctx.arc(p.x, p.y, Math.max(0, p.r), 0, Math.PI * 2);
      else ctx.ellipse(p.x, p.y, Math.max(0, p.rx), Math.max(0, p.ry), 0, 0, Math.PI * 2);
      if (p.fill) { ctx.fillStyle = p.fill; ctx.fill(); }
      if (p.stroke) { ctx.strokeStyle = p.stroke; ctx.lineWidth = p.lw || 2; ctx.stroke(); }
    } else if (p.t === 'line') {
      ctx.beginPath(); ctx.moveTo(p.x1, p.y1); ctx.lineTo(p.x2, p.y2);
      ctx.strokeStyle = p.color; ctx.lineWidth = p.lw || 2; ctx.lineCap = 'round'; ctx.stroke();
    } else if (p.t === 'poly') {
      ctx.beginPath();
      p.pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath();
      if (p.fill) { ctx.fillStyle = p.fill; ctx.fill(); }
      if (p.stroke) { ctx.strokeStyle = p.stroke; ctx.lineWidth = p.lw || 2; ctx.stroke(); }
    } else if (p.t === 'arc') {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, p.a1, p.a2);
      ctx.strokeStyle = p.color; ctx.lineWidth = p.lw || 3; ctx.stroke();
    } else if (p.t === 'text') {
      ctx.font = `${p.bold ? '700 ' : ''}${p.size}px "Avenir Next", "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = p.align || 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = p.color; ctx.fillText(p.s, p.x, p.y);
    }
  }
}

function readInput() {
  const input = { bank: 0, pitch: 0, throttle: 0, flare: false };
  if (keys.has('arrowleft') || keys.has('a')) input.bank -= 1;
  if (keys.has('arrowright') || keys.has('d')) input.bank += 1;
  if (keys.has('arrowup') || keys.has('w')) input.pitch += 1;
  if (keys.has('arrowdown') || keys.has('s')) input.pitch -= 1;
  if (keys.has('shift')) input.throttle += 1;
  if (keys.has('control')) input.throttle -= 1;
  if (mouse && (state.phase === 'fly' || state.phase === 'landing')) {
    const rect = canvas.getBoundingClientRect();
    const mx = (mouse.x - rect.left) / rect.width, my = (mouse.y - rect.top) / rect.height;
    if (!input.bank) input.bank = Math.max(-1, Math.min(1, (mx - 0.5) * 2.4));
    if (!input.pitch) input.pitch = Math.max(-1, Math.min(1, (0.52 - my) * 2.2));
  }
  return input;
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!params.get('shot')) {
    step(state, readInput(), dt);
    for (const ev of state.events.splice(0)) {
      if (ev === 'ring') sfx.ring(state.combo);
      else if (sfx[ev]) sfx[ev]();
    }
    setEngine(state.phase === 'fly' || state.phase === 'landing' ? state.plane.throttle : 0, state.plane.speed);
    const line = state.messageT > 0 ? state.message : '';
    if (line && line !== announced) { announced = line; status.textContent = line; }
  }
  paint(buildDrawList(state));
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function restart() { state = newGame(seed); state.phase = 'fly'; }
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
  ensureAudio();
  keys.add(k);
  if (k === ' ') { if (state.phase === 'fly' || state.phase === 'landing') step(state, { bank: 0, pitch: 0, throttle: 0, flare: true }, 0.0001); }
  if (k === 'enter') {
    if (state.phase === 'title') state.phase = 'fly';
    else if (state.phase === 'win' || state.phase === 'loss') restart();
  }
  if (k === 'r' && state.phase !== 'title') restart();
  if (k === 'p') state.paused = !state.paused;
  if (k === 'm') status.textContent = toggleMute() ? 'Sound off' : 'Sound on';
  if (state.phase === 'upgrade' && ['1', '2', '3'].includes(k)) chooseUpgrade(state, Number(k) - 1);
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointermove', (e) => { mouse = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('pointerdown', (e) => {
  ensureAudio(); mouse = { x: e.clientX, y: e.clientY };
  if (state.phase === 'title') state.phase = 'fly';
  else if (state.phase === 'upgrade') {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width * W, y = (e.clientY - rect.top) / rect.height * H;
    for (let i = 0; i < 3; i++) if (x > 190 + i * 310 && x < 470 + i * 310 && y > 240 && y < 540) chooseUpgrade(state, i);
  }
});
canvas.addEventListener('pointerleave', () => { mouse = null; });
