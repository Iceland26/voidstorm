// VOIDSTORM hostiles: Dart, Gyre, Loom, Bulwark and Serpent. Every hostile
// warps in with a 0.8 s telegraphed outline marker, flashes white for 60 ms on
// a hit, and bursts into shards of its own shape on death. Bulwarks split
// into three Darts; a Serpent's head frees its segments as slow drifters.

import { G, VIEW_W, VIEW_H, COLORS, clamp, angleTo, distanceSquared, randomInRange } from './state.js';
import { spawnBurst, spawnRing, neonStroke, glowSprite } from './particles.js';
import { awardKill } from './scoring.js';
import { fireEnemyBolt, spawnCore } from './weapons.js';
import { playExplosion } from './audio.js';
import { gridImpulse } from './grid.js';

const STATS = {
  Dart: { hp: 1, r: 13, speed: 235, score: 50, sides: 3, color: COLORS.dart },
  Gyre: { hp: 3, r: 17, speed: 150, score: 100, sides: 4, color: COLORS.gyre },
  Loom: { hp: 4, r: 19, speed: 105, score: 150, sides: 5, color: COLORS.loom },
  Bulwark: { hp: 12, r: 34, speed: 52, score: 250, sides: 6, color: COLORS.bulwark },
  Serpent: { hp: 2, r: 13, speed: 165, score: 75, sides: 0, color: COLORS.serpent },
  Drifter: { hp: 1, r: 11, speed: 46, score: 75, sides: 0, color: COLORS.serpent },
};

export function enemyStats(kind) {
  return STATS[kind];
}

/** Queue a hostile at a random edge point, at least 300 px from the player. */
export function spawnEnemy(kind, x, y) {
  if (G.enemies.length >= 160) return null;
  const st = STATS[kind];
  if (!st) return null;
  if (x === undefined || y === undefined) {
    for (let tries = 0; tries < 12; tries++) {
      const edge = Math.floor(Math.random() * 4);
      if (edge === 0) { x = randomInRange(60, VIEW_W - 60); y = 50; }
      else if (edge === 1) { x = randomInRange(60, VIEW_W - 60); y = VIEW_H - 50; }
      else if (edge === 2) { x = 50; y = randomInRange(60, VIEW_H - 60); }
      else { x = VIEW_W - 50; y = randomInRange(60, VIEW_H - 60); }
      if (distanceSquared(x, y, G.player.x, G.player.y) > 300 * 300) break;
    }
  }
  const enemy = {
    kind,
    x, y,
    vx: 0, vy: 0,
    hp: st.hp, maxHp: st.hp,
    r: st.r,
    angle: angleTo(x, y, G.player.x, G.player.y),
    spin: randomInRange(0.6, 1.8) * (Math.random() < 0.5 ? -1 : 1),
    t: randomInRange(0, 10),
    fireT: randomInRange(1.2, 2.4),
    aimT: 0,
    warpT: 0.8,
    flash: 0,
    segs: [],
    path: [],
  };
  if (kind === 'Serpent') {
    for (let i = 0; i < 7; i++) {
      enemy.segs.push({ x: x - Math.cos(enemy.angle) * i * 22, y: y - Math.sin(enemy.angle) * i * 22, hp: 2 });
    }
  }
  G.enemies.push(enemy);
  return enemy;
}

function steerToward(e, tx, ty, speed, dt, turn = 3.2) {
  const want = angleTo(e.x, e.y, tx, ty);
  let diff = want - e.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  e.angle += clamp(diff, -turn * dt, turn * dt);
  e.vx = Math.cos(e.angle) * speed;
  e.vy = Math.sin(e.angle) * speed;
}

export function updateEnemies(dt, speedScale) {
  const p = G.player;
  for (const e of G.enemies) {
    e.t += dt;
    if (e.flash > 0) e.flash -= dt;
    if (e.warpT > 0) {
      e.warpT -= dt;
      continue; // telegraph only: harmless until fully formed
    }
    const st = STATS[e.kind];
    const speed = st.speed * speedScale;
    if (e.kind === 'Dart') {
      e.aimT -= dt;
      if (e.aimT <= 0) {
        e.aimT = 0.7;
        steerToward(e, p.x, p.y, speed, dt, 8);
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
    } else if (e.kind === 'Gyre') {
      steerToward(e, p.x, p.y, speed, dt, 2.2);
      const weave = Math.sin(e.t * 3.2) * 90;
      e.x += (e.vx + Math.cos(e.angle + Math.PI / 2) * weave) * dt;
      e.y += (e.vy + Math.sin(e.angle + Math.PI / 2) * weave) * dt;
      e.angle += e.spin * dt;
      if (e.t % 3 < dt * 2 && distanceSquared(e.x, e.y, p.x, p.y) < 320 * 320) {
        steerToward(e, p.x, p.y, speed * 2.4, dt, 10); // lunge
      }
    } else if (e.kind === 'Loom') {
      const d = Math.sqrt(distanceSquared(e.x, e.y, p.x, p.y));
      const orbit = 260;
      const tangential = angleTo(e.x, e.y, p.x, p.y) + Math.PI / 2;
      const radial = d > orbit + 30 ? angleTo(e.x, e.y, p.x, p.y) : d < orbit - 30 ? angleTo(p.x, p.y, e.x, e.y) : 0;
      e.vx = Math.cos(tangential) * speed * 0.9 + Math.cos(radial) * speed * 0.7;
      e.vy = Math.sin(tangential) * speed * 0.9 + Math.sin(radial) * speed * 0.7;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.angle += dt * 0.8;
      e.fireT -= dt;
      if (e.fireT <= 0 && p.alive) {
        e.fireT = 2.2;
        fireEnemyBolt(e.x, e.y, angleTo(e.x, e.y, p.x, p.y));
      }
    } else if (e.kind === 'Bulwark') {
      steerToward(e, p.x, p.y, speed, dt, 1.4);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.angle += e.spin * 0.4 * dt;
    } else if (e.kind === 'Serpent') {
      steerToward(e, p.x, p.y, speed, dt, 2.6);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.path.unshift({ x: e.x, y: e.y });
      if (e.path.length > 140) e.path.pop();
      for (let i = 0; i < e.segs.length; i++) {
        const idx = Math.min(e.path.length - 1, (i + 1) * 12);
        const pt = e.path[idx] ?? { x: e.x, y: e.y };
        e.segs[i].x = pt.x;
        e.segs[i].y = pt.y;
      }
    } else if (e.kind === 'Drifter') {
      e.x += Math.cos(e.angle) * speed * dt;
      e.y += Math.sin(e.angle) * speed * dt;
      e.angle += dt * 0.5;
    }
    e.x = clamp(e.x, 20, VIEW_W - 20);
    e.y = clamp(e.y, 20, VIEW_H - 20);
  }
}

/** Damage one hostile; returns true when it died. */
export function damageEnemy(e, amount, bolt) {
  if (e.warpT > 0) return false;
  e.hp -= amount;
  e.flash = 0.11;
  G.stats.hits++;
  if (e.hp > 0) return false;
  killEnemy(e, true, bolt);
  return true;
}

/** Damage one Serpent segment; the head bonus pays when the head itself dies. */
export function damageSerpentSegment(e, index, amount) {
  const seg = e.segs[index];
  if (!seg) return;
  seg.hp -= amount;
  e.flash = 0.06;
  G.stats.hits++;
  if (seg.hp > 0) return;
  spawnBurst(seg.x, seg.y, COLORS.serpent, 8, 200, 0);
  spawnCore(seg.x, seg.y);
  awardKill('SerpentSegment', seg.x, seg.y);
  playExplosion(0.5);
  e.segs.splice(index, 1);
  if (e.segs.length === 0) killEnemy(e, true);
}

export function killEnemy(e, scored, bolt) {
  const st = STATS[e.kind];
  const idx = G.enemies.indexOf(e);
  if (idx !== -1) G.enemies.splice(idx, 1);
  spawnBurst(e.x, e.y, st.color, e.kind === 'Bulwark' ? 42 : 24, e.kind === 'Bulwark' ? 380 : 300, st.sides);
  spawnBurst(e.x, e.y, '#FFFFFF', e.kind === 'Bulwark' ? 14 : 8, 220, 0);
  spawnRing(e.x, e.y, st.color, e.kind === 'Bulwark' ? 190 : 110);
  gridImpulse(e.x, e.y, 30);
  G.hitstop = Math.max(G.hitstop, e.kind === 'Bulwark' ? 0.055 : 0.022);
  G.trauma = Math.min(1, G.trauma + (e.kind === 'Bulwark' ? 0.35 : 0.14));
  playExplosion(e.kind === 'Bulwark' ? 1.6 : 1);
  if (scored) {
    awardKill(e.kind, e.x, e.y);
    const cores = e.kind === 'Bulwark' ? 3 : e.kind === 'Gyre' ? 2 : 1;
    for (let i = 0; i < cores; i++) spawnCore(e.x + randomInRange(-14, 14), e.y + randomInRange(-14, 14));
  }
  if (e.kind === 'Bulwark') {
    for (let i = 0; i < 3; i++) {
      const d = spawnEnemy('Dart', e.x + randomInRange(-30, 30), e.y + randomInRange(-30, 30));
      if (d) d.warpT = 0.25;
    }
  }
  if (e.kind === 'Serpent') {
    // The head dies: freed segments drift on as slow, harmless-looking prey.
    for (const seg of e.segs) {
      const drifter = spawnEnemy('Drifter', seg.x, seg.y);
      if (drifter) drifter.warpT = 0;
    }
    if (scored) {
      G.score += SCORE_VALUES.SerpentHead * G.multiplier;
      spawnPopup(e.x, e.y - 20, `HEAD +${SCORE_VALUES.SerpentHead * G.multiplier}`, '#9B5CFF');
    }
  }
  void bolt;
}

function drawShapePath(ctx, e, sides) {
  ctx.beginPath();
  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * Math.PI * 2;
    const px = Math.cos(a) * e.r;
    const py = Math.sin(a) * e.r;
    if (s === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function drawEnemies(ctx, time) {
  for (const e of G.enemies) {
    const st = STATS[e.kind];
    if (e.warpT > 0) {
      // Warp-in telegraph: expanding outline, harmless until formed.
      const progress = 1 - e.warpT / 0.8;
      ctx.save();
      ctx.globalAlpha = 0.35 + 0.45 * progress;
      ctx.strokeStyle = st.color;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r * (1.6 - 0.6 * progress), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      continue;
    }
    const flash = e.flash > 0;
    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.kind === 'Dart') {
      ctx.rotate(e.angle);
      neonStroke(ctx, flash ? '#FFFFFF' : st.color, () => {
        ctx.beginPath();
        ctx.moveTo(e.r + 4, 0);
        ctx.lineTo(-e.r, -e.r * 0.8);
        ctx.lineTo(-e.r * 0.4, 0);
        ctx.lineTo(-e.r, e.r * 0.8);
        ctx.closePath();
      });
      ctx.fillStyle = flash ? '#FFFFFF' : st.color;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.moveTo(e.r + 4, 0);
      ctx.lineTo(-e.r, -e.r * 0.8);
      ctx.lineTo(-e.r * 0.4, 0);
      ctx.lineTo(-e.r, e.r * 0.8);
      ctx.closePath();
      ctx.fill();
    } else if (e.kind === 'Serpent') {
      for (let i = e.segs.length - 1; i >= 0; i--) {
        const seg = e.segs[i];
        const glow = 26 - i;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.7;
        ctx.drawImage(glowSprite(st.color), seg.x - e.x - glow / 2, seg.y - e.y - glow / 2, glow, glow);
        ctx.restore();
        ctx.fillStyle = flash ? '#FFFFFF' : st.color;
        ctx.beginPath();
        ctx.arc(seg.x - e.x, seg.y - e.y, Math.max(4, 11 - i), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.rotate(e.angle);
      neonStroke(ctx, flash ? '#FFFFFF' : st.color, () => drawShapePath(ctx, { r: e.r }, 5));
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(e.r * 0.4, -4, 2.4, 0, Math.PI * 2);
      ctx.arc(e.r * 0.4, 4, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'Drifter') {
      ctx.fillStyle = flash ? '#FFFFFF' : st.color;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(0, 0, e.r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.rotate(e.angle);
      const crack = e.kind === 'Bulwark' ? 1 - e.hp / e.maxHp : 0;
      neonStroke(ctx, flash ? '#FFFFFF' : st.color, () => drawShapePath(ctx, e, st.sides));
      ctx.fillStyle = flash ? '#FFFFFF' : st.color;
      ctx.globalAlpha = e.kind === 'Bulwark' ? 0.32 : 0.55;
      drawShapePath(ctx, e, st.sides);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (e.kind === 'Bulwark' && crack > 0.25) {
        // Damage cracks grow as the hull fails.
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        ctx.moveTo(-e.r * 0.5, -e.r * 0.4);
        ctx.lineTo(0, 0);
        ctx.lineTo(e.r * 0.5, e.r * 0.5);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      if (e.kind === 'Loom') {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      if (e.kind === 'Gyre') {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-e.r, 0);
        ctx.lineTo(e.r, 0);
        ctx.moveTo(0, -e.r);
        ctx.lineTo(0, e.r);
        ctx.stroke();
      }
    }
    ctx.restore();
    // Health pips for tough hostiles, readable at a glance.
    if ((e.kind === 'Bulwark' || e.kind === 'Loom') && e.hp < e.maxHp) {
      const w = e.r * 2;
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(e.x - w / 2, e.y - e.r - 12, w, 4);
      ctx.fillStyle = st.color;
      ctx.fillRect(e.x - w / 2, e.y - e.r - 12, w * (e.hp / e.maxHp), 4);
    }
    void time;
  }
}
