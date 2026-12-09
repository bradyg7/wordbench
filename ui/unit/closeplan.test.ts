// When a pane's ✕ asks "Close all?" and what an answer does to asking (design/features/frame, F17), tested where the rule lives.
import test from 'node:test';
import assert from 'node:assert/strict';
import { asksFirst, askingAfter, defaultSettings } from '../src/shell/closeplan.ts';

test('asking starts on, the theme follows the system and the strip is on the left, shown', () => {
  assert.deepEqual(defaultSettings(), { askBeforeClosingPane: true, theme: 'system', stripSide: 'left', stripHidden: false });
});

test('a pane of one tab closes at once; a pane of several asks, until asking is off (F17)', () => {
  assert.equal(asksFirst(1, true), false, 'one tab: no question');
  assert.equal(asksFirst(2, true), true, 'two tabs ask');
  assert.equal(asksFirst(9, true), true);
  assert.equal(asksFirst(2, false), false, 'asking is off');
  assert.equal(asksFirst(1, false), false);
});

test('"Don\'t ask again" turns asking off only when Close all was picked; ticked and Cancel changes nothing (F17)', () => {
  assert.equal(askingAfter(true, true, 'close'), false);
  assert.equal(askingAfter(true, true, 'cancel'), true);
  assert.equal(askingAfter(true, false, 'close'), true, 'not ticked: still asking');
  assert.equal(askingAfter(true, false, 'cancel'), true);
  assert.equal(askingAfter(false, false, 'close'), false, 'off stays off');
  assert.equal(askingAfter(false, true, 'cancel'), false);
});
