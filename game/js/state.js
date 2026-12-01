// VOIDSTORM shared state: one mutable game object every module reads and writes.
// The arena is a fixed 1280x800 logical space; the canvas is scaled by CSS to fit
// the window, so screenshots are pixel-exact renders of this coordinate system.

export const VIEW_W = 1280;
export const VIEW_H = 800;

export const COLORS = {
  space: '#05060F',
  grid: '#1B2A6B',
  gridHot: '#5B2A9B',
  player: '#6FF7FF',
  playerCore: '#FFFFFF',
  dart: '#FF2E63',
  gyre: '#E935C1',
  loom: '#FFB020',
  bulwark: '#39FF88',
  serpent: '#9B5CFF',
  boss: '#FFD319',
  bolt: '#FFF3B0',
  core: '#B6FFD9',
  danger: '#FF3860',
  text: '#FFFFFF',
  muted: '#8FA3C8',
};

export const SCORE_VALUES = {
  Dart: 50,
  Gyre: 100,
  Loom: 150,
  Bulwark: 250,
  SerpentSegment: 75,
  SerpentHead: 200,
  Boss: 5000,
};

export const PLAYER_RADIUS = 12;
export const PLAYER_SPEED = 340;
export const MAX_PARTICLES = 600;
export const MAX_ENEMIES = 160;
export const MAX_BOLTS = 240;

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function distanceSquared(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
}

export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

export function randomInRange(min, max) {
  return min + Math.random() * (max - min);
}

export function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

/** A brand-new game state; resetGame() swaps these values into the live object. */
export function freshState() {
  return {
    mode: 'title', // title | playing | paused | gameover
    time: 0,
    playTime: 0,
    score: 0,
    multiplier: 1,
    bestMultiplier: 1,
    lives: 3,
    wave: 0,
    kills: 0,
    coresCollected: 0,
    grazes: 0,
    novas: 3,
    best: 0,
    finalScore: 0,
    banner: { text: '', sub: '', t: 0, dur: 0 },
    slowmo: 0,
    hitstop: 0,
    trauma: 0,
    flash: 0,
    freeze: false, // staged screenshot scenes hold the simulation still
    attract: true,
    player: {
      x: VIEW_W / 2,
      y: VIEW_H / 2 + 120,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      alive: true,
      invuln: 0,
      respawnT: 0,
      fireCd: 0,
      weapon: 'single',
      weaponT: 0,
      trail: [],
      tilt: 0,
      muzzle: 0,
    },
    bolts: [],
    enemyBolts: [],
    enemies: [],
    particles: [],
    rings: [],
    popups: [],
    cores: [],
    powerups: [],
    boss: null,
    director: {
      queue: [],
      spawnT: 0,
      betweenWaves: 0,
      waveActive: false,
      clearedT: 0,
    },
    stats: { shots: 0, hits: 0 },
  };
}

/** The single live game object. Modules always read it through this binding. */
export const G = freshState();

/** Reset every field of the live object in place, keeping the binding stable. */
export function resetGame() {
  const fresh = freshState();
  for (const key of Object.keys(fresh)) G[key] = fresh[key];
  G.player.trail = [];
}
