// VOIDSTORM screens: the title/attract front-end, the pause overlay and the
// game-over panel. The title keeps the live game running behind the type so
// the front-end itself is alive; game over puts the final score in the
// largest type on any screen, above a full stats grid.

import { G, VIEW_W, VIEW_H, COLORS } from './state.js';
import { formatScore, formatTime } from './hud.js';

function drawControlsTable(ctx, x, y) {
  const rows = [
    ['WASD / ARROWS', 'MOVE'],
    ['MOUSE', 'AIM'],
    ['HOLD LEFT CLICK / SPACE', 'FIRE'],
    ['RIGHT CLICK / SHIFT', 'NOVA BOMB'],
    ['P / ESC', 'PAUSE'],
    ['M', 'MUTE'],
  ];
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = 'bold 16px "Courier New", monospace';
  rows.forEach((row, i) => {
    const ry = y + i * 28;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(row[0], x, ry);
    ctx.fillStyle = '#6FF7FF';
    ctx.fillText(row[1], x + 300, ry);
  });
  ctx.restore();
}

export function drawTitle(ctx, time) {
  // Darken the live attract dogfight so the type stays readable.
  const veil = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  veil.addColorStop(0, 'rgba(5,6,15,0.55)');
  veil.addColorStop(0.5, 'rgba(5,6,15,0.25)');
  veil.addColorStop(1, 'rgba(5,6,15,0.72)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.textAlign = 'center';
  // Layered-stroke neon logotype, cyan into violet.
  const grad = ctx.createLinearGradient(240, 0, 1040, 0);
  grad.addColorStop(0, '#6FF7FF');
  grad.addColorStop(0.55, '#9B5CFF');
  grad.addColorStop(1, '#E935C1');
  ctx.font = 'bold 108px "Courier New", monospace';
  ctx.globalAlpha = 0.3;
  ctx.strokeStyle = '#6FF7FF';
  ctx.lineWidth = 12;
  ctx.strokeText('VOIDSTORM', VIEW_W / 2, 218);
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#FFFFFF';
  ctx.strokeText('VOIDSTORM', VIEW_W / 2, 218);
  ctx.globalAlpha = 1;
  ctx.fillStyle = grad;
  ctx.fillText('VOIDSTORM', VIEW_W / 2, 218);
  ctx.fillStyle = '#B6FFD9';
  ctx.font = 'bold 20px "Courier New", monospace';
  ctx.fillText('— A R E N A   P R O T O C O L —', VIEW_W / 2, 258);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 21px "Courier New", monospace';
  ctx.fillText('Survive the storm. Every core raises the multiplier. Dying resets it.', VIEW_W / 2, 306);
  drawControlsTable(ctx, VIEW_W / 2 - 250, 372);
  // Frozen staged captures hold the prompt at full brightness.
  const pulse = G.freeze ? 1 : 0.55 + 0.45 * Math.sin(time * 3.2);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#FFD319';
  ctx.font = 'bold 26px "Courier New", monospace';
  ctx.fillText('PRESS ENTER', VIEW_W / 2, 596);
  ctx.globalAlpha = 1;
  ctx.fillStyle = COLORS.muted;
  ctx.font = 'bold 15px "Courier New", monospace';
  const bestLine = G.best > 0 ? `SESSION BEST  ${formatScore(G.best)}` : 'NO PILOT HAS SCORED YET — BE THE FIRST';
  ctx.fillText(bestLine, VIEW_W / 2, 640);
  ctx.fillStyle = 'rgba(143,163,200,0.8)';
  ctx.font = '13px "Courier New", monospace';
  ctx.fillText('VOIDSTORM is original: its own ships, names, art and sounds.', VIEW_W / 2, 762);
  ctx.restore();
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(5,6,15,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 64px "Courier New", monospace';
  ctx.fillText('PAUSED', VIEW_W / 2, 300);
  ctx.fillStyle = '#6FF7FF';
  ctx.font = 'bold 18px "Courier New", monospace';
  ctx.fillText('P — RESUME  ·  R — RESTART  ·  T — TITLE', VIEW_W / 2, 352);
  drawControlsTable(ctx, VIEW_W / 2 - 250, 420);
  ctx.restore();
}

export function drawGameOver(ctx, time) {
  ctx.fillStyle = 'rgba(5,6,15,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.danger;
  ctx.font = 'bold 58px "Courier New", monospace';
  ctx.fillText('GAME OVER', VIEW_W / 2, 168);
  ctx.fillStyle = COLORS.muted;
  ctx.font = 'bold 16px "Courier New", monospace';
  ctx.fillText('FINAL SCORE', VIEW_W / 2, 218);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 92px "Courier New", monospace';
  ctx.fillText(formatScore(G.finalScore), VIEW_W / 2, 312);
  // Stats grid: wave reached, hostiles down, cores, best multiplier, grazes, time.
  const stats = [
    ['WAVE REACHED', String(Math.max(1, G.wave))],
    ['HOSTILES DOWN', String(G.kills)],
    ['CORES HARVESTED', String(G.coresCollected)],
    ['BEST MULTIPLIER', `x${G.bestMultiplier}`],
    ['GRAZES', String(G.grazes)],
    ['TIME', formatTime(G.playTime)],
  ];
  ctx.font = 'bold 18px "Courier New", monospace';
  stats.forEach((row, i) => {
    const col = i % 3;
    const rowIdx = Math.floor(i / 3);
    const x = 340 + col * 300;
    const y = 396 + rowIdx * 62;
    ctx.fillStyle = COLORS.muted;
    ctx.font = 'bold 14px "Courier New", monospace';
    ctx.fillText(row[0], x, y);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 26px "Courier New", monospace';
    ctx.fillText(row[1], x, y + 30);
  });
  const isBest = G.finalScore > 0 && G.finalScore >= G.best;
  if (isBest) {
    ctx.fillStyle = '#FFD319';
    ctx.font = 'bold 20px "Courier New", monospace';
    ctx.fillText('★ NEW SESSION BEST ★', VIEW_W / 2, 540);
  }
  // Frozen staged captures hold the prompt at full brightness.
  const pulse = G.freeze ? 1 : 0.55 + 0.45 * Math.sin(time * 3.2);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#FFD319';
  ctx.font = 'bold 24px "Courier New", monospace';
  ctx.fillText('ENTER — RETRY  ·  T — TITLE', VIEW_W / 2, 606);
  ctx.globalAlpha = 1;
  ctx.fillStyle = COLORS.muted;
  ctx.font = '13px "Courier New", monospace';
  ctx.fillText('Instant restart — no loading, no waiting.', VIEW_W / 2, 648);
  ctx.restore();
}
