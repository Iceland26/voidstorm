// VOIDSTORM boss: The Hollow Star, a rotating eight-point gold star core on
// every 5th wave. Three phases by HP: radial rings, spiral streams plus Dart
// trickle, then enraged rings with aimed bursts and grid pulses. A boss kill
// pays 5,000, fountains 12 cores, and refunds one life.

import { G, VIEW_W, VIEW_H, COLORS, clamp, angleTo, distanceSquared } from './state.js';
import { spawnBurst, spawnRing, neonStroke } from './particles.js';
import { awardKill } from './scoring.js';
import { fireEnemyBolt, spawnCore } from './weapons.js';
import { playExplosion, playBossAlarm } from './audio.js';
import { gridImpulse } from './grid.js';

export function bossMaxHp(wave) {
  return 220 + wave * 40;
}

export function spawnBoss(wave) {
  const max = bossMaxHp(wave);
  G.boss = {
    x: VIEW_W / 2,
    y: 190,
    vx: 0, vy: 0,
    hp: max,
    max,
    r: 52,
    angle: 0,
    t: 0,
    ringT: 1.2,
    spiralT: 0,
    spawnT: 5,
    phase: 1,
    flash: 0,
    warpT: 0.8,
  };
  playBossAlarm();
  G.banner = { text: 'THE HOLLOW STAR', sub: 'BOSS WAVE — BREAK THE STAR', t: 0, dur: 2.2 };
}

export function updateBoss(dt, speedScale) {
  const b = G.boss;
  if (!b) return;
  b.t += dt;
  if (b.flash > 0) b.flash -= dt;
  if (b.warpT > 0) {
    b.warpT -= dt;
    return;
  }
  const frac = b.hp / b.max;
  const nextPhase = frac > 0.66 ? 1 : frac > 0.33 ? 2 : 3;
  if (nextPhase !== b.phase) {
    b.phase = nextPhase;
    spawnRing(b.x, b.y, COLORS.boss, 320);
    gridImpulse(b.x, b.y, 60);
    G.trauma = Math.min(1, G.trauma + 0.4);
    if (nextPhase === 3) G.banner = { text: 'THE STAR IS ENRAGED', sub: '', t: 0, dur: 1.6 };
  }
  // Drift toward mid-range of the player, slow and menacing.
  const p = G.player;
  const wantAngle = angleTo(b.x, b.y, p.x, p.y);
  const dist = Math.sqrt(distanceSquared(b.x, b.y, p.x, p.y));
  const driftSpeed = (b.phase === 3 ? 95 : 62) * speedScale;
  if (dist > 300) {
    b.vx = Math.cos(wantAngle) * driftSpeed;
    b.vy = Math.sin(wantAngle) * driftSpeed;
  } else {
    b.vx = Math.cos(b.t * 0.7) * 40;
    b.vy = Math.sin(b.t * 0.9) * 30;
  }
  b.x = clamp(b.x + b.vx * dt, 90, VIEW_W - 90);
  b.y = clamp(b.y + b.vy * dt, 110, VIEW_H - 110);
  b.angle += dt * (b.phase === 3 ? 1.6 : 0.9);
  b.ringT -= dt;
  const ringEvery = b.phase === 3 ? 1.1 : 1.6;
  if (b.ringT <= 0 && p.alive) {
    b.ringT = ringEvery;
    const count = 12;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + b.angle;
      fireEnemyBolt(b.x + Math.cos(a) * b.r, b.y + Math.sin(a) * b.r, a, 185);
    }
    spawnRing(b.x, b.y, COLORS.boss, 200);
  }
  if (b.phase >= 2) {
    b.spiralT -= dt;
    if (b.spiralT <= 0 && p.alive) {
      b.spiralT = 0.14;
      const a = b.angle * 2.4;
      fireEnemyBolt(b.x, b.y, a, 230);
      fireEnemyBolt(b.x, b.y, a + Math.PI, 230);
    }
    b.spawnT -= dt;
    if (b.spawnT <= 0) {
      b.spawnT = 6;
      // Trickle Darts are spawned by the wave director's boss hook (see waves.js).
      G.director.bossTrickle = (G.director.bossTrickle ?? 0) + 2;
    }
  }
  if (b.phase === 3) {
    b.fireT = (b.fireT ?? 0) - dt;
    if (b.fireT <= 0 && p.alive) {
      b.fireT = 0.9;
      const base = angleTo(b.x, b.y, p.x, p.y);
      for (const off of [-0.18, 0, 0.18]) fireEnemyBolt(b.x, b.y, base + off, 260);
    }
    if (Math.floor(b.t * 2) !== Math.floor((b.t - dt) * 2)) gridImpulse(b.x, b.y, 22);
  }
}

/** Damage the boss; returns true when it died. */
export function damageBoss(amount) {
  const b = G.boss;
  if (!b || b.warpT > 0) return false;
  b.hp -= amount;
  b.flash = 0.11;
  G.stats.hits++;
  if (b.hp > 0) return false;
  killBoss();
  return true;
}

export function killBoss() {
  const b = G.boss;
  if (!b) return;
  G.boss = null;
  spawnBurst(b.x, b.y, COLORS.boss, 40, 420, 8);
  spawnBurst(b.x, b.y, '#FFFFFF', 20, 300, 0);
  spawnRing(b.x, b.y, COLORS.boss, 420);
  spawnRing(b.x, b.y, '#FFFFFF', 300);
  gridImpulse(b.x, b.y, 90);
  G.trauma = 1;
  G.flash = 0.7;
  G.hitstop = 0.12;
  playExplosion(2.4);
  awardKill('Boss', b.x, b.y);
  for (let i = 0; i < 12; i++) spawnCore(b.x + (Math.random() - 0.5) * 120, b.y + (Math.random() - 0.5) * 120);
  G.lives = Math.min(3, G.lives + 1); // boss clear refunds one life, cap 3
  G.banner = { text: 'STAR SHATTERED', sub: '+1 LIFE  ·  CORE FOUNTAIN', t: 0, dur: 2.2 };
}

export function drawBoss(ctx) {
  const b = G.boss;
  if (!b) return;
  if (b.warpT > 0) {
    const progress = 1 - b.warpT / 0.8;
    ctx.save();
    ctx.globalAlpha = 0.4 + 0.5 * progress;
    ctx.strokeStyle = COLORS.boss;
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r * (1.8 - 0.8 * progress), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }
  const flash = b.flash > 0;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  const star = (radius) => {
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 === 0 ? radius : radius * 0.45;
      const a = (i / 16) * Math.PI * 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };
  neonStroke(ctx, flash ? '#FFFFFF' : COLORS.boss, () => star(b.r));
  ctx.fillStyle = flash ? '#FFFFFF' : COLORS.boss;
  ctx.globalAlpha = 0.5;
  star(b.r);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Burning core: bright center with a rotating inner star.
  ctx.rotate(-b.angle * 2);
  ctx.fillStyle = '#FFF6C8';
  star(b.r * 0.42);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Phase pips under the boss: three dots, filled per phase survived.
  ctx.save();
  ctx.textAlign = 'center';
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < b.phase ? COLORS.boss : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(b.x - 18 + i * 18, b.y + b.r + 22, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
