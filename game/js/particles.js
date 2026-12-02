// VOIDSTORM particles: one pooled array for sparks, shape-shard debris and
// core sparkles, plus expanding shockwave rings and floating score popups.
// Additive compositing ('lighter') makes neon glow without shadowBlur.

import { G, MAX_PARTICLES, COLORS, clamp } from './state.js';
import { gridImpulse } from './grid.js';

// Pre-rendered radial glow sprites — drawn with drawImage, far cheaper than
// per-entity gradients or shadowBlur.
const glowSprites = new Map();
export function glowSprite(color) {
  let sprite = glowSprites.get(color);
  if (sprite) return sprite;
  sprite = document.createElement('canvas');
  sprite.width = 64;
  sprite.height = 64;
  const g = sprite.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, color);
  grad.addColorStop(0.35, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalAlpha = 0.9;
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  glowSprites.set(color, sprite);
  return sprite;
}

/** A burst of sparks plus the hostile's own polygon shards. */
export function spawnBurst(x, y, color, count, speed, shapeSides = 0) {
  for (let i = 0; i < count; i++) {
    if (G.particles.length >= MAX_PARTICLES) return;
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    G.particles.push({
      kind: 'spark',
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v,
      life: 0.55 + Math.random() * 0.45,
      maxLife: 1,
      size: 3 + Math.random() * 4,
      color,
    });
  }
  if (shapeSides >= 3) {
    const shards = 5 + Math.floor(Math.random() * 3);
    for (let i = 0; i < shards; i++) {
      if (G.particles.length >= MAX_PARTICLES) return;
      const angle = Math.random() * Math.PI * 2;
      const v = speed * (0.2 + Math.random() * 0.5);
      G.particles.push({
        kind: 'shard',
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v,
        life: 0.7 + Math.random() * 0.5,
        maxLife: 1.2,
        size: 5 + Math.random() * 9,
        color,
        rot: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 12,
        sides: shapeSides,
      });
    }
  }
  gridImpulse(x, y, 26);
}

/** An expanding shockwave ring, e.g. Nova or a boss-phase break. */
export function spawnRing(x, y, color, maxRadius = 220) {
  G.rings.push({ x, y, radius: 8, maxRadius, color, life: 0.55, maxLife: 0.55 });
}

/** Floating score text that rises and fades at the kill position. */
export function spawnPopup(x, y, text, color = '#FFFFFF') {
  if (G.popups.length > 24) G.popups.shift();
  G.popups.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
}

export function updateParticles(dt) {
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const p = G.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      G.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - 2.4 * dt;
    p.vy *= 1 - 2.4 * dt;
    if (p.kind === 'shard') p.rot += p.spin * dt;
  }
  for (let i = G.rings.length - 1; i >= 0; i--) {
    const r = G.rings[i];
    r.life -= dt;
    const t = 1 - r.life / r.maxLife;
    r.radius = 8 + (r.maxRadius - 8) * (1 - (1 - t) * (1 - t));
    if (r.life <= 0) G.rings.splice(i, 1);
  }
  for (let i = G.popups.length - 1; i >= 0; i--) {
    const p = G.popups[i];
    p.life -= dt;
    p.y -= 42 * dt;
    if (p.life <= 0) G.popups.splice(i, 1);
  }
}

export function drawParticles(ctx) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of G.particles) {
    const alpha = clamp(p.life / p.maxLife, 0, 1);
    if (p.kind === 'spark') {
      ctx.globalAlpha = alpha;
      const size = p.size * 4;
      ctx.drawImage(glowSprite(p.color), p.x - size / 2, p.y - size / 2, size, size);
    } else {
      ctx.globalAlpha = alpha;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let s = 0; s < p.sides; s++) {
        const a = (s / p.sides) * Math.PI * 2;
        const px = Math.cos(a) * p.size;
        const py = Math.sin(a) * p.size;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
  for (const r of G.rings) {
    const alpha = clamp(r.life / r.maxLife, 0, 1);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 4 + 5 * alpha;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 27px "Courier New", monospace';
  for (const p of G.popups) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(2,3,10,0.9)';
    ctx.strokeText(p.text, p.x, p.y);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.restore();
}

/** Neon triple-stroke outline: wide faint, mid, bright core. No shadowBlur. */
export function neonStroke(ctx, color, drawPath, widths = [9, 4, 1.6]) {
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.strokeStyle = color;
  ctx.lineWidth = widths[0];
  drawPath();
  ctx.stroke();
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = widths[1];
  drawPath();
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = widths[2];
  drawPath();
  ctx.stroke();
  ctx.restore();
}

export { COLORS };
