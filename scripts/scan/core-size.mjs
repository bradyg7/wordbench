import { isTestFile, moduleOf } from './rust.mjs';

export const LIMIT = 400;
export const LIST = 'scripts/scan/core-size.json';

export const about = {
  name: 'core-size',
  rule: `A module holds at most ${LIMIT} lines of code, tests and blank lines not counted, unless ${LIST} gives its reason and the three other shapes considered; a listed size is a ratchet and may only go down.`,
};

export function check() {
  return [];
}

export function codeLines({ code }) {
  return code.split('\n').filter((line) => line.trim()).length;
}

export function publicPieces({ code }) {
  return [...code.matchAll(/\bpub\b(?!\s*\()/g)].length;
}

export function modules(files) {
  const found = new Map();
  for (const { path, file } of files) {
    const name = moduleOf(path);
    if (!name || isTestFile(path)) continue;
    const m = found.get(name) ?? { name, path, lines: 0, pieces: 0, files: 0 };
    if (/(^|\/)mod\.rs$/.test(path) || path === `${name}.rs`) m.path = path;
    m.lines += codeLines(file);
    m.pieces += publicPieces(file);
    m.files += 1;
    found.set(name, m);
  }
  return [...found.values()].sort((a, b) => b.lines - a.lines);
}

export function checkAll(files, listed = {}) {
  const found = [];
  const all = modules(files);
  const flag = (path, message) => found.push({ path, line: 1, message });
  for (const m of all) {
    const entry = listed[m.name];
    if (!entry) {
      if (m.lines > LIMIT) flag(m.path, `the ${m.name} module is ${m.lines} lines (the limit is ${LIMIT}); make it smaller, or list it in ${LIST} with its reason and three other shapes`);
      continue;
    }
    if (m.lines <= LIMIT) flag(m.path, `the ${m.name} module is ${m.lines} lines, inside the limit; take it off ${LIST}`);
    else if (m.lines > entry.lines) flag(m.path, `the ${m.name} module grew from ${entry.lines} to ${m.lines} lines; a listed size may only go down`);
    else if (m.lines < entry.lines) flag(m.path, `the ${m.name} module shrank to ${m.lines} lines; lower its number in ${LIST} to ${m.lines}`);
    if (typeof entry.reason !== 'string' || !entry.reason.trim()) flag(m.path, `${LIST} gives no reason for the ${m.name} module's size`);
    const instead = Array.isArray(entry.instead) ? entry.instead.filter((s) => typeof s === 'string' && s.trim()) : [];
    if (instead.length !== 3) flag(m.path, `${LIST} must give three other shapes considered for the ${m.name} module, each with why not`);
  }
  for (const name of Object.keys(listed)) {
    if (!all.some((m) => m.name === name)) flag(LIST, `${LIST} lists ${name}, but no module has that name; take it off`);
  }
  return found;
}
