import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findImportListeners } from './no-import-listeners.mjs';

test('a document or window listener at column 0 is named by file and line', () => {
  const found = findImportListeners({
    'ui/src/shell/a.ts': [
      'const x = 1;',
      "document.addEventListener('keydown', () => {});",
      "window.addEventListener('resize', () => {});",
    ].join('\n'),
  });
  assert.deepEqual(found, [
    "ui/src/shell/a.ts:2: document.addEventListener('keydown', () => {});",
    "ui/src/shell/a.ts:3: window.addEventListener('resize', () => {});",
  ]);
});

test('a listener inside a function, on an element, or in a comment is allowed', () => {
  const found = findImportListeners({
    'ui/src/shell/b.ts': [
      'export function mount() {',
      "  document.addEventListener('keydown', () => {});",
      '}',
      "grid.addEventListener('click', () => {});",
      "// document.addEventListener('keydown', () => {});",
      "    window.addEventListener('resize', () => {});",
    ].join('\r\n'),
  });
  assert.deepEqual(found, []);
});

test('the current shell has none', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  const dir = new URL('../ui/src/shell/', import.meta.url);
  const sources = Object.fromEntries(readdirSync(dir).filter((n) => n.endsWith('.ts')).map((n) => [n, readFileSync(new URL(n, dir), 'utf8')]));
  assert.deepEqual(findImportListeners(sources), []);
});
