// VOIDSTORM hand-in program (Node 22, standard library only).
//
// It copies this repository's game/ and screenshots/ beside it into the
// output directory and writes /output/dossier.json with buildDossier from
// the vendored make.fun library (vendor/makefun-game.ts, copied from this
// competition's kit unchanged). The program does nothing else: no network,
// no timestamps, no randomness, so two runs write byte-identical output.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The scorer's own caps for this competition: text is capped at 160 KiB,
// at most 4 screenshots of at most 256 KiB each, game/ at most 993 entries
// and 48 MiB in all, every path under game/ at most 1000 bytes.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outDir, { recursive: true });
cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, CAPS));
  console.log(`VOIDSTORM dossier written to ${join(outDir, 'dossier.json')}`);
} catch (err) {
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
