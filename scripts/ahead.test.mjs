import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { aheadBehind } from './ahead.mjs';

const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, stdio: 'pipe', encoding: 'utf8' });

test('ahead counts the branch commits main lacks, behind the main commits the branch lacks, after a fetch', () => {
  const root = mkdtempSync(join(tmpdir(), 'wb-ahead-'));
  try {
    const origin = join(root, 'origin');
    const clone = join(root, 'clone');
    const other = join(root, 'other');
    git(root, 'init', '-q', '--bare', '-b', 'main', origin);
    git(root, 'clone', '-q', origin, other);
    writeFileSync(join(other, 'a.txt'), '1');
    git(other, 'add', '.');
    git(other, 'commit', '-q', '-m', 'base');
    git(other, 'push', '-q', 'origin', 'main');
    git(root, 'clone', '-q', origin, clone);
    git(clone, 'checkout', '-q', '-b', 'work');
    for (const n of [1, 2]) {
      writeFileSync(join(clone, `w${n}.txt`), 'x');
      git(clone, 'add', '.');
      git(clone, 'commit', '-q', '-m', `work ${n}`);
    }
    writeFileSync(join(other, 'm.txt'), 'x');
    git(other, 'add', '.');
    git(other, 'commit', '-q', '-m', 'main moves');
    git(other, 'push', '-q', 'origin', 'main');
    assert.deepEqual(aheadBehind(clone), { ahead: 2, behind: 1 });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
