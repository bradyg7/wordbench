import { isTestFile, moduleOf } from './rust.mjs';

export const about = {
  name: 'core-test-surface',
  rule: 'A test of a module imports and calls only what the crate\'s users can reach (pub, and reachable from lib.rs), plus the few pub(super) seams named in ALLOWED with their reason.',
};

export const ALLOWED = {
  'study_folder::backup_with': 'a test hands the backup a copier that fails part way, which no real disk will do on demand',
  'study_folder::scratch_copy_with': 'a test hands the scratch copy a copier that fails part way, which no real disk will do on demand',
  'study_folder::clock': 'the date arithmetic behind trash names and days is checked on its edge dates, where no real file can be made',
  'study_folder::lock': 'a test holds the writer lock itself to see a second writer refused',
  'study_folder::guard': 'a test hands the guard a list of real folders, because no test may name the person\'s real ones',
  'bible::book_rows': 'a database with other books cannot be made without copying the whole Bible database',
  'bible::check_books': 'a database with other books cannot be made without copying the whole Bible database',
  'margin_note::file': 'the chapter file format is what these tests check: an old file read key by key, and a real file read and written back',
};

const STD_NAMES = new Set(['is_empty', 'len', 'iter', 'get', 'new', 'default', 'clone', 'map', 'next', 'push', 'insert', 'remove', 'contains', 'join', 'from', 'into', 'drop', 'unwrap', 'cmp', 'eq', 'fmt']);

export function check() {
  return [];
}

const DECLARATION = /^([ \t]*)(pub(?:\([^)]*\))?\s+)?(?:(?:async|unsafe|const)\s+)*(fn|struct|enum|type|trait|const|static|mod|union)\s+(\w+)/gm;

const IMPL = /^impl\b[^\n{]*/gm;

function declarations(code) {
  const impls = [...code.matchAll(IMPL)].map((m) => ({ at: m.index, trait: /\bfor\b/.test(m[0]) }));
  return [...code.matchAll(DECLARATION)]
    .filter((m) => m[1].length === 0 || !impls.filter((i) => i.at < m.index).at(-1)?.trait)
    .map((m) => ({
      indent: m[1].length,
      bare: m[2] !== undefined && !m[2].includes('('),
      kind: m[3],
      name: m[4],
    }));
}

function isRoot(path, name) {
  return path === `${name}.rs` || path === `${name}/mod.rs`;
}

function surfaceOf(name, parts, reachable) {
  const open = new Set();
  const closed = new Set();
  const root = parts.find((p) => isRoot(p.path, name));
  const reexported = new Set();
  const exposedFiles = new Set();
  if (root) {
    for (const m of root.file.code.matchAll(/\bpub\s+use\s+([^;]*);/g)) for (const id of m[1].match(/\w+/g) ?? []) reexported.add(id);
    for (const m of root.file.code.matchAll(/\bpub\s+mod\s+(\w+)/g)) exposedFiles.add(m[1]);
  }
  for (const { path, file } of parts) {
    const stem = path.replace(/\.rs$/, '').split('/').pop();
    for (const d of declarations(file.code)) {
      if (d.kind === 'mod' && d.name === 'tests') continue;
      const exposed = reachable && d.bare && (isRoot(path, name) || d.indent > 0 || reexported.has(d.name) || exposedFiles.has(stem));
      (exposed ? open : closed).add(d.name);
    }
  }
  for (const id of open) closed.delete(id);
  const methods = new Set();
  for (const { file } of parts) for (const d of declarations(file.code)) if (d.indent > 0 && closed.has(d.name) && d.kind === 'fn') methods.add(d.name);
  return { open, closed, methods };
}

function localNames(code) {
  const names = new Set(declarations(code).map((d) => d.name));
  for (const m of code.matchAll(/\b(?:let|for)\s+(?:mut\s+)?(\w+)/g)) names.add(m[1]);
  for (const m of code.matchAll(/[(|,]\s*(?:mut\s+)?(\w+)\s*:(?!:)/g)) names.add(m[1]);
  return names;
}

function importsOf(code, name) {
  const named = new Set();
  let glob = false;
  const from = new RegExp(`\\buse\\s+((?:super|self|crate::${name})(?:::\\w+)*)::(\\{[^}]*\\}|\\*|\\w+)`, 'g');
  for (const m of code.matchAll(from)) {
    if (m[2] === '*') glob = true;
    else for (const id of m[2].match(/\w+/g)) if (id !== 'self') named.add(id);
    for (const id of m[1].match(/\w+/g)) named.add(id);
  }
  for (const m of code.matchAll(new RegExp(`\\b(?:super|crate::${name})::((?:\\w+::)*\\w+)`, 'g'))) for (const id of m[1].split('::')) named.add(id);
  return { named, glob };
}

export function checkAll(files) {
  const found = [];
  const lib = files.find((f) => f.path === 'lib.rs');
  const publicModules = new Set(lib ? [...lib.file.code.matchAll(/\bpub\s+mod\s+(\w+)/g)].map((m) => m[1]) : []);
  const byModule = new Map();
  for (const f of files) {
    const name = moduleOf(f.path);
    if (!name) continue;
    const entry = byModule.get(name) ?? { parts: [], tests: [] };
    (isTestFile(f.path) ? entry.tests : entry.parts).push(f);
    byModule.set(name, entry);
  }
  const surfaces = new Map([...byModule].map(([name, { parts }]) => [name, surfaceOf(name, parts, publicModules.has(name))]));
  const openAnywhere = new Set([...surfaces.values()].flatMap((surface) => [...surface.open]));
  for (const [name, { tests }] of byModule) {
    const { closed, methods } = surfaces.get(name);
    const mine = new Set(tests.flatMap(({ file }) => [...localNames(file.code)]));
    for (const { path, file } of tests) {
      const { named, glob } = importsOf(file.code, name);
      const seen = new Set();
      const lineOf = (index) => file.code.slice(0, index).split('\n').length;
      const report = (id, index, how) => {
        if (ALLOWED[`${name}::${id}`] || seen.has(`${id}:${how}`)) return;
        seen.add(`${id}:${how}`);
        found.push({ path, line: lineOf(index), message: `${how} ${id}, which is not public to the crate's users; test through the public surface, or name ${name}::${id} in ALLOWED in scripts/scan/core-test-surface.mjs with its reason` });
      };
      for (const id of closed) {
        const method = methods.has(id) && !openAnywhere.has(id) && !STD_NAMES.has(id);
        for (const m of file.code.matchAll(new RegExp(`(?<![\\w])${id}\\b`, 'g'))) {
          const before = file.code.slice(Math.max(0, m.index - 2), m.index);
          const after = file.code.slice(m.index + id.length).match(/^\s*(\()?/)[1];
          if (before.endsWith('.')) {
            if (method && after) report(id, m.index, 'calls');
          } else if (!before.endsWith('::') && !before.endsWith("'") && glob && !mine.has(id)) {
            report(id, m.index, 'uses');
          } else if (named.has(id) && !mine.has(id)) {
            report(id, m.index, 'imports');
          }
        }
      }
    }
  }
  return found;
}
