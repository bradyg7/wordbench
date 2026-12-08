// Where Send to's picture opens beside the trail's list or tab (design/features/frame, F18, F19): to its right with 4 px
// between, else on its left, its top level with the entry, kept 4 px inside the window. No window: plain boxes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sendBeside } from '../src/shell/sendbeside.ts';

const WINDOW = { width: 1000, height: 600 };
const PICTURE = { width: 320, height: 150 };
const LIST = { x: 44, y: 0, width: 280, height: 400 };
const entryAt = (y: number) => ({ x: 44, y, width: 280, height: 28 });

test('the picture opens to the right of the list, 4 px from it, its top level with the entry (F18)', () => {
  assert.deepEqual(sendBeside(LIST, entryAt(60), PICTURE, WINDOW), { x: 328, y: 60 });
});

test('the picture moves up to stay 4 px inside the window, and is not moved while it fits (F18)', () => {
  assert.deepEqual(sendBeside(LIST, entryAt(446), PICTURE, WINDOW), { x: 328, y: 446 }, 'ends exactly 4 px from the bottom');
  assert.deepEqual(sendBeside(LIST, entryAt(447), PICTURE, WINDOW), { x: 328, y: 446 }, 'one more px moves it up');
  assert.deepEqual(sendBeside(LIST, entryAt(590), PICTURE, WINDOW), { x: 328, y: 446 });
  assert.deepEqual(sendBeside(LIST, entryAt(2), PICTURE, WINDOW), { x: 328, y: 4 }, 'and down from the top edge');
});

test('where the right has no room the picture opens on the list\'s left, 4 px from it (F18)', () => {
  const wide = { x: 600, y: 0, width: 280, height: 400 };
  // right: 884 + 320 = 1204 > 996; left: 600 - 4 - 320 = 276
  assert.deepEqual(sendBeside(wide, entryAt(60), PICTURE, WINDOW), { x: 276, y: 60 });
  const snug = { x: 44, y: 0, width: 628, height: 400 };
  assert.deepEqual(sendBeside(snug, entryAt(0), PICTURE, WINDOW), { x: 676, y: 4 }, 'it fits on the right to exactly 4 px from the edge');
  const over = { x: 44, y: 0, width: 629, height: 400 };
  assert.deepEqual(sendBeside(over, entryAt(0), PICTURE, WINDOW), { x: 4, y: 4 }, 'one px more: the left, kept 4 px inside');
});

test('with no room on either side the picture is kept 4 px inside the window on the left (F18)', () => {
  const full = { x: 4, y: 0, width: 992, height: 400 };
  assert.deepEqual(sendBeside(full, entryAt(60), PICTURE, WINDOW), { x: 4, y: 60 });
});
