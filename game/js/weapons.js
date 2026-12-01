// VOIDSTORM weapons: pooled player bolts with three power-up patterns, and
// the pooled hostile bolts the Loom and the Hollow Star fire. Pools are
// pre-allocated in spirit and capped, so the hot loop never grows unboundedly.

import { G, MAX_BOLTS, COLORS, clamp } from './state.js';
import { glowSprite } from './particles.js';

const BOLT_SPEED = 720;
const ENEMY_BOLT_SPEED = 210;

export function firePlayerBolts(x, y, angle) {
  const weapon = G.player.weapon;
  const rate = weapon === 'rapid' ? 14 : 8;
  if (G.player.fireCd > 0) return;
  G.player.fireCd = 1 / rate;
  G.player.muzzle = 0.06;
  G.stats.shots++;
  const patterns = {
    single: [0],
    triple: [-0.16, 0, 0.16],
    rapid: [0],
    pierce: [0],
  };
  const spread = patterns[weapon] ?? [0];
  for (const offset of spread) {
    if (G.bolts.length >= MAX_BOLTS) break;
    const a = angle + offset + (Math.random() - 0.5) * 0.02;
    G.bolts.push({
      x: x + Math.cos(a) * 22,
      y: y + Math.sin(a) * 22,
      vx: Math.cos(a) * BOLT_SPEED,
      vy: Math.sin(a) * BOLT_SPEED,
      pierce: weapon === 'pierce' ? 3 : 0,
      life: 1.1,
    });
  }
}

/** One slow aimed hostile bolt, the graze fodder of the game. */
export function fireEnemyBolt(x, y, angle, speed = ENEMY_BOLT_SPEED) {
  if (G.enemyBolts.length >= MAX_BOLTS) return;
  G.enemyBolts.push({
    x, y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    grazed: false,
    life: 6,
  });
}

export function updateBolts(dt) {
  for (let i = G.bolts.length - 1; i >= 0; i--) {
    const b = G.bolts[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < -20 || b.x > 1300 || b.y < -20 || b.y > 820) G.bolts.splice(i, 1);
  }
  for (let i = G.enemyBolts.length - 1; i >= 0; i--) {
    const b = G.enemyBolts[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < -30 || b.x > 1310 || b.y < -30 || b.y > 830) G.enemyBolts.splice(i, 1);
  }
}

export function drawBolts(ctx) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const b of G.bolts) {
    const tx = b.x - b.vx * 0.028;
    const ty = b.y - b.vy * 0.028;
    ctx.strokeStyle = 'rgba(255,243,176,0.35)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = COLORS.bolt;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    const glow = 26;
    ctx.globalAlpha = 0.85;
    ctx.drawImage(glowSprite('#FFF3B0'), b.x - glow / 2, b.y - glow / 2, glow, glow);
    ctx.globalAlpha = 1;
  }
  for (const b of G.enemyBolts) {
    const size = 30;
    ctx.globalAlpha = 0.9;
    ctx.drawImage(glowSprite('#FF3860'), b.x - size / 2, b.y - size / 2, size, size);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#FFD7E0';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FF3860';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 7.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Cores drift outward from the kill and expire after ~8 seconds. */
export function spawnCore(x, y) {
  if (G.cores.length > 60) return;
  const a = Math.random() * Math.PI * 2;
  G.cores.push({
    x, y,
    vx: Math.cos(a) * 46,
    vy: Math.sin(a) * 46,
    life: 8,
    spin: Math.random() * Math.PI * 2,
  });
}

export function spawnPowerup(x, y, kind) {
  G.powerups.push({ x, y, kind, life: 12, bob: Math.random() * Math.PI * 2 });
}

export function updatePickups(dt) {
  for (let i = G.cores.length - 1; i >= 0; i--) {
    const c = G.cores[i];
    c.life -= dt;
    c.spin += dt * 3;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vx *= 1 - 0.8 * dt;
    c.vy *= 1 - 0.8 * dt;
    if (c.x < 14) c.x = 14;
    if (c.x > 1266) c.x = 1266;
    if (c.y < 14) c.y = 14;
    if (c.y > 786) c.y = 786;
    if (c.life <= 0) G.cores.splice(i, 1);
  }
  for (let i = G.powerups.length - 1; i >= 0; i--) {
    const p = G.powerups[i];
    p.life -= dt;
    p.bob += dt * 2;
    p.y += Math.sin(p.bob) * 12 * dt;
    if (p.life <= 0) G.powerups.splice(i, 1);
  }
}

export function drawPickups(ctx, time) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const c of G.cores) {
    const blink = c.life < 2 ? 0.4 + 0.6 * Math.abs(Math.sin(time * 8)) : 1;
    ctx.globalAlpha = blink;
    const size = 30 + Math.sin(c.spin) * 4;
    ctx.drawImage(glowSprite('#B6FFD9'), c.x - size / 2, c.y - size / 2, size, size);
    ctx.globalAlpha = blink;
    ctx.fillStyle = COLORS.core;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.spin * 0.4);
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 0);
    ctx.lineTo(0, 7);
    ctx.lineTo(-5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  for (const p of G.powerups) {
    const label = { triple: 'TRI', rapid: 'RPD', pierce: 'PRC' }[p.kind] ?? 'PWR';
    const ring = clamp(p.life / 12, 0, 1);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.globalAlpha = 0.95;
    ctx.strokeStyle = '#6FF7FF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(111,247,255,0.35)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 18, -Math.PI / 2, -Math.PI / 2 + ring * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 11px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 1);
    ctx.restore();
  }
  ctx.restore();
}
