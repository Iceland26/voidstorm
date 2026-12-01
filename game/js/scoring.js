// VOIDSTORM scoring: kill value times the live multiplier, cores that climb
// the multiplier ladder, and graze pay for risk. Dying resets the multiplier
// to x1 — the core risk/reward engine of the game.

import { G, SCORE_VALUES } from './state.js';
import { spawnPopup } from './particles.js';
import { playCorePickup, playGraze } from './audio.js';

/** Score a kill: base value times the multiplier, with a floating popup. */
export function awardKill(kind, x, y, fullValue = true) {
  const base = SCORE_VALUES[kind] ?? 50;
  const value = fullValue ? base * G.multiplier : Math.floor((base * G.multiplier) / 2);
  G.score += value;
  G.kills++;
  spawnPopup(x, y, `+${value}`, '#FFF3B0');
  if (G.multiplier > G.bestMultiplier) G.bestMultiplier = G.multiplier;
  return value;
}

/** Flying through a core: +1 multiplier step and a small score tick. */
export function collectCore(core) {
  G.coresCollected++;
  G.multiplier = Math.min(99, G.multiplier + 1);
  if (G.multiplier > G.bestMultiplier) G.bestMultiplier = G.multiplier;
  const tick = 10 * G.multiplier;
  G.score += tick;
  spawnPopup(core.x, core.y - 14, `x${G.multiplier}`, '#B6FFD9');
  playCorePickup(G.multiplier);
}

/** A hostile bolt or body passing within graze range pays once per object. */
export function awardGraze(x, y) {
  G.grazes++;
  const value = 25 * G.multiplier;
  G.score += value;
  spawnPopup(x, y - 18, `GRAZE +${value}`, '#6FF7FF');
  playGraze();
}

/** Death resets the multiplier — greed is punished, safety is boring. */
export function resetMultiplier() {
  G.multiplier = 1;
}

/** Session stats shown on the game-over panel. */
export function sessionStats() {
  return {
    score: G.score,
    wave: G.wave,
    kills: G.kills,
    cores: G.coresCollected,
    bestMultiplier: G.bestMultiplier,
    grazes: G.grazes,
    time: G.playTime,
  };
}
