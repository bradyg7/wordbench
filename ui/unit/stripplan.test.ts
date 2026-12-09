// Which edge a dragged strip shows on (design/features/frame, F26; S10 build calls): within 80 px of a window edge, that
// edge; anywhere else, where it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sideUnder, STRIP_SIDES } from '../src/shell/stripplan.ts';

const WINDOW = { width: 1440, height: 900 };

test('there are four edges (F26)', () => {
  assert.deepEqual(STRIP_SIDES, ['left', 'right', 'top', 'bottom']);
});

test('within 80 px of an edge the strip shows on that edge (F26)', () => {
  assert.equal(sideUnder({ x: 80, y: 450 }, WINDOW, 'right'), 'left');
  assert.equal(sideUnder({ x: 1360, y: 450 }, WINDOW, 'left'), 'right');
  assert.equal(sideUnder({ x: 700, y: 80 }, WINDOW, 'left'), 'top');
  assert.equal(sideUnder({ x: 700, y: 820 }, WINDOW, 'left'), 'bottom');
});

test('farther than 80 px from every edge it shows where it was (F26)', () => {
  for (const was of ['left', 'right', 'top', 'bottom'] as const) {
    for (const point of [{ x: 81, y: 450 }, { x: 1359, y: 450 }, { x: 700, y: 81 }, { x: 700, y: 819 }]) {
      assert.equal(sideUnder(point, WINDOW, was), was, `${was} at ${point.x},${point.y}`);
    }
  }
});

test('in a corner the nearer edge takes it; as near to both, it stays where it was when that is one of them (F26)', () => {
  assert.equal(sideUnder({ x: 60, y: 20 }, WINDOW, 'left'), 'top');
  assert.equal(sideUnder({ x: 20, y: 60 }, WINDOW, 'top'), 'left');
  assert.equal(sideUnder({ x: 40, y: 40 }, WINDOW, 'top'), 'top');
  assert.equal(sideUnder({ x: 40, y: 40 }, WINDOW, 'left'), 'left');
  assert.equal(sideUnder({ x: 40, y: 40 }, WINDOW, 'bottom'), 'left');
});
