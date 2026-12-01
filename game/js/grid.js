// VOIDSTORM warping grid: a spring-mass lattice over the arena. Explosions,
// the Nova and boss pulses push grid points away; each point springs back with
// damping. Under it, two parallax star layers drift. No shadowBlur anywhere —
// glow comes from layered strokes and pre-rendered sprites.

import { VIEW_W, VIEW_H, COLORS, clamp } from './state.js';

const COLS = 17;
const ROWS = 11;
const CELL_W = VIEW_W / (COLS - 1);
const CELL_H = VIEW_H / (ROWS - 1);

const baseX = [];
const baseY = [];
const offX = [];
const offY = [];
const velX = [];
const velY = [];

for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    baseX.push(c * CELL_W);
    baseY.push(r * CELL_H);
    offX.push(0);
    offY.push(0);
    velX.push(0);
    velY.push(0);
  }
}

const starsFar = [];
const starsNear = [];
for (let i = 0; i < 70; i++) {
  starsFar.push({ x: Math.random() * VIEW_W, y: Math.random() * VIEW_H, s: Math.random() * 1.4 + 0.4, tw: Math.random() * Math.PI * 2 });
}
for (let i = 0; i < 40; i++) {
  starsNear.push({ x: Math.random() * VIEW_W, y: Math.random() * VIEW_H, s: Math.random() * 1.8 + 0.8, tw: Math.random() * Math.PI * 2 });
}

/** Push the lattice away from a point — explosions, Nova, boss pulses. */
export function gridImpulse(x, y, force) {
  const radius = 260;
  for (let i = 0; i < baseX.length; i++) {
    const dx = baseX[i] - x;
    const dy = baseY[i] - y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < radius && d > 1) {
      const fall = (1 - d / radius) * force;
      velX[i] += (dx / d) * fall;
      velY[i] += (dy / d) * fall;
    }
  }
}

export function updateGrid(dt, time) {
  const stiffness = 42;
  const damping = 6.5;
  for (let i = 0; i < baseX.length; i++) {
    velX[i] += (-offX[i] * stiffness - velX[i] * damping) * dt;
    velY[i] += (-offY[i] * stiffness - velY[i] * damping) * dt;
    offX[i] = clamp(offX[i] + velX[i] * dt, -46, 46);
    offY[i] = clamp(offY[i] + velY[i] * dt, -46, 46);
  }
  for (const s of starsFar) s.tw += dt * 0.6;
  for (const s of starsNear) s.tw += dt * 1.1;
  void time;
}

/** Step the springs forward synchronously so staged impulses deform the grid
 *  before a frozen screenshot is taken (frozen scenes never run updateGrid).
 *  Only ~0.13 s: near peak displacement, before damping pulls it back. */
export function settleGrid() {
  for (let i = 0; i < 8; i++) updateGrid(1 / 60, 0);
}

function drawStarfield(ctx, time, playerX) {
  const drift = ((playerX - VIEW_W / 2) / VIEW_W) * 8;
  ctx.save();
  for (const s of starsFar) {
    const a = 0.25 + 0.2 * Math.sin(s.tw + time);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#9FB4E8';
    ctx.fillRect(s.x - drift, s.y, s.s, s.s);
  }
  for (const s of starsNear) {
    const a = 0.4 + 0.3 * Math.sin(s.tw + time * 1.4);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#D5E2FF';
    ctx.fillRect(s.x - drift * 2, s.y, s.s, s.s);
  }
  ctx.restore();
}

export function drawBackground(ctx, time, playerX, pulse) {
  ctx.fillStyle = COLORS.space;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawStarfield(ctx, time, playerX);
  // Warped lattice: indigo lines that flush violet near a pulse.
  ctx.lineWidth = 1;
  for (let r = 0; r < ROWS; r++) {
    ctx.beginPath();
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      const x = baseX[i] + offX[i];
      const y = baseY[i] + offY[i];
      if (c === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    const hot = pulse > 0.25 && r % 3 === 0;
    ctx.strokeStyle = hot ? COLORS.gridHot : COLORS.grid;
    ctx.globalAlpha = hot ? 0.85 : 0.55;
    ctx.stroke();
  }
  for (let c = 0; c < COLS; c++) {
    ctx.beginPath();
    for (let r = 0; r < ROWS; r++) {
      const i = r * COLS + c;
      const x = baseX[i] + offX[i];
      const y = baseY[i] + offY[i];
      if (r === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = COLORS.grid;
    ctx.globalAlpha = 0.55;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Soft vignette so the eye stays on the play field.
  const vignette = ctx.createRadialGradient(
    VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42,
    VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.85,
  );
  vignette.addColorStop(0, 'rgba(5,6,15,0)');
  vignette.addColorStop(1, 'rgba(2,3,10,0.55)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}
