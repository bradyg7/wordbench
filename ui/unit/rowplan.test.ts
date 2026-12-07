// What a pane's row shows when it is narrow (design/features/frame, S6 build call "A row too narrow for its icons"): widths are
// literal px. Spacing is 4 px between items and at the row's edges, or none when tight; icons are 24 px.
import test from 'node:test';
import assert from 'node:assert/strict';
import { planRow } from '../src/shell/rowplan.ts';

const NONE = { count: false, steps: 0, closable: true, sendTo: false, fullScreen: false };
const BOTH = { sendTo: true, fullScreen: true };

test('a wide row shows every icon wanted, with its normal spacing', () => {
  assert.deepEqual(planRow({ width: 600, count: true, steps: 3, closable: true, ...BOTH }), { sendTo: true, fullScreen: true, tight: false });
});

test('a row of 8 + grip 24 + chips 0 + 3 steps 72 + count 40 + two icons 48 + close 24 + 8 gaps of 4 = 248 px fits at 248 and not at 247', () => {
  const need = { count: true, steps: 3, closable: true, ...BOTH };
  assert.deepEqual(planRow({ width: 248, ...need }), { sendTo: true, fullScreen: true, tight: false });
  // one px short: tight spacing (no padding, no gaps, a count of 28) holds everything: 24 + 28 + 72 + 24 + 48 = 196
  assert.deepEqual(planRow({ width: 247, ...need }), { sendTo: true, fullScreen: true, tight: true });
});

test('when not everything fits even tight, Send to goes first, then full screen', () => {
  const need = { count: true, steps: 3, closable: true, ...BOTH };
  assert.deepEqual(planRow({ width: 195, ...need }), { sendTo: false, fullScreen: true, tight: true });
  assert.deepEqual(planRow({ width: 171, ...need }), { sendTo: false, fullScreen: false, tight: true });
});

test('the 170 px pane showing ← → ↖ and the count keeps grip, count, the steps and ✕, and drops both icons', () => {
  // tight: grip 24 + count 28 + steps 72 + close 24 = 148 fits; with full screen 172 does not
  assert.deepEqual(planRow({ width: 170, count: true, steps: 3, closable: true, ...BOTH }), { sendTo: false, fullScreen: false, tight: true });
});

test('a pane with room for one of the two icons shows full screen, not Send to', () => {
  assert.deepEqual(planRow({ width: 172, count: true, steps: 3, closable: true, ...BOTH }), { sendTo: false, fullScreen: true, tight: true });
});

test('icons not wanted are never shown, and a row that needs no room for them keeps normal spacing', () => {
  assert.deepEqual(planRow({ width: 170, ...NONE, steps: 1 }), { sendTo: false, fullScreen: false, tight: false });
  assert.deepEqual(planRow({ width: 170, ...NONE, steps: 1, sendTo: true }), { sendTo: true, fullScreen: false, tight: false });
});

test('a row that cannot hold even what always stays is tight and drops both icons, never the others', () => {
  assert.deepEqual(planRow({ width: 100, count: true, steps: 3, closable: true, ...BOTH }), { sendTo: false, fullScreen: false, tight: true });
});

test('without a count, without ✕: the room is only grip, steps and icons', () => {
  // 8 + 24 + 0 + 24 (one step) + 24 + 24 + 4 gaps of 4 (grip, chips, step, send, full: 4 gaps) = 120
  assert.deepEqual(planRow({ width: 120, count: false, steps: 1, closable: false, ...BOTH }), { sendTo: true, fullScreen: true, tight: false });
  assert.deepEqual(planRow({ width: 119, count: false, steps: 1, closable: false, ...BOTH }), { sendTo: true, fullScreen: true, tight: true });
});
