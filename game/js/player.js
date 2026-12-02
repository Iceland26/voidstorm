// VOIDSTORM player: the Vex interceptor. Acceleration + damping gives the
// ship weight; the nose and the reticle track the mouse; the hitbox is the
// bright core dot only, so deaths always feel fair.

import { G, VIEW_W, VIEW_H, PLAYER_RADIUS, PLAYER_SPEED, COLORS, clamp, angleTo } from './state.js';
import { moveVector, firing, mouse } from './input.js';
import { firePlayerBolts } from './weapons.js';
import { playLaser } from './audio.js';

export function resetPlayer() {
  const p = G.player;
  p.x = VIEW_W / 2;
  p.y = VIEW_H / 2 + 120;
  p.vx = 0;
  p.vy = 0;
  p.angle = -Math.PI / 2;
  p.alive = true;
  p.invuln = 2;
  p.respawnT = 0;
  p.fireCd = 0;
  p.weapon = 'single';
  p.weaponT = 0;
  p.trail = [];
  p.tilt = 0;
}

export function updatePlayer(dt) {
  const p = G.player;
  if (!p.alive) {
    p.respawnT -= dt;
    if (p.respawnT <= 0 && G.lives > 0) {
      p.x = VIEW_W / 2;
      p.y = VIEW_H / 2 + 120;
      p.vx = 0;
      p.vy = 0;
      p.alive = true;
      p.invuln = 2;
    }
    return;
  }
  if (p.invuln > 0) p.invuln -= dt;
  if (p.fireCd > 0) p.fireCd -= dt;
  if (p.muzzle > 0) p.muzzle -= dt;
  if (p.weaponT > 0) {
    p.weaponT -= dt;
    if (p.weaponT <= 0) p.weapon = 'single';
  }
  const move = moveVector();
  const accel = 2600;
  p.vx += move.x * accel * dt;
  p.vy += move.y * accel * dt;
  const damping = Math.exp(-6 * dt);
  p.vx *= damping;
  p.vy *= damping;
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > PLAYER_SPEED) {
    p.vx = (p.vx / speed) * PLAYER_SPEED;
    p.vy = (p.vy / speed) * PLAYER_SPEED;
  }
  p.x = clamp(p.x + p.vx * dt, 24, VIEW_W - 24);
  p.y = clamp(p.y + p.vy * dt, 24, VIEW_H - 24);
  if ((p.x === 24 || p.x === VIEW_W - 24) && Math.sign(p.vx) !== 0) p.vx = 0;
  if ((p.y === 24 || p.y === VIEW_H - 24) && Math.sign(p.vy) !== 0) p.vy = 0;
  p.angle = angleTo(p.x, p.y, mouse.x, mouse.y);
  p.tilt = clamp(-p.vx * 0.0009, -0.3, 0.3);
  p.trail.push({ x: p.x, y: p.y, life: 0.28 });
  if (p.trail.length > 22) p.trail.shift();
  for (let i = p.trail.length - 1; i >= 0; i--) {
    p.trail[i].life -= dt;
    if (p.trail[i].life <= 0) p.trail.splice(i, 1);
  }
  if (firing()) {
    const ready = p.fireCd <= 0;
    firePlayerBolts(p.x, p.y, p.angle);
    if (ready) playLaser();
  }
}

/** Kill the player: explosion, slow-mo beat, multiplier reset, respawn or over. */
export function killPlayer(causeX, causeY) {
  const p = G.player;
  if (!p.alive || p.invuln > 0) return false;
  p.alive = false;
  p.respawnT = 1.1;
  G.lives--;
  G.slowmo = 1;
  G.trauma = 1;
  G.flash = 0.5;
  return true;
}

export function drawPlayer(ctx, time) {
  const p = G.player;
  if (!p.alive) return;
  // Engine ribbon: fading polyline behind the ship.
  if (p.trail.length > 1) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (let i = 1; i < p.trail.length; i++) {
      const a = (i / p.trail.length) * clamp(p.trail[i].life / 0.28, 0, 1);
      ctx.strokeStyle = `rgba(111,247,255,${(a * 0.5).toFixed(3)})`;
      ctx.lineWidth = 1 + a * 4;
      ctx.beginPath();
      ctx.moveTo(p.trail[i - 1].x, p.trail[i - 1].y);
      ctx.lineTo(p.trail[i].x, p.trail[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }
  const blink = p.invuln > 0 && Math.floor(time * 12) % 2 === 0;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle + p.tilt * 0.4);
  if (blink) ctx.globalAlpha = 0.35;
  const dart = () => {
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, -11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, 11);
    ctx.closePath();
  };
  ctx.strokeStyle = COLORS.player;
  ctx.lineWidth = 8;
  ctx.globalAlpha = (blink ? 0.35 : 1) * 0.25;
  dart();
  ctx.stroke();
  ctx.globalAlpha = blink ? 0.35 : 1;
  ctx.lineWidth = 3;
  dart();
  ctx.stroke();
  ctx.fillStyle = COLORS.player;
  dart();
  ctx.fill();
  ctx.fillStyle = COLORS.playerCore;
  ctx.beginPath();
  ctx.arc(3, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  if (p.muzzle > 0) {
    ctx.fillStyle = '#FFF3B0';
    ctx.beginPath();
    ctx.arc(26, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(26, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Reticle follows the mouse during play only — never over title text.
  if (G.mode !== 'playing') return;
  ctx.save();
  ctx.strokeStyle = 'rgba(111,247,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(mouse.x, mouse.y, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(mouse.x - 18, mouse.y);
  ctx.lineTo(mouse.x - 8, mouse.y);
  ctx.moveTo(mouse.x + 8, mouse.y);
  ctx.lineTo(mouse.x + 18, mouse.y);
  ctx.moveTo(mouse.x, mouse.y - 18);
  ctx.lineTo(mouse.x, mouse.y - 8);
  ctx.moveTo(mouse.x, mouse.y + 8);
  ctx.lineTo(mouse.x, mouse.y + 18);
  ctx.stroke();
  ctx.restore();
}

export { PLAYER_RADIUS };
