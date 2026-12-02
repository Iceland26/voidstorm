// VOIDSTORM screenshot staging: deterministic scenes composed through the
// game's own state and render pipeline, frozen with G.freeze so the frame the
// browser captures is exactly the frame designed in the spec. Nothing here
// draws outside the game — every pixel comes from the same renderers the
// player sees. Query: ?shot=title|climax|swarm|gameover|nova|onelife

import { G, VIEW_W, VIEW_H, COLORS, resetGame } from './state.js';
import { mouse } from './input.js';
import { spawnEnemy } from './enemies.js';
import { spawnBoss } from './boss.js';
import { spawnBurst, spawnRing, spawnPopup } from './particles.js';
import { spawnCore, fireEnemyBolt } from './weapons.js';
import { gridImpulse, settleGrid } from './grid.js';
import { resetPlayer } from './player.js';

function placePlayer(x, y, weapon = 'single') {
  resetPlayer();
  G.player.x = x;
  G.player.y = y;
  G.player.invuln = 0;
  G.player.weapon = weapon;
  G.player.weaponT = weapon === 'single' ? 0 : 12;
  G.player.angle = -Math.PI / 2;
  for (let i = 0; i < 18; i++) {
    G.player.trail.push({ x: x + i * 6, y: y + 130 - i * 4, life: 0.28 - i * 0.012 });
  }
}

/** A burst already mid-expansion: sparks/shards placed along their flight
 * paths, because the frozen frame never runs updateParticles to spread them. */
function scatterBurst(x, y, color, count, radius) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = radius * (0.25 + Math.random() * 0.75);
    G.particles.push({
      kind: i % 3 === 0 ? 'shard' : 'spark',
      x: x + Math.cos(a) * d, y: y + Math.sin(a) * d,
      vx: 0, vy: 0, life: 0.8, maxLife: 1,
      size: i % 3 === 0 ? 8 : 4, color,
      rot: Math.random() * 3, spin: 0, sides: 4,
    });
  }
}

function scatterCores(points) {
  for (const [x, y] of points) {
    G.cores.push({ x, y, vx: 0, vy: 0, life: 8, spin: Math.random() * 3 });
  }
}

function bossRingBolts(boss) {
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.35;
    fireEnemyBolt(boss.x + Math.cos(a) * 70, boss.y + Math.sin(a) * 70, a, 0);
    const bolt = G.enemyBolts[G.enemyBolts.length - 1];
    bolt.vx = Math.cos(a) * 185;
    bolt.vy = Math.sin(a) * 185;
  }
}

export function stageShot(name) {
  resetGame();
  G.freeze = true;
  G.attract = false;
  if (name === 'title') {
    G.mode = 'title';
    G.best = 248300;
    G.attract = true;
    placePlayer(980, 630);
    spawnEnemy('Dart', 300, 300);
    spawnEnemy('Gyre', 980, 280);
    spawnEnemy('Dart', 880, 480);
    spawnEnemy('Loom', 220, 520);
    for (const e of G.enemies) e.warpT = 0;
    spawnBurst(430, 340, COLORS.gyre, 20, 280, 4);
    scatterBurst(430, 340, COLORS.gyre, 18, 70);
    spawnRing(430, 340, COLORS.gyre, 120);
    spawnBurst(1050, 560, COLORS.dart, 16, 260, 3);
    scatterBurst(1050, 560, COLORS.dart, 14, 60);
    return;
  }
  if (name === 'climax') {
    // Cover: wave-5 boss climax — radial ring, bursting Gyre and Dart, cores,
    // warped grid, full HUD (score, x24, 2 lives, WAVE 05, half-drained boss bar).
    G.mode = 'playing';
    G.score = 123450;
    G.multiplier = 24;
    G.bestMultiplier = 24;
    G.lives = 2;
    G.wave = 5;
    G.kills = 87;
    G.playTime = 214;
    G.novas = 2;
    placePlayer(640, 590);
    G.player.angle = -Math.PI / 2.4;
    spawnBoss(5);
    const boss = G.boss;
    boss.warpT = 0;
    boss.hp = Math.floor(boss.max * 0.5);
    boss.x = 640;
    boss.y = 250;
    bossRingBolts(boss);
    spawnRing(boss.x, boss.y, COLORS.boss, 260);
    const gyre = spawnEnemy('Gyre', 300, 380);
    if (gyre) { gyre.warpT = 0; spawnBurst(300, 380, COLORS.gyre, 18, 280, 4); }
    const dart = spawnEnemy('Dart', 980, 420);
    if (dart) { dart.warpT = 0; spawnBurst(980, 420, COLORS.dart, 14, 260, 3); }
    spawnEnemy('Loom', 180, 220).warpT = 0;
    spawnEnemy('Dart', 1090, 260).warpT = 0;
    spawnEnemy('Gyre', 1080, 560).warpT = 0;
    spawnEnemy('Dart', 210, 620).warpT = 0;
    spawnEnemy('Gyre', 420, 180).warpT = 0;
    const bulwark = spawnEnemy('Bulwark', 950, 190);
    if (bulwark) { bulwark.warpT = 0; bulwark.hp = 6; }
    scatterBurst(300, 380, COLORS.gyre, 22, 85);
    scatterBurst(980, 420, COLORS.dart, 18, 70);
    scatterBurst(760, 330, COLORS.boss, 14, 60);
    // Vex's bolt stream frozen mid-flight toward the boss, muzzle lit.
    G.player.muzzle = 0.06;
    for (let i = 0; i < 4; i++) {
      const a = -Math.PI / 2.4;
      const d = 70 + i * 62;
      G.bolts.push({ x: 640 + Math.cos(a) * d, y: 590 + Math.sin(a) * d, vx: Math.cos(a) * 720, vy: Math.sin(a) * 720, pierce: 0, life: 1.1 });
    }
    spawnBurst(760, 330, COLORS.boss, 16, 260, 8);
    spawnRing(300, 380, COLORS.gyre, 130);
    spawnRing(980, 420, COLORS.dart, 110);
    scatterCores([[560, 480], [720, 500], [480, 560], [800, 560], [640, 430], [900, 620], [380, 500], [1040, 660], [250, 430]]);
    spawnPopup(300, 340, '+2400', '#FFF3B0');
    spawnPopup(980, 380, '+1200', '#FFF3B0');
    gridImpulse(300, 380, 110);
    gridImpulse(980, 420, 110);
    gridImpulse(640, 250, 80);
    settleGrid();
    mouse.x = 640;
    mouse.y = 300; // reticle sits on the boss, where Vex is aiming
    G.trauma = 0.35;
    G.banner = { text: '', sub: '', t: 0, dur: 0 };
    return;
  }
  if (name === 'swarm') {
    // Wave 7: Serpent arcing across the field, cracking Bulwark, TRIPLE fan,
    // a GRAZE popup frozen mid-rise, cores chaining toward Vex.
    G.mode = 'playing';
    G.score = 87650;
    G.multiplier = 18;
    G.bestMultiplier = 21;
    G.lives = 3;
    G.wave = 7;
    G.kills = 142;
    G.playTime = 386;
    G.novas = 1;
    placePlayer(620, 600, 'triple');
    G.player.angle = -Math.PI / 2;
    const serpent = spawnEnemy('Serpent', 900, 260);
    if (serpent) {
      serpent.warpT = 0;
      serpent.path = [];
      for (let i = 0; i < 140; i++) {
        const t = i / 140;
        serpent.path.push({ x: 900 - t * 520, y: 260 + Math.sin(t * Math.PI * 2.4) * 130 });
      }
      serpent.segs.forEach((seg, i) => {
        const pt = serpent.path[Math.min(139, (i + 1) * 12)];
        seg.x = pt.x;
        seg.y = pt.y;
      });
    }
    const bulwark = spawnEnemy('Bulwark', 640, 178);
    if (bulwark) { bulwark.warpT = 0; bulwark.hp = 5; }
    spawnEnemy('Gyre', 300, 300).warpT = 0;
    spawnEnemy('Dart', 1080, 480).warpT = 0;
    spawnEnemy('Loom', 150, 560).warpT = 0;
    spawnEnemy('Gyre', 260, 180).warpT = 0;
    spawnEnemy('Dart', 1120, 660).warpT = 0;
    spawnEnemy('Dart', 420, 420).warpT = 0;
    spawnEnemy('Gyre', 880, 560).warpT = 0;
    spawnBurst(880, 560, COLORS.gyre, 18, 280, 4);
    scatterBurst(880, 560, COLORS.gyre, 20, 75);
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + [-0.16, 0, 0.16][i];
      G.bolts.push({ x: 620 + Math.cos(a) * 150, y: 600 + Math.sin(a) * 150, vx: Math.cos(a) * 720, vy: Math.sin(a) * 720, pierce: 0, life: 1.1 });
    }
    fireEnemyBolt(520, 520, -0.4, 210);
    fireEnemyBolt(760, 500, Math.PI + 0.5, 210);
    spawnPopup(560, 540, 'GRAZE +450', '#6FF7FF');
    scatterCores([[560, 560], [600, 540], [660, 520], [700, 500], [740, 480]]);
    spawnBurst(640, 178, COLORS.bulwark, 8, 160, 6);
    scatterBurst(640, 178, COLORS.bulwark, 12, 55);
    gridImpulse(640, 178, 30);
    settleGrid();
    mouse.x = 640;
    mouse.y = 380; // reticle on the Serpent, where the TRIPLE fan is aimed
    return;
  }
  if (name === 'gameover') {
    G.mode = 'gameover';
    G.finalScore = 248300;
    G.best = 248300;
    G.score = 248300;
    G.wave = 8;
    G.kills = 231;
    G.coresCollected = 96;
    G.bestMultiplier = 31;
    G.grazes = 18;
    G.playTime = 512;
    G.lives = 0;
    G.player.alive = false; // Vex is gone — no ship over the stats grid
    spawnEnemy('Dart', 300, 300).warpT = 0;
    spawnEnemy('Gyre', 1060, 300).warpT = 0;
    spawnBurst(640, 480, COLORS.dart, 22, 300, 3);
    spawnBurst(520, 380, COLORS.gyre, 14, 240, 4);
    return;
  }
  if (name === 'nova') {
    // Alternate: Nova detonation mid-expansion, a dozen hostiles fragmenting.
    G.mode = 'playing';
    G.score = 156800;
    G.multiplier = 31;
    G.bestMultiplier = 31;
    G.lives = 2;
    G.wave = 6;
    G.kills = 173;
    G.playTime = 301;
    G.novas = 2;
    placePlayer(640, 560);
    spawnRing(640, 400, '#FF9F1C', 420);
    spawnRing(640, 400, '#FFFFFF', 300);
    G.flash = 0.35;
    G.trauma = 0.8;
    const spots = [[420, 300], [860, 320], [300, 480], [980, 500], [520, 220], [760, 210], [380, 620], [900, 620], [640, 300], [480, 420], [800, 430], [640, 640]];
    const kinds = [COLORS.dart, COLORS.gyre, COLORS.loom, COLORS.dart, COLORS.gyre, COLORS.bulwark];
    spots.forEach(([x, y], i) => {
      spawnBurst(x, y, kinds[i % kinds.length], 16, 300, 4);
      spawnCore(x, y);
    });
    scatterCores([[560, 480], [720, 500], [480, 560], [800, 560]]);
    spawnPopup(640, 340, '+7750', '#FFF3B0');
    gridImpulse(640, 400, 90);
    return;
  }
  if (name === 'onelife') {
    // Alternate: last life, red edge pulse, Loom bolts threading past Vex.
    G.mode = 'playing';
    G.score = 198400;
    G.multiplier = 27;
    G.bestMultiplier = 31;
    G.lives = 1;
    G.wave = 9;
    G.kills = 204;
    G.playTime = 468;
    G.novas = 0;
    placePlayer(640, 560);
    spawnBoss(10);
    const boss = G.boss;
    boss.warpT = 0;
    boss.hp = Math.floor(boss.max * 0.08);
    boss.x = 640;
    boss.y = 220;
    spawnEnemy('Loom', 220, 300).warpT = 0;
    spawnEnemy('Loom', 1060, 340).warpT = 0;
    fireEnemyBolt(300, 340, 0.5, 210);
    fireEnemyBolt(1000, 380, Math.PI - 0.4, 210);
    fireEnemyBolt(420, 300, 0.9, 210);
    spawnPopup(600, 500, 'GRAZE +675', '#6FF7FF');
    return;
  }
  // Unknown shot name: fall back to the title scene.
  stageShot('title');
}

export { VIEW_W, VIEW_H };
