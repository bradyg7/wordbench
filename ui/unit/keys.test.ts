// The frame's keys (design/features/frame, F25; S9 build calls): which command line each press means. No window: a press is
// the key and its four modifiers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isReopenKey, keyLine } from '../src/shell/keys.ts';
import type { Press } from '../src/shell/keys.ts';

const press = (key: string, held: ('ctrl' | 'meta' | 'shift' | 'alt')[] = []): Press => ({
  key, ctrlKey: held.includes('ctrl'), metaKey: held.includes('meta'), shiftKey: held.includes('shift'), altKey: held.includes('alt'),
});

test('each key of the table means its line (F25)', () => {
  assert.equal(keyLine(press('Tab', ['ctrl'])), 'tab next');
  assert.equal(keyLine(press('Tab', ['ctrl', 'shift'])), 'tab prev');
  assert.equal(keyLine(press('PageDown', ['ctrl', 'shift'])), 'tab right');
  assert.equal(keyLine(press('PageUp', ['ctrl', 'shift'])), 'tab left');
  assert.equal(keyLine(press('w', ['ctrl'])), 'tab close');
  assert.equal(keyLine(press('W', ['ctrl'])), 'tab close', 'caps lock');
  assert.equal(keyLine(press('F6')), 'pane next');
  assert.equal(keyLine(press('F6', ['shift'])), 'pane prev');
  assert.equal(keyLine(press('ArrowLeft', ['alt'])), 'tab back');
  assert.equal(keyLine(press('ArrowRight', ['alt'])), 'tab forward');
});

test('on a Mac ⌘ stands for Ctrl, except Ctrl+Tab, which stays Ctrl (F25)', () => {
  assert.equal(keyLine(press('w', ['meta'])), 'tab close');
  assert.equal(keyLine(press('PageDown', ['meta', 'shift'])), 'tab right');
  assert.equal(keyLine(press('PageUp', ['meta', 'shift'])), 'tab left');
  assert.equal(keyLine(press('Tab', ['meta'])), null, '⌘+Tab belongs to the Mac');
});

test('a press with too few or too many modifiers is not one of the frame\'s keys', () => {
  const others: Press[] = [
    press('Tab'), press('Tab', ['shift']), press('Tab', ['ctrl', 'alt']),
    press('PageDown', ['ctrl']), press('PageUp', ['shift']), press('PageDown', ['ctrl', 'shift', 'alt']),
    press('w'), press('w', ['ctrl', 'shift']), press('w', ['ctrl', 'alt']),
    press('F6', ['ctrl']), press('F6', ['alt']), press('F6', ['meta']), press('x', ['alt']),
    press('ArrowLeft'), press('ArrowLeft', ['ctrl', 'alt']), press('ArrowLeft', ['alt', 'shift']), press('ArrowRight', ['alt', 'meta']),
    press('Enter', ['ctrl']), press('Escape'), press('t', ['ctrl', 'shift']),
  ];
  for (const other of others) assert.equal(keyLine(other), null, JSON.stringify(other));
});

test('Ctrl+Shift+T, ⌘ too, is the key that reopens the tab closed last, and no other press is (F16)', () => {
  assert.equal(isReopenKey(press('T', ['ctrl', 'shift'])), true);
  assert.equal(isReopenKey(press('t', ['meta', 'shift'])), true);
  for (const other of [press('t', ['ctrl']), press('T', ['shift']), press('w', ['ctrl', 'shift'])]) assert.equal(isReopenKey(other), false, JSON.stringify(other));
});
