import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readRust } from './rust.mjs';
import * as layers from './core-layers.mjs';
import * as disk from './core-disk.mjs';
import * as database from './core-database.mjs';
import * as noCrash from './core-no-crash.mjs';
import * as depth from './core-depth.mjs';
import * as testSurface from './core-test-surface.mjs';
import * as wired from './core-wired.mjs';
import * as typed from './core-typed.mjs';
import * as noComments from './core-no-comments.mjs';
import { commentsInJs } from './js.mjs';
import * as names from './core-names.mjs';
import * as everyKind from './core-every-kind.mjs';

export const SCANS = [layers, disk, database, noCrash, depth, typed, noComments, names, everyKind, testSurface, wired];
export const CLI_SCANS = [noCrash, typed, noComments, names];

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

export function problemsAcross(files, lists, scans = SCANS) {
  return scans.flatMap((scan) =>
    scan.checkAll ? scan.checkAll(files.map(({ path, text }) => ({ path, file: readRust(text) })), lists[scan.about.name]).map((f) => ({ scan: scan.about.name, ...f })) : [],
  );
}

export function problemsInScan(path, text) {
  return noComments.check(path, { comments: commentsInJs(text) }).map((f) => ({ scan: noComments.about.name, path, ...f }));
}

function scanFiles(dir) {
  return readdirSync(dir).filter((name) => /^(core.*|rust|js)\.mjs$/.test(name));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const src = fileURLToPath(new URL('../../crates/wb-core-next/src', import.meta.url));
  const here = fileURLToPath(new URL('.', import.meta.url));
  const files = rustFiles(src).map((file) => ({ path: relative(src, file).replace(/\\/g, '/'), text: readFileSync(file, 'utf8') }));
  const root = fileURLToPath(new URL('../..', import.meta.url));
  const listIn = (name, fallback) => (existsSync(join(root, name)) ? JSON.parse(readFileSync(join(root, name), 'utf8')) : fallback);
  const callers = wired.CALLERS.flatMap((dir) => (existsSync(join(root, dir)) ? rustFiles(join(root, dir)) : [])).map((file) => ({ path: relative(root, file).replace(/\\/g, '/'), code: readRust(readFileSync(file, 'utf8')).code }));
  const lists = { [depth.about.name]: listIn(depth.LIST, {}), [wired.about.name]: { unwired: listIn(wired.LIST, []), callers } };
  const inSrc = (p) => (p.path.startsWith('scripts/') ? p : { ...p, path: `crates/wb-core-next/src/${p.path}` });
  const cliRoot = fileURLToPath(new URL('../../crates/wb-cli-next', import.meta.url));
  const cliFiles = ['src', 'tests'].flatMap((dir) =>
    existsSync(join(cliRoot, dir))
      ? rustFiles(join(cliRoot, dir)).map((file) => ({ path: relative(cliRoot, file).replace(/\\/g, '/'), text: readFileSync(file, 'utf8') }))
      : [],
  );
  const inCli = (p) => ({ ...p, path: `crates/wb-cli-next/${p.path}` });
  if (process.argv.includes('--depth')) {
    console.log('module           lines (information only)  public pieces  borrowed internals  files');
    for (const m of depth.modules(files.map(({ path, text }) => ({ path, file: readRust(text) })))) {
      console.log(`${m.name.padEnd(16)} ${String(m.lines).padStart(24)}  ${String(m.pieces).padStart(13)}  ${String(m.borrowed.length).padStart(18)}  ${String(m.files).padStart(5)}`);
      for (const item of m.borrowed) console.log(`    borrows ${item}`);
    }
    process.exit(0);
  }
  const problems = [
    ...files.flatMap(({ path, text }) => problemsIn(path, text)).map(inSrc),
    ...problemsAcross(files, lists).map(inSrc),
    ...cliFiles.flatMap(({ path, text }) => problemsIn(path.replace(/^src\//, ''), text, CLI_SCANS).map((p) => ({ ...p, path }))).map(inCli),
    ...scanFiles(here).flatMap((file) => problemsInScan(`scripts/scan/${file}`, readFileSync(join(here, file), 'utf8'))),
  ];
  for (const p of problems) console.log(`${p.path}:${p.line}  [${p.scan}] ${p.message}`);
  if (problems.length) {
    console.log(`\n${problems.length} problem(s). The rules:`);
    for (const scan of SCANS) console.log(`  ${scan.about.name}: ${scan.about.rule}`);
    process.exit(1);
  }
  console.log(`The rebuilt core keeps all ${SCANS.length} rules.`);
}
