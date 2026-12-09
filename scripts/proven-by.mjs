// A design folder's "proven by" lines name tests by their titles: `ui/unit/x.test.ts` ("a title", "another"). A title
// that is renamed or removed leaves the line pointing at nothing, and a hand grep can miss it (escaped apostrophes). This
// checks every quoted name that follows a test file's path in a "proven by" line of design/features/*/README.md is the
// title of a test in that file, and that the file exists. Names a missing one with its README line. The S4 retro,
// 2026-12-07.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const TEST_FILE = /`((?:ui|crates|scripts|site)\/[^`]+\.(?:test\.ts|spec\.ts|test\.mjs|rs))`/g;

/** The titles of every test in a file's source: test('…'), it("…"), test.describe(`…`), and Rust's fn names. */
export function titles(source) {
  const out = new Set();
  const js = /\b(?:test|it|describe)(?:\.\w+)*\(\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g;
  for (const m of source.matchAll(js)) out.add(m[2].replace(/\\(.)/g, '$1'));
  for (const m of source.matchAll(/\bfn\s+(\w+)\s*\(/g)) out.add(m[1]);
  return out;
}

/**
 * The names a "proven by" line cites, per file: a quoted string just after `(`, `, ` or `; ` in the text that follows a
 * test file's path, up to the next path. Quotes inside an explanation ("…": what it shows) are not names.
 */
export function cited(line) {
  const at = line.indexOf('proven by');
  if (at < 0) return [];
  const text = line.slice(at);
  const paths = [...text.matchAll(TEST_FILE)];
  return paths.map((p, i) => {
    const end = i + 1 < paths.length ? paths[i + 1].index : text.length;
    const chunk = text.slice(p.index + p[0].length, end);
    // a name may hold quotes of its own ("says "With" instead", or \"New one\"): it ends at a quote followed by , ; ) : or " ("
    const names = [...chunk.matchAll(/(?:\(|, |; )"(.+?)"(?=[,;):]|$| \()/g)].map((m) => m[1].replace(/\\"/g, '"'));
    return { file: p[1], names };
  });
}

/** Every cited name that is not a test title in its file, or whose file is missing, as "README:line: why". */
export function check(root, readmes) {
  const problems = [];
  const cache = new Map();
  const load = (file) => {
    if (!cache.has(file)) {
      const path = join(root, file);
      cache.set(file, existsSync(path) ? titles(readFileSync(path, 'utf8')) : null);
    }
    return cache.get(file);
  };
  for (const readme of readmes) {
    readFileSync(join(root, readme), 'utf8').split('\n').forEach((line, i) => {
      for (const { file, names } of cited(line)) {
        const found = load(file);
        if (found === null) { problems.push(`${readme}:${i + 1}: ${file} does not exist`); continue; }
        for (const name of names) {
          if (!found.has(name)) problems.push(`${readme}:${i + 1}: no test "${name}" in ${file}`);
        }
      }
    });
  }
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const readmes = readdirSync(join(root, 'design/features'), { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(root, 'design/features', d.name, 'README.md')))
    .map((d) => `design/features/${d.name}/README.md`);
  const problems = check(root, readmes);
  for (const p of problems) console.log(p);
  if (problems.length) {
    console.log(`${problems.length} "proven by" name(s) point at no test: rename the line or the test so they match.`);
    process.exit(1);
  }
  console.log(`Every "proven by" name is a test (${readmes.length} design folders).`);
}
