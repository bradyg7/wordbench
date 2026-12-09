// The scroll thumb's arithmetic (design/features/frame, F21; S10 build calls): at least 30 px tall, none for a tab that
// fits, a drag that keeps it under the pointer, and "at the edge" meaning within 16 px of the pane's right edge.
import test from 'node:test';
import assert from 'node:assert/strict';
import { atEdge, draggedTo, thumbFor } from '../src/shell/thumbplan.ts';

test('a tab that fits its pane has no thumb (F21)', () => {
  assert.equal(thumbFor({ view: 500, content: 500, top: 0 }), null);
  assert.equal(thumbFor({ view: 500, content: 400, top: 0 }), null);
  assert.notEqual(thumbFor({ view: 500, content: 501, top: 0 }), null);
});

test('the thumb is as tall as the share of the tab that shows, and sits as far down as the tab is scrolled (F21)', () => {
  assert.deepEqual(thumbFor({ view: 500, content: 2000, top: 0 }), { height: 125, top: 0 });
  assert.deepEqual(thumbFor({ view: 500, content: 2000, top: 750 }), { height: 125, top: 187.5 });
  assert.deepEqual(thumbFor({ view: 500, content: 2000, top: 1500 }), { height: 125, top: 375 });
});

test('the thumb is never shorter than 30 px, nor taller than the pane, and never leaves the pane (F21)', () => {
  assert.deepEqual(thumbFor({ view: 500, content: 100000, top: 99500 }), { height: 30, top: 470 });
  assert.deepEqual(thumbFor({ view: 20, content: 1000, top: 0 }), { height: 20, top: 0 });
  // a page can be pulled past its ends for a moment
  assert.deepEqual(thumbFor({ view: 500, content: 2000, top: -40 }), { height: 125, top: 0 });
  assert.deepEqual(thumbFor({ view: 500, content: 2000, top: 1600 }), { height: 125, top: 375 });
});

test('dragging the thumb scrolls so that it stays under the pointer, within the tab\'s ends (F21)', () => {
  const at = { view: 500, content: 2000, top: 0 };
  // 375 px of room for the thumb is 1500 px of tab
  assert.equal(draggedTo(at, 75), 300);
  assert.equal(draggedTo({ ...at, top: 600 }, -75), 300);
  assert.equal(draggedTo(at, 1000), 1500);
  assert.equal(draggedTo({ ...at, top: 600 }, -1000), 0);
});

test('where there is nowhere to drag to, the tab stays where it is (F21)', () => {
  assert.equal(draggedTo({ view: 500, content: 400, top: 0 }, 50), 0);
  assert.equal(draggedTo({ view: 20, content: 1000, top: 7 }, 50), 7);
});

test('the pointer is at the edge within 16 px of the right edge of a pane\'s body, and inside it (F21)', () => {
  const box = { left: 100, right: 600, top: 50, bottom: 450 };
  assert.equal(atEdge({ x: 600, y: 60 }, box), true);
  assert.equal(atEdge({ x: 584, y: 60 }, box), true);
  assert.equal(atEdge({ x: 583, y: 60 }, box), false);
  assert.equal(atEdge({ x: 601, y: 60 }, box), false);
  assert.equal(atEdge({ x: 590, y: 50 }, box), true);
  assert.equal(atEdge({ x: 590, y: 49 }, box), false);
  assert.equal(atEdge({ x: 590, y: 449 }, box), true);
  assert.equal(atEdge({ x: 590, y: 450 }, box), false);
});
