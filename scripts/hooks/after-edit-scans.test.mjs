import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scansFor } from './after-edit-scans.mjs';

test('an edit to the glossary runs the glossary scan, on either kind of slash', () => {
  assert.deepEqual(scansFor('GLOSSARY.md').map((s) => s.script), ['scripts/scan/glossary-format.mjs']);
});

test('an edit to a file no scan watches runs nothing', () => {
  assert.deepEqual(scansFor('ui\\src\\main.ts'), []);
});

test('an edit to a wb-next source or test file runs the core scan, on either kind of slash', () => {
  for (const file of ['crates/wb-cli-next/src/move_cmd.rs', 'crates\\wb-cli-next\\tests\\commands.rs']) {
    assert.deepEqual(scansFor(file).map((s) => s.script), ['scripts/scan/core.mjs'], file);
  }
  assert.deepEqual(scansFor('crates/wb-cli-next/Cargo.toml'), []);
});

test('an edit to a file that may wire a rebuilt module runs the core scan', () => {
  for (const file of ['crates/wb-cli/src/read.rs', 'app\\src-tauri\\src\\main.rs']) {
    assert.deepEqual(scansFor(file).map((s) => s.script), ['scripts/scan/core.mjs'], file);
  }
});
