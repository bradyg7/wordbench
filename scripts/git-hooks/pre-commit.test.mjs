import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import test from 'node:test';

const hook = new URL('./pre-commit', import.meta.url);

const fakeNpm = '#!/bin/sh\n[ "$*" = "$FAKE_NPM_FAIL" ] && exit 1\nexit 0\n';
const fakeCargo = '#!/bin/sh\necho "$*" >> "$FAKE_CARGO_LOG"\ncase "$*" in "${FAKE_CARGO_FAIL:-no such cargo call}"*) exit 1 ;; esac\nexit 0\n';
const fakeComments = "process.exit(process.env.FAKE_COMMENTS_FAIL ? 1 : 0);\n";

function withRepo(changed, run) {
  const root = mkdtempSync(join(tmpdir(), 'wb-hook-'));
  try {
    const repo = join(root, 'repo');
    const bin = join(root, 'bin');
    mkdirSync(bin);
    writeFileSync(join(bin, 'npm'), fakeNpm);
    writeFileSync(join(bin, 'cargo'), fakeCargo);
    chmodSync(join(bin, 'npm'), 0o755);
    chmodSync(join(bin, 'cargo'), 0o755);
    mkdirSync(join(repo, 'scripts', 'scan'), { recursive: true });
    mkdirSync(join(repo, 'scripts', 'git-hooks'), { recursive: true });
    copyFileSync(hook, join(repo, 'scripts', 'git-hooks', 'pre-commit'));
    chmodSync(join(repo, 'scripts', 'git-hooks', 'pre-commit'), 0o755);
    writeFileSync(join(repo, 'scripts', 'scan', 'new-comments.mjs'), fakeComments);
    const git = (...args) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: repo, encoding: 'utf8' });
    git('init', '-q', '-b', 'main');
    git('config', 'core.hooksPath', 'scripts/git-hooks');
    git('config', 'core.autocrlf', 'false');
    const crate = join(repo, 'crates', changed);
    mkdirSync(join(crate, 'src'), { recursive: true });
    writeFileSync(join(crate, 'Cargo.toml'), '[package]\n');
    writeFileSync(join(crate, 'src', 'lib.rs'), 'pub fn a() {}\n');
    git('add', '.');
    const log = join(root, 'cargo.log');
    writeFileSync(log, '');
    const pathKey = Object.keys(process.env).find((k) => k.toLowerCase() === 'path') ?? 'PATH';
    const commit = () => git('commit', '-m', 'try');
    const attempt = (extra) => {
      const saved = { ...process.env };
      Object.assign(process.env, { [pathKey]: bin + delimiter + process.env[pathKey], FAKE_CARGO_LOG: log }, extra);
      try {
        return commit();
      } finally {
        for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
        Object.assign(process.env, saved);
      }
    };
    return run({ attempt, cargoLog: () => readFileSync(log, 'utf8') });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test('a commit goes through when every check passes', () => {
  withRepo('wb-core-next', ({ attempt, cargoLog }) => {
    const result = attempt({});
    assert.equal(result.status, 0, result.stderr + result.stdout);
    assert.match(cargoLog(), /^clippy -p wb-core-next --all-targets -- -D warnings$/m);
    assert.match(cargoLog(), /^clippy -p wb-core-next --all-targets --all-features -- -D warnings$/m);
  });
});

test('a commit is refused when only clippy with all features fails', () => {
  withRepo('wb-core-next', ({ attempt }) => {
    const result = attempt({ FAKE_CARGO_FAIL: 'clippy -p wb-core-next --all-targets --all-features' });
    assert.notEqual(result.status, 0, 'the commit went through');
  });
});

const refused = [
  ['npm run -s scan', { FAKE_NPM_FAIL: 'run -s scan' }],
  ['npm run -s test:scan', { FAKE_NPM_FAIL: 'run -s test:scan' }],
  ['the new-comments scan', { FAKE_COMMENTS_FAIL: '1' }],
  ['clippy', { FAKE_CARGO_FAIL: 'clippy' }],
  ['the tests of wb-core-next', { FAKE_CARGO_FAIL: 'test' }],
];

for (const [name, env] of refused) {
  test(`a commit is refused when only ${name} fails`, () => {
    withRepo('wb-core-next', ({ attempt }) => {
      const result = attempt(env);
      assert.notEqual(result.status, 0, 'the commit went through');
    });
  });
}

test('a staged change to crates/wb-core runs clippy for the old core, and not its tests', () => {
  withRepo('wb-core', ({ attempt, cargoLog }) => {
    const result = attempt({});
    assert.equal(result.status, 0, result.stderr + result.stdout);
    assert.match(cargoLog(), /^clippy -p wb-core /m);
    assert.doesNotMatch(cargoLog(), /^test /m);
  });
});
