import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { commentsInJs } from './js.mjs';
import { readRust } from './rust.mjs';

export const about = {
  name: 'new-comments',
  rule: 'No new comments in any code file (the person, 2026-12-11): names, tests and the commit carry the reasons. Old comments stay until their lines are rewritten.',
};

const SLASH_FILES = /\.(m?js|cjs|ts|tsx|css)$/;
const HASH_FILES = /\.(ps1|psm1|sh)$/;

export function commentsIn(path, text) {
  if (path.endsWith('.rs')) return readRust(text).comments;
  if (SLASH_FILES.test(path)) return commentsInJs(text);
  if (HASH_FILES.test(path) || !path.includes('.') && text.startsWith('#!')) return hashComments(text);
  return [];
}

function hashComments(text) {
  const comments = [];
  let inBlock = false;
  text.split('\n').forEach((raw, n) => {
    const line = raw.trim();
    if (inBlock || line.startsWith('<#')) {
      comments.push({ line: n + 1, text: raw });
      inBlock = !line.includes('#>');
    } else if (line.startsWith('#') && !(n === 0 && line.startsWith('#!')) && !/^#requires\b/i.test(line)) {
      comments.push({ line: n + 1, text: raw });
    }
  });
  return comments;
}

export function addedComments(path, text, addedLines) {
  const added = new Set(addedLines);
  return commentsIn(path, text)
    .filter(({ line }) => added.has(line))
    .map(({ line }) => ({ scan: about.name, path, line, message: 'adds a comment; say it with a name, a test or the commit instead' }));
}

export function addedLinesFromDiff(diff) {
  const byFile = new Map();
  let file = null;
  for (const line of diff.split('\n')) {
    const target = line.match(/^\+\+\+ (?:b\/(.*)|\/dev\/null)$/);
    if (target) {
      file = target[1] ?? null;
      if (file) byFile.set(file, []);
      continue;
    }
    const hunk = line.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/);
    if (hunk && file) {
      const start = Number(hunk[1]);
      const count = hunk[2] === undefined ? 1 : Number(hunk[2]);
      for (let k = 0; k < count; k++) byFile.get(file).push(start + k);
    }
  }
  return byFile;
}

const git = (root, args) => execFileSync('git', ['-c', 'core.quotepath=off', ...args], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

function stagedProblems(root) {
  const added = addedLinesFromDiff(git(root, ['diff', '--cached', '-U0', '--no-color', '--diff-filter=AMR']));
  return [...added].flatMap(([path, lines]) => addedComments(path, git(root, ['show', `:${path}`]), lines));
}

export function baseProblems(root, base) {
  const added = addedLinesFromDiff(git(root, ['diff', `${base}...HEAD`, '-U0', '--no-color', '--diff-filter=AMR']));
  return [...added].flatMap(([path, lines]) => addedComments(path, git(root, ['show', `HEAD:${path}`]), lines));
}

function fileProblems(root, path) {
  if (!existsSync(resolve(root, path))) return [];
  const text = readFileSync(resolve(root, path), 'utf8');
  const tracked = git(root, ['ls-files', '--', path]).trim() !== '';
  const lines = tracked
    ? addedLinesFromDiff(git(root, ['diff', 'HEAD', '-U0', '--no-color', '--', path])).get(path) ?? []
    : text.split('\n').map((_, n) => n + 1);
  return addedComments(path, text, lines);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const root = fileURLToPath(new URL('../..', import.meta.url));
  const at = process.argv.indexOf('--file');
  const baseAt = process.argv.indexOf('--base');
  const problems = baseAt !== -1
    ? baseProblems(root, process.argv[baseAt + 1])
    : at === -1 ? stagedProblems(root) : fileProblems(root, process.argv[at + 1].replace(/\\/g, '/'));
  for (const p of problems) console.log(`${p.path}:${p.line}: ${p.scan}: ${p.message}`);
  if (problems.length) {
    console.log(`\n${about.rule}`);
    process.exit(1);
  }
}
