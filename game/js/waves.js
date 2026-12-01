// VOIDSTORM wave director: budgets, composition unlocks and difficulty
// scaling. Wave 1 teaches movement; Looms arrive on wave 3, Bulwarks on 4,
// Serpents on 7; every 5th wave is the Hollow Star. Spawn interval shrinks
// and hostile speed climbs +2% per wave, capped at +40%.

import { G } from './state.js';
import { spawnEnemy } from './enemies.js';
import { spawnBoss } from './boss.js';
import { spawnPowerup } from './weapons.js';
import { playWaveSting } from './audio.js';

export function speedScaleForWave(wave) {
  return 1 + Math.min(0.4, (wave - 1) * 0.02);
}

/** The spawn queue for a wave: an array of hostile kinds in spawn order. */
export function waveComposition(wave) {
  if (wave % 5 === 0) return []; // boss wave: the director spawns the boss
  const budget = 6 + wave * 2;
  const kinds = ['Dart'];
  if (wave >= 2) kinds.push('Gyre');
  if (wave >= 3) kinds.push('Loom');
  if (wave >= 4) kinds.push('Bulwark');
  if (wave >= 7) kinds.push('Serpent');
  const weights = { Dart: 5, Gyre: 3, Loom: 2, Bulwark: 1, Serpent: 1 };
  const queue = [];
  let bulwarks = 0;
  for (let i = 0; i < budget; i++) {
    let kind = 'Dart';
    let total = 0;
    for (const k of kinds) total += weights[k];
    let roll = Math.random() * total;
    for (const k of kinds) {
      roll -= weights[k];
      if (roll <= 0) { kind = k; break; }
    }
    if (kind === 'Bulwark') {
      bulwarks++;
      if (bulwarks > 2 && wave < 8) kind = 'Dart';
    }
    if (kind === 'Serpent' && wave < 7) kind = 'Gyre';
    queue.push(kind);
  }
  // Shuffle lightly so the same kind never arrives in one long block.
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }
  return queue;
}

export function spawnIntervalForWave(wave) {
  return Math.max(0.35, 1.05 - wave * 0.06);
}

export function startWave(wave) {
  G.wave = wave;
  const d = G.director;
  d.waveActive = true;
  d.betweenWaves = 0;
  d.spawnT = 0.6;
  d.bossTrickle = 0;
  if (wave % 5 === 0) {
    d.queue = [];
    spawnBoss(wave);
  } else {
    d.queue = waveComposition(wave);
    G.banner = { text: `WAVE ${wave}`, sub: waveSubTitle(wave), t: 0, dur: 2 };
    playWaveSting();
  }
}

function waveSubTitle(wave) {
  if (wave === 1) return 'DARTS INBOUND — MOVE · AIM · FIRE';
  if (wave === 2) return 'GYRES JOIN THE STORM';
  if (wave === 3) return 'LOOMS FIRE BACK — GRAZE THEIR BOLTS';
  if (wave === 4) return 'BULWARKS — CRACK THE HULL';
  if (wave === 7) return 'SERPENTS IN THE VOID';
  if (wave % 5 === 0) return 'BOSS WAVE';
  return 'THE STORM THICKENS';
}

export function updateDirector(dt) {
  const d = G.director;
  if (!d.waveActive) return;
  // Boss trickle: the Hollow Star calls in Darts while it fights.
  if (d.bossTrickle > 0) {
    d.bossTrickle -= dt * 2;
    if (Math.random() < dt * 0.5 && G.enemies.length < 40) spawnEnemy('Dart');
  }
  if (d.queue.length > 0) {
    d.spawnT -= dt;
    if (d.spawnT <= 0) {
      d.spawnT = spawnIntervalForWave(G.wave);
      const kind = d.queue.shift();
      spawnEnemy(kind);
    }
    return;
  }
  const bossWave = G.wave % 5 === 0;
  const fieldClear = G.enemies.length === 0 && (!bossWave || !G.boss);
  if (!fieldClear) return;
  // Wave clear: banner, a breather, maybe a power-up, then the next wave.
  if (d.clearedT === 0) {
    d.clearedT = 2.5;
    G.banner = { text: `WAVE ${G.wave} CLEARED`, sub: 'THE VOID BREATHES', t: 0, dur: 2.2 };
    playWaveSting();
    if (Math.random() < 0.55) {
      const kinds = ['triple', 'rapid', 'pierce'];
      spawnPowerup(640 + (Math.random() - 0.5) * 300, 400, kinds[Math.floor(Math.random() * kinds.length)]);
    }
    if (G.novas < 3 && G.wave % 2 === 0) G.novas++;
  }
  d.clearedT -= dt;
  if (d.clearedT <= 0) {
    d.clearedT = 0;
    startWave(G.wave + 1);
  }
}

export function startRun() {
  G.director.waveActive = false;
  G.director.clearedT = 0;
  G.director.queue = [];
  startWave(1);
}
