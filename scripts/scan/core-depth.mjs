import { isTestFile, moduleOf } from './rust.mjs';

export const LIST = 'scripts/scan/core-depth.json';

export const about = {
  name: 'core-depth',
  rule: `A module's public pieces and borrowed internals (the pub(crate) items of other modules it uses) are ratchets kept in ${LIST}: a count above its number fails, a count below it fails until the number is lowered; lines are information only.`,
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

const KEYWORDS = '(?:async\\s+|unsafe\\s+|const\\s+)*(?:fn|struct|enum|type|trait|const|static|union)';
const OWN_ITEM = new RegExp(`^( *)pub\\(crate\\)\\s+(${KEYWORDS})\\s+(\\w+)(?:<[^>]*>)?(\\(\\s*(?:&\\s*(?:'\\w+\\s+)?(?:mut\\s+)?)?(?:mut\\s+)?self\\b)?`, 'gm');
const IMPL = /^impl(?:<[^>]*>)?\s+(?:[\w:]+(?:<[^>]*>)?\s+for\s+)?(\w+)/gm;

function implAt(code, index) {
  let owner = null;
  for (const m of code.matchAll(IMPL)) {
    if (m.index > index) break;
    owner = m[1];
  }
  return owner;
}

export function internalsOf({ code }) {
  return [...code.matchAll(OWN_ITEM)].map((m) => ({
    name: m[3],
    method: m[1].length > 0,
    type: m[1].length > 0 ? implAt(code, m.index) : null,
    takesSelf: m[4] !== undefined,
  }));
}

function usedNames(code, owner) {
  const named = new Set();
  const grouped = new RegExp(`\\buse\\s+crate::${owner}\\b([^;]*);`, 'g');
  for (const m of code.matchAll(grouped)) for (const id of m[1].match(/\w+/g) ?? []) named.add(id);
  for (const m of code.matchAll(new RegExp(`\\b(?:crate::)?${owner}::(\\w+)`, 'g'))) named.add(m[1]);
  return named;
}

function methodUsed({ name, type, takesSelf }, code) {
  if (type && new RegExp(`\\b${type}::${name}\\b`).test(code)) return true;
  return takesSelf && new RegExp(`\\.${name}\\s*\\(`).test(code);
}

export function borrowedBy(module, byModule) {
  const mine = byModule.get(module);
  const found = new Set();
  for (const [owner, theirs] of byModule) {
    if (owner === module) continue;
    if (!new RegExp(`\\bcrate::${owner}\\b|\\bcrate::\\{[^}]*\\b${owner}\\b`).test(mine.code)) continue;
    const named = usedNames(mine.code, owner);
    for (const item of theirs.internals) {
      const used = item.method ? methodUsed(item, mine.code) : named.has(item.name);
      if (used) found.add(`${owner}::${item.name}`);
    }
  }
  return [...found].sort();
}

export function modules(files) {
  const byModule = new Map();
  for (const { path, file } of files) {
    const name = moduleOf(path);
    if (!name || isTestFile(path)) continue;
    const m = byModule.get(name) ?? { name, path, code: '', lines: 0, pieces: 0, files: 0, internals: [] };
    if (/(^|\/)mod\.rs$/.test(path) || path === `${name}.rs`) m.path = path;
    m.code += `${file.code}\n`;
    m.lines += codeLines(file);
    m.pieces += publicPieces(file);
    m.files += 1;
    m.internals.push(...internalsOf(file));
    byModule.set(name, m);
  }
  return [...byModule.values()]
    .map((m) => ({ ...m, borrowed: borrowedBy(m.name, byModule) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function checkAll(files, listed = {}) {
  const found = [];
  const all = modules(files);
  const flag = (path, message) => found.push({ path, line: 1, message });
  for (const m of all) {
    const entry = listed[m.name];
    const now = { pieces: m.pieces, borrowed: m.borrowed.length };
    if (!entry) {
      flag(m.path, `the ${m.name} module is not in ${LIST}; add it with pieces ${now.pieces} and borrowed ${now.borrowed}`);
      continue;
    }
    for (const [key, what] of [['pieces', 'public pieces'], ['borrowed', 'borrowed internals']]) {
      if (!Number.isInteger(entry[key])) flag(m.path, `${LIST} gives no number for the ${m.name} module's ${what}`);
      else if (now[key] > entry[key]) flag(m.path, `the ${m.name} module's ${what} rose from ${entry[key]} to ${now[key]}; make it shallower, or answer the rise in the review and raise the number in ${LIST}`);
      else if (now[key] < entry[key]) flag(m.path, `the ${m.name} module's ${what} fell to ${now[key]}; lower it in ${LIST} to ${now[key]}`);
    }
  }
  for (const name of Object.keys(listed)) {
    if (!all.some((m) => m.name === name)) flag(LIST, `${LIST} lists ${name}, but no module has that name; take it off`);
  }
  return found;
}
