import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lineOf, readRust } from './rust.mjs';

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

const LABELS = /\*(?:Avoid|In code|From|See|Decided):\*/g;
const NAME = /\b(?:fn|struct|enum|mod|trait|type|const|static|union|let(?:\s+mut)?)\s+(\w+)|\b([A-Z][A-Za-z0-9]*[a-z][A-Za-z0-9]*)\b/g;

function splitTop(text, separator) {
  const parts = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '(' || text[i] === '[') depth++;
    else if (text[i] === ')' || text[i] === ']') depth--;
    else if (depth === 0 && text[i] === separator) { parts.push(text.slice(from, i)); from = i + 1; }
  }
  parts.push(text.slice(from));
  return parts;
}

function avoidedIn(clause, glossaryWord) {
  const cut = splitTop(splitTop(clause, ';')[0], ':')[0].replace(/\.\s*$/, '');
  const found = [];
  for (const piece of splitTop(cut, ',')) {
    const item = piece.trim();
    if (!item || /^which\b/.test(item)) continue;
    const open = item.indexOf('(');
    const close = item.lastIndexOf(')');
    const qualifier = open >= 0 && close > open ? item.slice(open + 1, close).trim() || null : null;
    for (const name of (open >= 0 ? item.slice(0, open) : item).split(/\s+or\s+/)) {
      const term = name.trim().replace(/[`*]/g, '').toLowerCase();
      if (!term) continue;
      found.push({ term, words: words(term.replace(/[^a-z0-9]+/g, '_')), glossaryWord, qualifier });
    }
  }
  return found;
}

export function avoidedFrom(glossary) {
  const body = glossary.split(/^## Named states\s*$/m)[0];
  const found = [];
  for (const part of body.split(/^(?=### )/m)) {
    const head = part.match(/^### (.+)/);
    if (!head) continue;
    const entry = part.slice(head[0].length).replace(/\s+/g, ' ');
    const labels = [...entry.matchAll(LABELS)];
    labels.forEach((label, i) => {
      if (label[0] !== '*Avoid:*') return;
      const end = i + 1 < labels.length ? labels[i + 1].index : entry.length;
      found.push(...avoidedIn(entry.slice(label.index + label[0].length, end).trim(), head[1].replace(/`/g, '').trim()));
    });
  }
  return found;
}

const same = (token, word) => token === word || token === `${word}s`;

function matchesIn(tokens, avoided) {
  const found = [];
  for (const a of avoided) {
    for (let i = 0; i + a.words.length <= tokens.length; i++) {
      if (a.words.every((w, k) => same(tokens[i + k], w))) found.push({ a, from: i, to: i + a.words.length });
    }
  }
  return found.filter((m) => !found.some((o) => o !== m && o.from <= m.from && o.to >= m.to && o.to - o.from > m.to - m.from));
}

function wordsOf(group, term) {
  return group.map((a) => (a.qualifier ? `${a.glossaryWord} (${a.qualifier})` : a.glossaryWord)).filter((x, i, all) => all.indexOf(x) === i).join(' or ');
}

export function namesIn(avoided, path, { code }) {
  const found = [];
  const report = (line, name, tokens, where) => {
    const hits = matchesIn(tokens, avoided);
    for (const term of new Set(hits.map((m) => m.a.term))) {
      const group = hits.filter((m) => m.a.term === term).map((m) => m.a);
      const first = group[0];
      found.push({
        line,
        name,
        term,
        qualifier: group.map((a) => a.qualifier).find(Boolean) ?? null,
        glossaryWords: group.map((a) => a.glossaryWord).filter((x, i, all) => all.indexOf(x) === i),
        message: `${where} uses “${first.term}”; the glossary word is ${wordsOf(group, term)}`,
      });
    }
  };
  for (const part of path.replace(/\\/g, '/').replace(/\.rs$/, '').split('/')) report(1, part, words(part), `the file name ${part}`);
  for (const m of code.matchAll(NAME)) {
    const name = m[1] ?? m[2];
    if (VERB.test(name)) continue;
    report(lineOf(code, m.index + m[0].lastIndexOf(name)), name, words(name), name);
  }
  return found;
}

function rustFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return rustFiles(path);
    return entry.name.endsWith('.rs') ? [path] : [];
  });
}

function listHits() {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const avoided = avoidedFrom(readFileSync(join(root, 'GLOSSARY.md'), 'utf8'));
  const byTerm = new Map();
  for (const crate of ['wb-core-next', 'wb-cli-next']) {
    for (const file of rustFiles(join(root, 'crates', crate, 'src'))) {
      const path = relative(join(root, 'crates', crate, 'src'), file).replace(/\\/g, '/');
      for (const hit of namesIn(avoided, path, readRust(readFileSync(file, 'utf8')))) {
        const list = byTerm.get(hit.term) ?? [];
        list.push({ ...hit, file: `crates/${crate}/src/${path}` });
        byTerm.set(hit.term, list);
      }
    }
  }
  let total = 0;
  for (const [term, list] of [...byTerm].sort(([a], [b]) => a.localeCompare(b))) {
    console.log(`\n${term}  (glossary word: ${[...new Set(list.flatMap((h) => h.glossaryWords))].join(', ')})  ${list.length} hit(s)`);
    for (const h of list) {
      console.log(`  ${h.file}:${h.line}  ${h.name}${h.qualifier ? `  [qualifier: ${h.qualifier}]` : ''}`);
      total++;
    }
  }
  console.log(`\n${total} hit(s) for ${byTerm.size} avoided word(s) from ${avoided.length} listed.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--list')) listHits();
  else console.log('Use --list to print every hit on the rebuilt core and CLI.');
}
