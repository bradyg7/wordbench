// Where the tab list sits (design/features/frame, F12; S5 build calls): inside the pane under its row, as wide as the
// pane, never taller than the pane's body, with no window.
import test from 'node:test';
import assert from 'node:assert/strict';
import { listPlace } from '../src/shell/listplan.ts';

test('the list starts at the pane\'s left edge right under the row and is as wide as the pane', () => {
  assert.deepEqual(listPlace({ width: 500, height: 400 }, 34, 90), { x: 0, y: 34, width: 500, height: 90 });
  assert.deepEqual(listPlace({ width: 170, height: 400 }, 34, 90), { x: 0, y: 34, width: 170, height: 90 });
});

test('it is as tall as its items, up to the body of the pane, and scrolls inside past that', () => {
  assert.equal(listPlace({ width: 500, height: 400 }, 34, 366).height, 366, 'exactly the body');
  assert.equal(listPlace({ width: 500, height: 400 }, 34, 367).height, 366, 'one pixel more is cut to the body');
  assert.equal(listPlace({ width: 500, height: 400 }, 34, 5000).height, 366);
});

test('in the smallest pane, 170 by 120, it fills at most the 86 px under the row and never leaves the pane', () => {
  const place = listPlace({ width: 170, height: 120 }, 34, 400);
  assert.deepEqual(place, { x: 0, y: 34, width: 170, height: 86 });
  assert.equal(place.y + place.height, 120, 'its bottom is the pane\'s bottom');
  assert.equal(listPlace({ width: 170, height: 120 }, 34, 60).height, 60, 'short lists stay short');
});

test('a pane no taller than its row has no room for a list, and the height is never negative', () => {
  assert.equal(listPlace({ width: 170, height: 34 }, 34, 60).height, 0);
  assert.equal(listPlace({ width: 170, height: 20 }, 34, 60).height, 0);
});
