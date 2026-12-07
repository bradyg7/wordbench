// A listener on the document or the window that is registered when a module loads runs for every page that imports the
// module, in the order the imports happen, before anything has mounted: S5's Esc bug came from tablist.ts doing this (its
// Esc closed a list before the drag had a chance to take its own Esc back). In ui/src/shell a listener on `document` or
// `window` is registered from a mount function the window calls once, in an order it chooses. This fails, naming file:line,
// on any line there that starts at column 0 with `document.addEventListener` or `window.addEventListener`. The S5 retro,
// 2026-12-07.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const AT_IMPORT = /^(document|window)\.addEventListener\(/;

/** Every top-level (column 0) document/window listener in the given sources, as "file:line: the line". */
export function findImportListeners(sources) {
  const found = [];
  for (const [file, text] of Object.entries(sources)) {
    text.split(/\r?\n/).forEach((line, i) => {
      if (AT_IMPORT.test(line)) found.push(`${file}:${i + 1}: ${line.trim()}`);
    });
  }
  return found;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const dir = join(root, 'ui/src/shell');
  const sources = {};
  for (const name of readdirSync(dir).filter((n) => n.endsWith('.ts'))) sources[`ui/src/shell/${name}`] = readFileSync(join(dir, name), 'utf8');
  const problems = findImportListeners(sources);
  for (const p of problems) console.log(p);
  if (problems.length) {
    console.log(`${problems.length} listener(s) on the document or window are registered when the module loads: move each into a mount function the window calls once.`);
    process.exit(1);
  }
  console.log(`No shell module registers a document or window listener when it loads (${Object.keys(sources).length} files).`);
}
