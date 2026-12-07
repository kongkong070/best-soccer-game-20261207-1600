// Lantern League hand-in: copy game/ and screenshots/ beside this file
// into the output directory and write dossier.json with the kit library.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
// Clear only the children: the output directory may be a mount point,
// and removing a mount point itself fails with EBUSY in the grader.
for (const child of readdirSync(out)) {
  rmSync(join(out, child), { recursive: true, force: true });
}

for (const part of ['game', 'screenshots']) {
  const from = join(here, part);
  if (!existsSync(from)) {
    console.error(`main.ts: ${part}/ is missing beside main.ts`);
    process.exit(1);
  }
  cpSync(from, join(out, part), { recursive: true });
}

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  console.error(`main.ts: no dossier.json written: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}
console.log('main.ts: wrote game/, screenshots/ and dossier.json to ' + out);
