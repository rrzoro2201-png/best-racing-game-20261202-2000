// Senja Grand Prix — hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ from beside this file into the output directory (/output in
// the grader, MAKEFUN_OUTPUT_DIR elsewhere) and writes dossier.json with the vendored
// make.fun library, so the judge reads exactly the game and screenshots in this repository.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: dossier text, screenshot count/size, and the game tree's limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

if (!existsSync(join(here, 'game', 'index.html'))) {
  console.error('main.ts: game/index.html is missing beside this file; nothing to hand in.');
  process.exitCode = 1;
} else {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }

  try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shotCount = readdirSync(join(out, 'screenshots')).filter((name) => !name.startsWith('.')).length;
  console.log(`main.ts: handed in Senja Grand Prix — game/ copied, ${shotCount} screenshot(s), dossier.json ${Buffer.byteLength(dossier)} bytes.`);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: buildDossier refused this entry: ${err.message}`);
    console.error(refusalHints(out));
    process.exitCode = 1;
  }
}

/** Plain-language hints for the common refusals: screenshot count/size and game tree size. */
function refusalHints(dir: string): string {
  const lines: string[] = [];
  const shotsDir = join(dir, 'screenshots');
  if (existsSync(shotsDir)) {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.'));
    lines.push(`screenshots/: ${shots.length} file(s) (max ${caps.screenshots?.max ?? 4})`);
    for (const name of shots) {
      const bytes = statSync(join(shotsDir, name)).size;
      const over = bytes > (caps.screenshots?.max_bytes ?? 262144) ? ' — OVER the 256 KiB cap' : '';
      lines.push(`  ${name}: ${bytes} bytes${over}`);
    }
  } else {
    lines.push('screenshots/: missing');
  }
  let files = 0;
  let bytes = 0;
  const walk = (path: string): void => {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      files += 1;
      if (entry.isDirectory()) walk(join(path, entry.name));
      else bytes += statSync(join(path, entry.name)).size;
    }
  };
  const gameDir = join(dir, 'game');
  if (existsSync(gameDir)) {
    walk(gameDir);
    lines.push(`game/: ${files} entries, ${bytes} bytes (max ${caps.game_max_files} entries, ${caps.game_max_bytes} bytes)`);
    const index = join(gameDir, 'index.html');
    lines.push(existsSync(index) ? `game/index.html: ${statSync(index).size} bytes` : 'game/index.html: MISSING');
  } else {
    lines.push('game/: missing');
  }
  return lines.join('\n');
}
