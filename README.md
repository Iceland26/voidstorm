# VOIDSTORM

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Iceland26/voidstorm/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Iceland26/voidstorm/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

VOIDSTORM — a neon twin-stick arena shooter. Pilot the interceptor Vex through escalating waves of geometric hostiles in the Void. Every kill drops cores; every core raises the multiplier — and dying resets it to ×1. Graze enemy bolts for bonus score, detonate the Nova bomb when the swarm closes in, and break the Hollow Star every fifth wave.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no dependencies, no network requests — the game is static files under `game/`, all art drawn in canvas, all sound synthesized with WebAudio.

## Controls

| Input | Action |
|---|---|
| WASD / Arrow keys | Move |
| Mouse | Aim |
| Hold Left Mouse Button (or Space) | Fire |
| Right Mouse Button / Shift | Nova bomb |
| P or Esc | Pause / resume |
| Enter | Start · instant restart from game over |
| M | Mute toggle |

## The game

- **Core loop:** survive, shatter hostiles, harvest cores, chase the multiplier (×1 → ×99). Cores drift outward and expire — greed pays, dying resets.
- **Hostiles:** Dart chasers, Gyre pinwheels, Loom orbiters that fire aimed bolts, Bulwark hexagons that split into Darts, Serpent chains — and **the Hollow Star**, a three-phase boss every 5th wave.
- **Feel:** warping spring grid, pooled particles and shape-shard debris, trauma-based screen shake, hit-stop, floating score popups, slow-mo death beat, and a clear red ring marking what killed you.
- **Scoring:** kill value × multiplier, graze bonus (+25 × multiplier), Nova at half value, boss worth 5,000 plus a 12-core fountain and +1 life.

## Layout

- `main.ts` — hand-in program: copies `game/` + `screenshots/` and writes `dossier.json` via the vendored kit library.
- `serve.ts` — dev server for play-testing.
- `vendor/makefun-game.ts` — the kit's library, copied unchanged.
- `game/` — the playable game: `index.html`, `css/style.css`, and one-job-per-file ES modules under `js/` (`main`, `state`, `input`, `audio`, `grid`, `particles`, `player`, `weapons`, `enemies`, `boss`, `waves`, `hud`, `screens`, `scoring`, `shots`).
- `screenshots/` — four real renders of the game's own code: boss climax (cover), title, swarm, game over.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
