import { lineOf } from './rust.mjs';

export const about = {
  name: 'core-names',
  rule: 'No module, type or function is named with a retired word (marks, threads, library, shelf …).',
};

export const RETIRED = {
  mark: 'annotation',
  markup: 'annotation',
  thread: 'folder',
  library: 'study folder (the files) or folder (colored)',
  shelf: 'unfiled',
  inbox: 'unfiled',
  unsorted: 'unfiled',
  journal: 'notebook',
  workbook: 'notebook',
  callout: 'key point',
  bookmark: 'save',
  desk: 'pane',
  dock: 'strip',
  taskbar: 'strip',
  snackbar: 'toast',
  modal: 'prompt',
  pencil: 'underline',
  finding: 'feedback',
  place: 'reference (or save, for a set item)',
};

const VERB = /^mark_(as|seen|read|done|dirty|clean|unread)(_|$)/i;
const words = (name) => name.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase().split('_').filter(Boolean);
const retired = (word) => RETIRED[word] ? word : RETIRED[word.replace(/s$/, '')] ? word.replace(/s$/, '') : null;

export function check(path, { code }) {
  const found = [];
  for (const part of path.replace(/\\/g, '/').replace(/\.rs$/, '').split('/')) {
    for (const w of words(part)) {
      const r = retired(w);
      if (r) found.push({ line: 1, message: `the file name says “${w}”; the glossary word is ${RETIRED[r]}` });
    }
  }
  for (const m of code.matchAll(/\b(?:fn|struct|enum|mod|trait|type|const|static|union|let(?:\s+mut)?)\s+(\w+)|\b([A-Z][A-Za-z0-9]*[a-z][A-Za-z0-9]*)\b/g)) {
    const name = m[1] ?? m[2];
    if (VERB.test(name)) continue;
    for (const w of words(name)) {
      const r = retired(w);
      if (r) found.push({ line: lineOf(code, m.index + m[0].lastIndexOf(name)), message: `${name} uses “${w}”; the glossary word is ${RETIRED[r]}` });
    }
  }
  return found;
}
