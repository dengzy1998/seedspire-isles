// Seedspire's hand-in. Copies game/ and screenshots/ into the output directory, then writes
// dossier.json with the kit's library. Node 22+, standard library only, no build step.

import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const OUTPUT = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The bounty's caps: a 160 KiB source text, 4 screenshots of at most 256 KiB each,
// 993 entries and 48 MiB under game/.
const CAPS = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1_000,
};

async function handIn(): Promise<void> {
  await mkdir(OUTPUT, { recursive: true });
  for (const dir of ['game', 'screenshots']) {
    const target = join(OUTPUT, dir);
    await rm(target, { recursive: true, force: true });
    await cp(join(ROOT, dir), target, { recursive: true });
  }

  const dossier = buildDossier(OUTPUT, CAPS);
  if (dossier.byteLength > 1_500_000) {
    throw new Error(`dossier.json is ${dossier.byteLength} bytes, over the judge's 1.5 MiB reading cap`);
  }
  await writeFile(join(OUTPUT, 'dossier.json'), dossier);
  console.log(`wrote ${join(OUTPUT, 'dossier.json')} (${dossier.byteLength} bytes)`);
}

handIn().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
