// Rainline GP — the entry program (Node 22, standard library only).
//
// It hands the game in: it copies game/ and screenshots/ from the
// repository root into /output (or $MAKEFUN_OUTPUT_DIR outside the grader)
// and writes /output/dossier.json with buildDossier from the kit's vendored
// library.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//   node main.ts            (writes /output, the grader's directory)
//
// The grader runs this program twice and both runs must write the same
// bytes. This program copies files byte for byte and writes only what
// buildDossier returns — nothing in it carries a timestamp — so the two
// runs agree exactly.

import {
  copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync,
  readFileSync, writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES,
  INDEX_HTML_MAX_BYTES,
} from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const REPO = fileURLToPath(new URL('.', import.meta.url));
const OUT = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

// The gate's caps, straight from the bounty's RULES.txt: game/ holds at
// most 993 files and directories and 48 MiB in all, index.html at most
// 1 MiB, screenshots at most 4 images of 256 KiB each, and the dossier
// text at most 160 KiB.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function looksLikeImage(bytes: Buffer): boolean {
  if (bytes.subarray(0, 8).equals(PNG_MAGIC)) return true;
  return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

// Copy a tree of plain files. A symlink or special file stops the program
// loudly instead of being copied, because the gate refuses anything that
// is not a plain file or directory under game/.
function copyPlainTree(fromDir: string, toDir: string): void {
  mkdirSync(toDir, { recursive: true });
  for (const entry of readdirSync(fromDir, { withFileTypes: true })) {
    const from = join(fromDir, entry.name);
    const to = join(toDir, entry.name);
    if (entry.isDirectory()) copyPlainTree(from, to);
    else if (entry.isFile()) copyFileSync(from, to);
    else throw new Error(`refusing to copy ${from}: not a plain file or directory`);
  }
}

// Count every file and directory under a tree, and sum the files' bytes.
function treeStats(rootDir: string): { entries: number; bytes: number } {
  let entries = 0;
  let bytes = 0;
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      entries += 1;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) bytes += lstatSync(path).size;
    }
  };
  walk(rootDir);
  return { entries, bytes };
}

// A plain-English list of what is wrong, for the case buildDossier refuses
// the entry. It only runs after a refusal, so it never changes the output.
function findProblems(outDir: string): string[] {
  const problems: string[] = [];
  const gameDir = join(outDir, 'game');
  const shotsDir = join(outDir, 'screenshots');

  if (!existsSync(gameDir) || !lstatSync(gameDir).isDirectory()) {
    problems.push('game/ is missing or not a directory');
  } else {
    const indexPath = join(gameDir, 'index.html');
    if (!existsSync(indexPath)) {
      problems.push('game/index.html is missing');
    } else if (lstatSync(indexPath).size > INDEX_HTML_MAX_BYTES) {
      problems.push(`game/index.html is over ${INDEX_HTML_MAX_BYTES} bytes`);
    }
    const stats = treeStats(gameDir);
    if (stats.entries > 993) problems.push(`game/ holds ${stats.entries} entries (max 993)`);
    if (stats.bytes > 50331648) problems.push(`game/ holds ${stats.bytes} bytes (max 48 MiB)`);
  }

  if (!existsSync(shotsDir) || !lstatSync(shotsDir).isDirectory()) {
    problems.push('screenshots/ is missing or not a directory');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('screenshots/ holds no image');
    if (shots.length > DOSSIER_MAX_IMAGES) {
      problems.push(`screenshots/ holds ${shots.length} files (max ${DOSSIER_MAX_IMAGES})`);
    }
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      if (lstatSync(path).size > DOSSIER_MAX_BYTES) {
        problems.push(`screenshots/${name} is over ${DOSSIER_MAX_BYTES} bytes`);
      }
      if (!looksLikeImage(readFileSync(path))) {
        problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  }
  return problems;
}

mkdirSync(OUT, { recursive: true });
copyPlainTree(join(REPO, 'game'), join(OUT, 'game'));
if (existsSync(join(REPO, 'screenshots'))) {
  copyPlainTree(join(REPO, 'screenshots'), join(OUT, 'screenshots'));
}

try {
  const dossier = buildDossier(OUT, CAPS);
  writeFileSync(join(OUT, 'dossier.json'), dossier);
  console.log(`Rainline GP handed in: ${join(OUT, 'dossier.json')} (${dossier.length} bytes)`);
} catch (error) {
  if (error instanceof DossierError) {
    const problems = findProblems(OUT);
    console.error('Rainline GP was not handed in — buildDossier refused this entry:');
    for (const problem of problems.length > 0 ? problems : [error.message]) {
      console.error(`  ${problem}`);
    }
    console.error(`(buildDossier stopped at the first it met: ${error.message})`);
    process.exitCode = 1;
  } else {
    throw error;
  }
}
