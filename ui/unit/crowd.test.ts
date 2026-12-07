// The rule for when a row is crowded (F12, Q40): the count shows only while the chips do not all fit. Numbers are in px.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isCrowded, type Fit } from '../src/shell/crowd.ts';

/** A row 300 wide holding 4 chips, with a count 40 wide after a gap of 4. */
const row = (over: Partial<Fit>): Fit => ({ chips: 4, scrollWidth: 300, clientWidth: 300, countShown: false, countWidth: 40, gap: 4, ...over });

test('the chips fit when they are as wide as their box, and the row is crowded when they are wider', () => {
  assert.equal(isCrowded(row({ scrollWidth: 300 })), false, 'exactly as wide: they fit');
  assert.equal(isCrowded(row({ scrollWidth: 301 })), true, 'one px wider: they do not');
  assert.equal(isCrowded(row({ scrollWidth: 120 })), false);
});

test('a row with no chips is never crowded', () => {
  assert.equal(isCrowded(row({ chips: 0, scrollWidth: 900 })), false);
  assert.equal(isCrowded(row({ chips: 1, scrollWidth: 900 })), true);
});

test('with the count showing, its width and the gap are given back to the chips before deciding, so it cannot flip back and forth', () => {
  // the box is 256 wide because the count (40) and its gap (4) take 44 of the 300
  const shown = row({ clientWidth: 256, countShown: true });
  assert.equal(isCrowded({ ...shown, scrollWidth: 300 }), false, 'chips 300 wide fit in the 300 the row has without the count');
  assert.equal(isCrowded({ ...shown, scrollWidth: 301 }), true);
  assert.equal(isCrowded({ ...shown, scrollWidth: 257 }), false, 'wider than the box now, but not than the box without the count');
});

test('with the count hidden, its width and the gap are not counted', () => {
  const hidden = row({ clientWidth: 256, countShown: false });
  assert.equal(isCrowded({ ...hidden, scrollWidth: 257 }), true);
  assert.equal(isCrowded({ ...hidden, scrollWidth: 256 }), false);
});

test('the gap and the count each count, with no gap and a different width', () => {
  assert.equal(isCrowded({ chips: 2, scrollWidth: 100, clientWidth: 60, countShown: true, countWidth: 30, gap: 10 }), false, '60 + 30 + 10 = 100');
  assert.equal(isCrowded({ chips: 2, scrollWidth: 101, clientWidth: 60, countShown: true, countWidth: 30, gap: 10 }), true);
  assert.equal(isCrowded({ chips: 2, scrollWidth: 91, clientWidth: 60, countShown: true, countWidth: 30, gap: 0 }), true, 'no gap: 60 + 30 = 90');
});
