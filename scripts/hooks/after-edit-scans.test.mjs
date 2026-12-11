import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scansFor } from './after-edit-scans.mjs';

test('an edit to the glossary runs the glossary scan, on either kind of slash', () => {
  assert.deepEqual(scansFor('GLOSSARY.md').map((s) => s.script), ['scripts/scan/glossary-format.mjs']);
});

test('an edit to a file no scan watches runs nothing', () => {
  assert.deepEqual(scansFor('README.md'), []);
});

test('an edit to a wb-next source or test file runs the core scan, on either kind of slash', () => {
  for (const file of ['crates/wb-cli-next/src/move_cmd.rs', 'crates\\wb-cli-next\\tests\\commands.rs']) {
    assert.deepEqual(scansFor(file).map((s) => s.script), ['scripts/scan/new-comments.mjs', 'scripts/scan/core.mjs'], file);
  }
  assert.deepEqual(scansFor('crates/wb-cli-next/Cargo.toml'), []);
});

test('an edit to a file that may wire a rebuilt module runs the core scan', () => {
  for (const file of ['crates/wb-cli/src/read.rs', 'app\\src-tauri\\src\\main.rs']) {
    assert.deepEqual(scansFor(file).map((s) => s.script), ['scripts/scan/new-comments.mjs', 'scripts/scan/core.mjs'], file);
  }
});

test('an edit to any code file runs the new-comments scan on that file alone', () => {
  for (const file of ['measure\\memory-steps.mjs', 'ui/src/main.ts', 'ui/styles.css', 'measure/memory.ps1', 'scripts/a.sh']) {
    const scans = scansFor(file).filter((s) => s.script === 'scripts/scan/new-comments.mjs');
    assert.equal(scans.length, 1, file);
    assert.deepEqual(scans[0].args(file.replace(/\\/g, '/')), ['--file', file.replace(/\\/g, '/')]);
  }
  assert.deepEqual(scansFor('../elsewhere/a.mjs'), []);
});
