// VOIDSTORM boot + fixed-timestep loop + state machine. Title runs an
// autopilot attract mode over a light hostile field; playing runs the full
// simulation with collisions, Nova, pause and game over; every transition is
// instant — Enter restarts from game over in the same frame.

import { G, VIEW_W, VIEW_H, PLAYER_RADIUS, resetGame, clamp, distanceSquared, angleTo } from './state.js';
import { installInput, wasPressed, consumePressed, novaPressed } from './input.js';
import { ensureAudio, toggleMute, playExplosion, playNova, playPlayerDeath, playPowerup, playUiClick } from './audio.js';
import { updateGrid, drawBackground, gridImpulse } from './grid.js';
import { updateParticles, drawParticles, spawnBurst, spawnRing } from './particles.js';
import { updatePlayer, drawPlayer, resetPlayer, killPlayer } from './player.js';
import { updateBolts, drawBolts, updatePickups, drawPickups, firePlayerBolts } from './weapons.js';
import { updateEnemies, drawEnemies, damageEnemy, damageSerpentSegment, spawnEnemy } from './enemies.js';
import { updateBoss, drawBoss, damageBoss } from './boss.js';
import { updateDirector, startRun } from './waves.js';
import { drawHud } from './hud.js';
import { drawTitle, drawPause, drawGameOver } from './screens.js';
import { collectCore, awardGraze, resetMultiplier } from './scoring.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');

// Staged screenshot captures show only the game canvas, no page chrome.
if (shotName) {
  const hint = document.getElementById('hint');
  if (hint) hint.style.display = 'none';
  const stage = document.getElementById('stage');
  if (stage) stage.style.height = '100vh';
}

installInput(canvas);
canvas.focus?.();

let lastTime = performance.now();
let accumulator = 0;
const STEP = 1 / 120; // fixed-timestep update at 120 Hz, render decoupled

function detonateNova() {
  if (G.novas <= 0 || !G.player.alive) return;
  G.novas--;
  G.flash = 0.6;
  G.trauma = 1;
  spawnRing(G.player.x, G.player.y, '#FF9F1C', 640);
  spawnRing(G.player.x, G.player.y, '#FFFFFF', 480);
  gridImpulse(G.player.x, G.player.y, 100);
  playNova();
  for (const b of G.enemyBolts) spawnBurst(b.x, b.y, '#FF3860', 2, 120, 0);
  G.enemyBolts.length = 0;
  const scoreBefore = G.score;
  for (const e of [...G.enemies]) {
    if (e.kind === 'Serpent') {
      for (let i = e.segs.length - 1; i >= 0; i--) damageSerpentSegment(e, i, 99);
      if (!G.enemies.includes(e)) continue; // head already fell with its segments
    }
    damageEnemy(e, 999, null);
  }
  // Nova pays half value: halve back whatever the shatters awarded.
  G.score = scoreBefore + Math.floor((G.score - scoreBefore) / 2);
  if (G.boss) damageBoss(400);
}

function updateAttract(dt) {
  const p = G.player;
  // Autopilot: drift toward the nearest hostile, fire at it, never die.
  let target = null;
  let bestD = Infinity;
  for (const e of G.enemies) {
    if (e.warpT > 0) continue;
    const d = distanceSquared(p.x, p.y, e.x, e.y);
    if (d < bestD) { bestD = d; target = e; }
  }
  if (target) {
    const want = angleTo(p.x, p.y, target.x, target.y);
    const tx = p.x + Math.cos(want) * 60;
    const ty = p.y + Math.sin(want) * 60;
    p.vx += clamp(tx - p.x, -1, 1) * 500 * dt;
    p.vy += clamp(ty - p.y, -1, 1) * 500 * dt;
    p.angle = want;
    if (p.fireCd <= 0) firePlayerBolts(p.x, p.y, p.angle);
  }
  p.x = clamp(p.x + p.vx * dt, 40, VIEW_W - 40);
  p.y = clamp(p.y + p.vy * dt, 40, VIEW_H - 40);
  p.vx *= Math.exp(-3 * dt);
  p.vy *= Math.exp(-3 * dt);
  if (p.fireCd > 0) p.fireCd -= dt;
  // Keep a light field alive behind the title type.
  if (G.enemies.length < 4 && Math.random() < dt * 0.8) {
    spawnEnemy(Math.random() < 0.6 ? 'Dart' : 'Gyre');
  }
  updateEnemies(dt, 0.8);
  updateBolts(dt);
  resolveBoltHits();
}

function resolveBoltHits() {
  // Player bolts against hostiles (and Serpent segments), boss included.
  for (let i = G.bolts.length - 1; i >= 0; i--) {
    const b = G.bolts[i];
    let consumed = false;
    if (G.boss && G.boss.warpT <= 0) {
      const boss = G.boss;
      if (distanceSquared(b.x, b.y, boss.x, boss.y) < (boss.r + 8) * (boss.r + 8)) {
        damageBoss(1);
        consumed = true;
      }
    }
    if (!consumed) {
      for (const e of [...G.enemies]) {
        if (e.warpT > 0) continue;
        if (e.kind === 'Serpent') {
          let hitSeg = -1;
          for (let s = 0; s < e.segs.length; s++) {
            if (distanceSquared(b.x, b.y, e.segs[s].x, e.segs[s].y) < 18 * 18) { hitSeg = s; break; }
          }
          if (hitSeg >= 0) {
            damageSerpentSegment(e, hitSeg, 1);
            consumed = true;
            break;
          }
          if (distanceSquared(b.x, b.y, e.x, e.y) < (e.r + 8) * (e.r + 8)) {
            damageEnemy(e, 1, b);
            consumed = true;
            break;
          }
        } else if (distanceSquared(b.x, b.y, e.x, e.y) < (e.r + 8) * (e.r + 8)) {
          damageEnemy(e, 1, b);
          consumed = true;
          break;
        }
      }
    }
    if (consumed) {
      if (b.pierce > 0) {
        b.pierce--;
        if (b.pierce === 0) G.bolts.splice(i, 1);
      } else {
        G.bolts.splice(i, 1);
      }
    }
  }
}

function resolvePlayerHits() {
  const p = G.player;
  if (!p.alive || p.invuln > 0) return;
  // Hostile bolts: hit kills, near-miss grazes once per bolt.
  for (let i = G.enemyBolts.length - 1; i >= 0; i--) {
    const b = G.enemyBolts[i];
    const d2 = distanceSquared(b.x, b.y, p.x, p.y);
    if (d2 < PLAYER_RADIUS * PLAYER_RADIUS) {
      G.enemyBolts.splice(i, 1);
      playerDies(b.x, b.y);
      return;
    }
    if (!b.grazed && d2 < 40 * 40) {
      b.grazed = true;
      awardGraze(b.x, b.y);
    }
  }
  // Hostile bodies: kamikaze — the hostile bursts too, no score.
  for (const e of [...G.enemies]) {
    if (e.warpT > 0) continue;
    const rr = e.r + PLAYER_RADIUS;
    if (distanceSquared(e.x, e.y, p.x, p.y) < rr * rr) {
      // Burst the hostile without score, then kill the player.
      const idx = G.enemies.indexOf(e);
      if (idx !== -1) G.enemies.splice(idx, 1);
      spawnBurst(e.x, e.y, '#FF2E63', 14, 260, 3);
      playExplosion(1);
      playerDies(e.x, e.y);
      return;
    }
    if (e.kind === 'Serpent') {
      for (const seg of e.segs) {
        if (distanceSquared(seg.x, seg.y, p.x, p.y) < (11 + PLAYER_RADIUS) * (11 + PLAYER_RADIUS)) {
          playerDies(seg.x, seg.y);
          return;
        }
      }
    }
  }
  if (G.boss && G.boss.warpT <= 0) {
    const rr = G.boss.r + PLAYER_RADIUS;
    if (distanceSquared(G.boss.x, G.boss.y, p.x, p.y) < rr * rr) playerDies(G.boss.x, G.boss.y);
  }
}

function resolvePickups() {
  const p = G.player;
  if (!p.alive) return;
  for (let i = G.cores.length - 1; i >= 0; i--) {
    const c = G.cores[i];
    if (distanceSquared(c.x, c.y, p.x, p.y) < 30 * 30) {
      G.cores.splice(i, 1);
      collectCore(c);
    }
  }
  for (let i = G.powerups.length - 1; i >= 0; i--) {
    const pw = G.powerups[i];
    if (distanceSquared(pw.x, pw.y, p.x, p.y) < 34 * 34) {
      G.powerups.splice(i, 1);
      p.weapon = pw.kind;
      p.weaponT = 12;
      playPowerup();
      spawnRing(pw.x, pw.y, '#6FF7FF', 120);
    }
  }
}

function playerDies(x, y) {
  spawnBurst(x, y, '#6FF7FF', 30, 380, 3);
  spawnBurst(x, y, '#FFFFFF', 14, 260, 0);
  spawnRing(x, y, '#FF3860', 200);
  gridImpulse(x, y, 70);
  playPlayerDeath();
  resetMultiplier();
  const died = killPlayer(x, y);
  if (!died) return;
  if (G.lives <= 0) {
    G.mode = 'gameover';
    G.finalScore = G.score;
    if (G.score > G.best) G.best = G.score;
  } else {
    G.banner = { text: 'VEX DOWN', sub: `${G.lives} ${G.lives === 1 ? 'LIFE' : 'LIVES'} LEFT — MULTIPLIER RESET`, t: 0, dur: 1.8 };
  }
}

function startGame() {
  ensureAudio();
  resetGame();
  G.mode = 'playing';
  G.attract = false;
  resetPlayer();
  startRun();
  playUiClick();
}

function update(dt) {
  G.time += dt;
  if (G.banner.text && G.banner.t < G.banner.dur) G.banner.t += dt;
  if (G.flash > 0) G.flash -= dt * 1.4;
  if (G.trauma > 0) G.trauma = Math.max(0, G.trauma - dt * 2.2);
  if (G.hitstop > 0) {
    G.hitstop -= dt;
    return;
  }
  if (G.freeze) {
    // Frozen staged scene: hold every particle, ring and popup exactly as
    // staged (the grid was deformed at staging time by settleGrid).
    return;
  }
  if (G.mode === 'title') {
    updateAttract(dt);
    updateParticles(dt);
    updateGrid(dt, G.time);
    return;
  }
  if (G.mode === 'paused' || G.mode === 'gameover') {
    updateParticles(dt);
    updateGrid(dt, G.time);
    return;
  }
  // Playing.
  let scale = 1;
  if (G.slowmo > 0) {
    G.slowmo -= dt;
    scale = 0.35;
  }
  const sdt = dt * scale;
  G.playTime += sdt;
  updatePlayer(sdt);
  updateEnemies(sdt, 1);
  updateBoss(sdt, 1);
  updateDirector(sdt);
  updateBolts(sdt);
  updatePickups(sdt);
  updateParticles(sdt);
  updateGrid(sdt, G.time);
  resolveBoltHits();
  resolvePlayerHits();
  resolvePickups();
}

function render() {
  ctx.save();
  const shake = G.trauma * G.trauma;
  if (shake > 0.002) {
    const sx = (Math.random() - 0.5) * shake * 14;
    const sy = (Math.random() - 0.5) * shake * 14;
    ctx.translate(sx, sy);
  }
  drawBackground(ctx, G.time, G.player.x, G.trauma);
  drawPickups(ctx, G.time);
  drawEnemies(ctx, G.time);
  drawBoss(ctx);
  drawPlayer(ctx, G.time);
  drawBolts(ctx);
  drawParticles(ctx);
  ctx.restore();
  if (G.mode === 'playing' || G.mode === 'paused') drawHud(ctx);
  if (G.mode === 'title') drawTitle(ctx, G.time);
  if (G.mode === 'paused') drawPause(ctx);
  if (G.mode === 'gameover') drawGameOver(ctx, G.time);
  if (G.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${(G.flash * 0.5).toFixed(3)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function handleKeys() {
  if (wasPressed('Enter')) {
    if (G.mode === 'title' || G.mode === 'gameover') startGame();
  }
  if (wasPressed('KeyR')) {
    if (G.mode === 'playing' || G.mode === 'paused' || G.mode === 'gameover') startGame();
  }
  if (wasPressed('KeyT')) {
    if (G.mode === 'paused' || G.mode === 'gameover') {
      resetGame();
      G.mode = 'title';
      G.attract = true;
      resetPlayer();
      playUiClick();
    }
  }
  if (wasPressed('KeyP') || wasPressed('Escape')) {
    if (G.mode === 'playing') {
      G.mode = 'paused';
      playUiClick();
    } else if (G.mode === 'paused') {
      G.mode = 'playing';
      playUiClick();
    }
  }
  if (wasPressed('KeyM')) {
    ensureAudio();
    toggleMute();
  }
  if (G.mode === 'playing' && novaPressed()) detonateNova();
  consumePressed();
}

function frame(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  accumulator += dt;
  while (accumulator >= STEP) {
    handleKeys();
    update(STEP);
    accumulator -= STEP;
  }
  render();
  requestAnimationFrame(frame);
}

// First gesture unlocks audio anywhere on the page.
window.addEventListener('pointerdown', ensureAudio, { once: true });
window.addEventListener('keydown', ensureAudio, { once: true });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && G.mode === 'playing') G.mode = 'paused';
});

if (shotName) {
  stageShot(shotName);
} else {
  resetPlayer();
}
// Read-only handle for play-testing (lets a test harness read live state;
// it exposes no functions, no network, nothing the game does not already do).
window.__voidstorm = G;
requestAnimationFrame(frame);
