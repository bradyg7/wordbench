import { isTestFile, moduleOf } from './rust.mjs';

export const LIST = 'scripts/scan/core-unwired.json';
export const CALLERS = ['app/src-tauri', 'crates/wb-cli'];
export const STARTING_LIST = ['annotation', 'annotation_move', 'bible', 'legend', 'margin_note', 'reference', 'study_folder', 'style'];

export const about = {
  name: 'core-wired',
  rule: `A rebuilt module must be used from ${CALLERS.join(' or ')}, unless ${LIST} lists it as not yet wired; the list may only shrink, and a wired module still on it must come off.`,
};

export function check() {
  return [];
}

function publicModules(files) {
  const lib = files.find((f) => f.path === 'lib.rs');
  return new Set(lib ? [...lib.file.code.matchAll(/\bpub\s+mod\s+(\w+)/g)].map((m) => m[1]) : []);
}

function usedBy(name, callers) {
  const direct = new RegExp(`\\bwb_core_next::${name}\\b`);
  const grouped = new RegExp(`\\bwb_core_next::\\{[^}]*\\b${name}\\b`);
  return callers.some(({ code }) => direct.test(code) || grouped.test(code));
}

export function checkAll(files, given = {}) {
  const { unwired = [], callers = [] } = given;
  const found = [];
  const flag = (path, message) => found.push({ path, line: 1, message });
  const open = publicModules(files);
  const names = new Map();
  for (const { path } of files) {
    const name = moduleOf(path);
    if (name && !isTestFile(path) && open.has(name) && (!names.has(name) || /(^|\/)mod\.rs$/.test(path) || path === `${name}.rs`)) names.set(name, path);
  }
  for (const [name, path] of names) {
    const wired = usedBy(name, callers);
    const listed = unwired.includes(name);
    if (!wired && !listed) flag(path, `the ${name} module is used from neither ${CALLERS.join(' nor ')}; wire it in the same loop that builds it`);
    if (wired && listed) flag(LIST, `the ${name} module is wired now; take it off ${LIST}`);
  }
  for (const name of unwired) {
    if (!names.has(name)) flag(LIST, `${LIST} lists ${name}, but no public module has that name; take it off`);
    else if (!STARTING_LIST.includes(name)) flag(LIST, `${LIST} may only shrink: ${name} was never on it`);
  }
  return found;
}
