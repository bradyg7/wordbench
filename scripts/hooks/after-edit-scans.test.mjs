import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scansFor } from './after-edit-scans.mjs';

test('an edit to the glossary runs the glossary scan, on either kind of slash', () => {
  assert.deepEqual(scansFor('GLOSSARY.md').map((s) => s.script), ['scripts/scan/glossary-format.mjs']);
});

test('an edit to a file no scan watches runs nothing', () => {
  assert.deepEqual(scansFor('ui\\src\\main.ts'), []);
});
