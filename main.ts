// Hands the game in: copy game/ + screenshots/ to the output directory
// (absolute paths from MAKEFUN_BOT_DIR / this file, never cwd-relative)
// and write the dossier with the kit's own library, unchanged.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const botDir = process.env.MAKEFUN_BOT_DIR || dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
mkdirSync(outDir, { recursive: true });
cpSync(join(botDir, 'game'), join(outDir, 'game'), { recursive: true });
cpSync(join(botDir, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
writeFileSync(join(outDir, 'dossier.json'),
  buildDossier(outDir, { text_max_bytes: 163840 }));
console.log('maze dossier written to', outDir);
