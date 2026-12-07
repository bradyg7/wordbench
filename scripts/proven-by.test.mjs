import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { check, cited, titles } from './proven-by.mjs';

test('titles reads test, it and describe titles with their escapes undone, and Rust fn names', () => {
  const found = titles([
    "test('a pane\\'s grip', () => {});",
    'it("says \\"With\\"", () => {});',
    'test.describe(`a group`, () => {});',
    'fn a_rust_test() {}',
  ].join('\n'));
  assert.deepEqual([...found].sort(), ['a group', "a pane's grip", 'a_rust_test', 'says "With"']);
});

test('cited takes the names after each path, keeps quotes inside a name, and leaves explanations out', () => {
  const line = '**proven by** `ui/unit/a.test.ts` ("one (F1)", "says "With" instead"); `ui/tests/b.spec.ts` (webkit-desktop) ("two": shows "Notes"; "three, \\"New one\\" too") (S5); timing: once';
  assert.deepEqual(cited(line), [
    { file: 'ui/unit/a.test.ts', names: ['one (F1)', 'says "With" instead'] },
    { file: 'ui/tests/b.spec.ts', names: ['two', 'three, "New one" too'] },
  ]);
  assert.deepEqual(cited('no proof here `ui/unit/a.test.ts` ("one")'), []);
});

test('check names a renamed test and a missing file, and passes when every name is a title', () => {
  const root = mkdtempSync(join(tmpdir(), 'proven-by-'));
  mkdirSync(join(root, 'ui/unit'), { recursive: true });
  mkdirSync(join(root, 'design/x'), { recursive: true });
  writeFileSync(join(root, 'ui/unit/a.test.ts'), "test('the real title', () => {});\n");
  writeFileSync(join(root, 'design/x/README.md'), [
    'intro',
    '**proven by** `ui/unit/a.test.ts` ("the real title")',
    '**proven by** `ui/unit/a.test.ts` ("the old title"); `ui/unit/gone.test.ts` ("x")',
  ].join('\n'));
  assert.deepEqual(check(root, ['design/x/README.md']), [
    'design/x/README.md:3: no test "the old title" in ui/unit/a.test.ts',
    'design/x/README.md:3: ui/unit/gone.test.ts does not exist',
  ]);
});
