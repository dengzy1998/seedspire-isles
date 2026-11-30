// Seedspire's hand-in. Copies game/ and screenshots/ to the output directory and writes
// dossier.json with the kit's own buildDossier. Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The sealed gate's own caps. Only text_max_bytes shapes the dossier; the rest refuse what
// the scorer would refuse anyway (4 screenshots of at most 256 KiB, 993 game entries and 48 MiB).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });

const shots = join(here, 'screenshots');
if (!existsSync(shots)) {
  console.error('main.ts: screenshots/ is missing; the entry needs 3 or 4 renders of the game.');
  process.exit(1);
}
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
cpSync(shots, join(outDir, 'screenshots'), { recursive: true });

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  console.log(`Seedspire handed in at ${outDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: dossier.json was not written: ${err.message}`);
    process.exit(1);
  }
  throw err;
}
