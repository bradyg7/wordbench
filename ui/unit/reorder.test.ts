// Reordering by hand (design/features/frame, items F11, F12; S5 build calls): where a held item lands and how the others
// slide, with no window. Four items 80 long with 4 between them, from 30: 30-110, 114-194, 198-278, 282-362. The same
// rule on a vertical list (items 28 tall, 2 between) shows one rule serves both axes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { placeHeld } from '../src/shell/reorder.ts';
import type { Extent } from '../src/shell/reorder.ts';

const ROW: Extent[] = [0, 1, 2, 3].map((i) => ({ start: 30 + i * 84, size: 80 }));
const BOUNDS = { min: 30, max: 362 };

test('a held item that has not moved lands where it was, and nothing slides', () => {
  for (let held = 0; held < 4; held++) {
    const placing = placeHeld(ROW, held, 0, BOUNDS);
    assert.deepEqual([placing.offset, placing.index], [0, held]);
    assert.deepEqual(placing.slides, [0, 0, 0, 0]);
  }
});

test('it lands after every other item whose centre is before its own, and not one more', () => {
  // the first item's centre is 70; the second's is 154, the third's 238
  assert.equal(placeHeld(ROW, 0, 83, BOUNDS).index, 0, 'its centre at 153: the second item\'s centre (154) is still ahead');
  assert.equal(placeHeld(ROW, 0, 84, BOUNDS).index, 0, 'its centre at 154: level with the second, which is not before it');
  assert.equal(placeHeld(ROW, 0, 85, BOUNDS).index, 1, 'its centre at 155: past the second');
  assert.equal(placeHeld(ROW, 0, 168, BOUNDS).index, 1, 'its centre at 238: level with the third');
  assert.equal(placeHeld(ROW, 0, 169, BOUNDS).index, 2, 'its centre at 239: past the third too');
});

test('moving left it lands before the items whose centres are after its own', () => {
  assert.equal(placeHeld(ROW, 3, -83, BOUNDS).index, 3, 'its centre at 239: the third\'s 238 is before it');
  assert.equal(placeHeld(ROW, 3, -84, BOUNDS).index, 2, 'its centre at 238: level with the third, which is not before it');
  assert.equal(placeHeld(ROW, 3, -168, BOUNDS).index, 1, 'its centre at 154: level with the second');
  assert.equal(placeHeld(ROW, 3, -252, BOUNDS).index, 0, 'its centre at 70');
});

test('the others slide by the held item\'s length plus the gap, towards where it was', () => {
  const right = placeHeld(ROW, 0, 170, BOUNDS);
  assert.equal(right.index, 2);
  assert.deepEqual(right.slides, [0, -84, -84, 0], 'the two it passed move into its place');
  const left = placeHeld(ROW, 3, -170, BOUNDS);
  assert.equal(left.index, 1);
  assert.deepEqual(left.slides, [0, 84, 84, 0]);
  const middle = placeHeld(ROW, 1, 90, BOUNDS);
  assert.equal(middle.index, 2);
  assert.deepEqual(middle.slides, [0, 0, -84, 0]);
  const back = placeHeld(ROW, 2, -90, BOUNDS);
  assert.equal(back.index, 1);
  assert.deepEqual(back.slides, [0, 84, 0, 0]);
});

test('the gap is read from the layout: from the item after, or from the item before for the last', () => {
  const wide: Extent[] = [{ start: 10, size: 50 }, { start: 70, size: 50 }, { start: 130, size: 50 }];
  const span = { min: 10, max: 180 };
  assert.deepEqual(placeHeld(wide, 0, 70, span).slides, [0, -60, 0], 'a gap of 10: 50 + 10');
  assert.deepEqual(placeHeld(wide, 2, -70, span).slides, [0, 60, 0], 'the last item reads the gap before it');
  assert.deepEqual(placeHeld([{ start: 0, size: 40 }], 0, 99, { min: 0, max: 40 }).slides, [0], 'alone: nothing to slide');
});

test('the held item follows the pointer but is held between the first item\'s start and the last item\'s end', () => {
  assert.equal(placeHeld(ROW, 1, 40, BOUNDS).offset, 40, 'inside: exactly the pointer\'s move');
  assert.equal(placeHeld(ROW, 1, -40, BOUNDS).offset, -40);
  assert.equal(placeHeld(ROW, 1, -500, BOUNDS).offset, -84, 'its start stops at the first item\'s start (30)');
  assert.equal(placeHeld(ROW, 1, 500, BOUNDS).offset, 168, 'its end stops at the last item\'s end (362)');
});

test('held against an end it lands at that end, even when its centre is short of the last item\'s', () => {
  assert.equal(placeHeld(ROW, 1, 500, BOUNDS).index, 3);
  assert.equal(placeHeld(ROW, 2, -500, BOUNDS).index, 0);
  // a long first item held to the end (198) has its centre at 138, short of the second item's 149
  const uneven: Extent[] = [{ start: 10, size: 120 }, { start: 134, size: 30 }, { start: 168, size: 30 }];
  const span = { min: 10, max: 198 };
  assert.equal(placeHeld(uneven, 0, 500, span).index, 2);
  assert.equal(placeHeld(uneven, 2, -40, span).index, 1, 'not at an end: its centre at 143 is past the first item (70) and short of the second (149)');
  assert.equal(placeHeld(uneven, 2, -500, span).index, 0);
  // and a long last item held to the start (10) has its centre at 70, past the centres of both short items before it
  const longLast: Extent[] = [{ start: 10, size: 30 }, { start: 44, size: 30 }, { start: 78, size: 120 }];
  assert.equal(placeHeld(longLast, 2, -500, span).index, 0);
});

test('the same rule serves a vertical list', () => {
  const list: Extent[] = [0, 1, 2].map((i) => ({ start: 40 + i * 30, size: 28 }));
  const span = { min: 40, max: 128 };
  const placing = placeHeld(list, 0, 31, span);
  assert.equal(placing.index, 1, 'its centre at 85 is past the second item\'s centre (84)');
  assert.deepEqual(placing.slides, [0, -30, 0], '28 tall and 2 between');
  assert.equal(placeHeld(list, 2, -31, span).index, 1);
  assert.equal(placeHeld(list, 0, 30, span).index, 0, 'centre at 84: level, not past');
});

test('an item that starts partly out of view does not jump when it is picked up', () => {
  // the first item runs from -20 to 60, but only 0 to 200 shows
  const scrolled: Extent[] = [{ start: -20, size: 80 }, { start: 64, size: 80 }, { start: 148, size: 80 }];
  const span = { min: 0, max: 200 };
  assert.equal(placeHeld(scrolled, 0, 0, span).offset, 0, 'at rest it is where it is');
  assert.equal(placeHeld(scrolled, 0, -10, span).offset, 0, 'it does not go further out of view');
  assert.equal(placeHeld(scrolled, 0, 30, span).offset, 30);
  assert.equal(placeHeld(scrolled, 0, 0, span).index, 0);
  assert.equal(placeHeld(scrolled, 2, 0, span).index, 2, 'a last item partly out of view at the right stays last at rest');
});
