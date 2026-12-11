import test from 'node:test';
import assert from 'node:assert/strict';
import { addedComments, addedLinesFromDiff } from './new-comments.mjs';

const lines = (text) => text.split('\n').map((_, n) => n + 1);

test('a new comment is refused in every kind of code file', () => {
  const bad = [
    ['measure/a.mjs', 'const a = 1; // why'],
    ['ui/src/a.ts', '/* block */\nconst a = 1;'],
    ['ui/a.css', '.a { color: red; } /* note */'],
    ['crates/x/src/a.rs', '/// doc\nfn a() {}'],
    ['measure/memory.ps1', '# what this does\n$a = 1'],
    ['measure/memory.ps1', '<#\nhelp\n#>\n$a = 1'],
    ['scripts/a.sh', '#!/bin/sh\n# step one\necho hi'],
    ['scripts/git-hooks/pre-commit', '#!/bin/sh\n# step one\necho hi'],
  ];
  for (const [path, text] of bad) assert.ok(addedComments(path, text, lines(text)).length > 0, `missed: ${path} ${text}`);
});

test('code without comments passes, and an old comment on an untouched line stays', () => {
  const good = [
    ['measure/a.mjs', "const url = 'https://example.com//x';\nconst half = total / 2;"],
    ['crates/x/src/a.rs', '#![warn(clippy::all)]\n#[derive(Debug)]\nstruct A;'],
    ['measure/memory.ps1', '#Requires -Version 5\n$n = $args.Count'],
    ['scripts/a.sh', '#!/bin/sh\necho "${#1}"'],
    ['package.json', '{ "a": "// not code" }'],
    ['docs/a.md', '# A heading'],
  ];
  for (const [path, text] of good) assert.deepEqual(addedComments(path, text, lines(text)), [], `${path} ${text}`);
  assert.deepEqual(addedComments('measure/a.mjs', '// old\nconst a = 1;', [2]), []);
});

test('the added lines are read from a diff', () => {
  const diff = [
    'diff --git a/m.mjs b/m.mjs',
    '--- a/m.mjs',
    '+++ b/m.mjs',
    '@@ -3,0 +4,2 @@',
    '+a',
    '+b',
    '@@ -9 +11 @@',
    '-c',
    '+d',
    'diff --git a/gone.mjs b/gone.mjs',
    '--- a/gone.mjs',
    '+++ /dev/null',
    '@@ -1 +0,0 @@',
  ].join('\n');
  assert.deepEqual(Object.fromEntries(addedLinesFromDiff(diff)), { 'm.mjs': [4, 5, 11] });
});

test('--base finds a comment added in a commit since the base, and not an old one', async () => {
  const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { execFileSync } = await import('node:child_process');
  const { baseProblems } = await import('./new-comments.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'wb-base-'));
  const run = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: dir, stdio: 'pipe' });
  try {
    run('init', '-q', '-b', 'main');
    writeFileSync(join(dir, 'a.mjs'), '// old\nconst a = 1;\n');
    run('add', '.');
    run('commit', '-q', '-m', 'one');
    run('checkout', '-q', '-b', 'work');
    assert.deepEqual(baseProblems(dir, 'main'), []);
    writeFileSync(join(dir, 'a.mjs'), '// old\nconst a = 1;\n// new\nconst b = 2;\n');
    run('commit', '-q', '-am', 'two');
    const problems = baseProblems(dir, 'main');
    assert.equal(problems.length, 1);
    assert.equal(problems[0].line, 3);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
