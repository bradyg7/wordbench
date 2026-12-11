// Each scan is its own file so it can be proven alone (core.test.mjs) and later moved to brady-skills alone; this one
// reads each file once for all of them.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readRust } from './rust.mjs';
import * as layers from './core-layers.mjs';
import * as disk from './core-disk.mjs';
import * as database from './core-database.mjs';
import * as noCrash from './core-no-crash.mjs';
import * as size from './core-size.mjs';
import * as typed from './core-typed.mjs';
import * as noHistory from './core-no-history.mjs';
import * as names from './core-names.mjs';

export const SCANS = [layers, disk, database, noCrash, size, typed, noHistory, names];

export function problemsIn(path, text, scans = SCANS) {
  const file = readRust(text);
  return scans.flatMap((scan) => scan.check(path, file).map((f) => ({ scan: scan.about.name, path, ...f })));
}

function rustFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return rustFiles(path);
    return entry.name.endsWith('.rs') ? [path] : [];
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const src = fileURLToPath(new URL('../../crates/wb-core-next/src', import.meta.url));
  const problems = rustFiles(src).flatMap((file) => problemsIn(relative(src, file).replace(/\\/g, '/'), readFileSync(file, 'utf8')));
  for (const p of problems) console.log(`crates/wb-core-next/src/${p.path}:${p.line}  [${p.scan}] ${p.message}`);
  if (problems.length) {
    console.log(`\n${problems.length} problem(s). The rules:`);
    for (const scan of SCANS) console.log(`  ${scan.about.name}: ${scan.about.rule}`);
    process.exit(1);
  }
  console.log(`The rebuilt core keeps all ${SCANS.length} rules.`);
}
