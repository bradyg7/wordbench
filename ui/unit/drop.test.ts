// Finding the drop (design/features/frame, items F7, F8, F10; S3 build calls): which place a pointer means, with no
// window. Panes are plain boxes here: a 1001 by 600 grid of two panes side by side, each with a 34 px row.
import test from 'node:test';
import assert from 'node:assert/strict';
import { aimChanged, BAND_MAX, findDrop, inLayoutsBand, inside, layoutsShowing, pointerWindowSides, sameDrop, WINDOW_BAND } from '../src/shell/drop.ts';
import { layoutsPicture } from '../src/shell/layoutpicture.ts';
import { LAYOUT_NAMES, LAYOUTS } from '../src/shell/workspace.ts';
import type { DropQuery, PaneBox } from '../src/shell/drop.ts';
import type { Moving, Side } from '../src/shell/workspace.ts';

const GRID = { width: 1001, height: 600 };
const ALL: Side[] = ['left', 'right', 'top', 'bottom'];

/** A pane at x, width w, full height, its row 34 px high, and chipCount chips 80 px wide with 4 px between, from x + 30; its tabs are id * 10, id * 10 + 1, ... */
function box(id: number, x: number, w: number, chipCount = 0): PaneBox {
  const chips = Array.from({ length: chipCount }, (_, i) => ({ x: x + 30 + i * 84, y: 4, width: 80, height: 26 }));
  return { id, rect: { x, y: 0, width: w, height: 600 }, row: { x, y: 0, width: w, height: 34 }, chips, tabs: Array.from({ length: chipCount || 1 }, (_, i) => id * 10 + i), tabCount: chipCount || 1 };
}
const left = box(1, 0, 500, 3);
const right = box(2, 501, 500);

/** The pane 2 (the right one) is dragged, unless said otherwise; no window edge is offered unless said so. */
function ask(x: number, y: number, over: Partial<DropQuery> = {}) {
  return findDrop({ point: { x, y }, grid: GRID, panes: [left, right], moving: { kind: 'pane', pane: 2 }, ownPane: 2, windowSides: [], ...over });
}
/** A tab of the right pane is dragged. */
const tab: { moving: Moving; ownPane: number } = { moving: { kind: 'tab', tab: 9 }, ownPane: 2 };

test('over a pane\'s row it means the spot between the chips the pointer is between (F10)', () => {
  assert.deepEqual(ask(20, 15), { kind: 'row', pane: 1, index: 0 }, 'before the first chip');
  assert.deepEqual(ask(30 + 20, 15), { kind: 'row', pane: 1, index: 0 }, 'on the first chip\'s left half');
  assert.deepEqual(ask(30 + 60, 15), { kind: 'row', pane: 1, index: 1 }, 'on its right half');
  assert.deepEqual(ask(30 + 84 + 60, 15), { kind: 'row', pane: 1, index: 2 }, 'on the second chip\'s right half');
  assert.deepEqual(ask(450, 15), { kind: 'row', pane: 1, index: 3 }, 'past the last chip');
});

test('over the row of a pane that shows no chips it means the end of its tabs', () => {
  assert.deepEqual(ask(300, 15, { moving: { kind: 'pane', pane: 1 }, ownPane: 1, panes: [box(1, 0, 500, 3), box(2, 501, 500)] }), null, 'the dragged pane\'s own row');
  assert.deepEqual(ask(100, 15, { moving: { kind: 'pane', pane: 1 }, ownPane: 1, panes: [box(1, 0, 500), box(2, 501, 500)] }), null);
  assert.deepEqual(ask(800, 15, { ...tab, ownPane: 1 }), { kind: 'row', pane: 2, index: 1 });
});

test('a pane\'s body has a band along each edge and a middle that joins at the end (F7, F10)', () => {
  assert.deepEqual(ask(250, 300), { kind: 'body', pane: 1 });
  assert.deepEqual(ask(10, 300), { kind: 'edge', pane: 1, side: 'left' });
  assert.deepEqual(ask(490, 300), { kind: 'edge', pane: 1, side: 'right' });
  assert.deepEqual(ask(250, 34 + 10), { kind: 'edge', pane: 1, side: 'top' });
  assert.deepEqual(ask(250, 590), { kind: 'edge', pane: 1, side: 'bottom' });
});

test('the bands are a quarter of the body, at most 96 px', () => {
  // the left pane is 500 wide, so a quarter is 125 and 96 holds; its body is 566 tall, so a quarter is 141 and 96 holds
  assert.deepEqual(ask(BAND_MAX - 1, 300), { kind: 'edge', pane: 1, side: 'left' });
  assert.deepEqual(ask(BAND_MAX + 1, 300), { kind: 'body', pane: 1 });
  assert.deepEqual(ask(250, 600 - BAND_MAX + 1), { kind: 'edge', pane: 1, side: 'bottom' });
  assert.deepEqual(ask(250, 600 - BAND_MAX - 1), { kind: 'body', pane: 1 });
  // a body narrower than four bands uses a quarter of itself
  const small = box(3, 0, 200);
  const near = (x: number) => findDrop({ point: { x, y: 300 }, grid: GRID, panes: [small], moving: { kind: 'pane', pane: 9 }, ownPane: 9, windowSides: [] });
  assert.deepEqual(near(49), { kind: 'edge', pane: 3, side: 'left' });
  assert.deepEqual(near(51), { kind: 'body', pane: 3 });
});

test('at a corner the nearer edge wins', () => {
  assert.deepEqual(ask(30, 34 + 60), { kind: 'edge', pane: 1, side: 'left' });
  assert.deepEqual(ask(60, 34 + 30), { kind: 'edge', pane: 1, side: 'top' });
  assert.deepEqual(ask(470, 560), { kind: 'edge', pane: 1, side: 'right' });
  assert.deepEqual(ask(440, 570), { kind: 'edge', pane: 1, side: 'bottom' });
});

test('a band along the grid\'s own edge means a new column or row across the whole window', () => {
  const all = { windowSides: ALL };
  assert.deepEqual(ask(5, 300, all), { kind: 'window', side: 'left' });
  assert.deepEqual(ask(995, 300, all), { kind: 'window', side: 'right' });
  assert.deepEqual(ask(250, 5, all), { kind: 'window', side: 'top' });
  assert.deepEqual(ask(250, 595, all), { kind: 'window', side: 'bottom' });
  assert.deepEqual(ask(WINDOW_BAND - 1, 300, all), { kind: 'window', side: 'left' });
  assert.deepEqual(ask(WINDOW_BAND + 1, 300, all), { kind: 'edge', pane: 1, side: 'left' }, 'just inside the band it is the pane\'s edge');
  assert.deepEqual(ask(5, 8, all), { kind: 'window', side: 'left' }, 'the nearer edge at the grid\'s corner');
  assert.deepEqual(ask(8, 3, all), { kind: 'window', side: 'top' });
});

test('on an exact tie the side listed first (left, right, top, bottom) wins', () => {
  assert.deepEqual(ask(50, 34 + 50), { kind: 'edge', pane: 1, side: 'left' }, 'left and top, 50 px from each');
  assert.deepEqual(ask(450, 34 + 50), { kind: 'edge', pane: 1, side: 'right' }, 'right and top');
  assert.deepEqual(ask(50, 550), { kind: 'edge', pane: 1, side: 'left' }, 'left and bottom');
  assert.deepEqual(ask(450, 550), { kind: 'edge', pane: 1, side: 'right' }, 'right and bottom');
  assert.deepEqual(ask(5, 5, { windowSides: ALL }), { kind: 'window', side: 'left' }, 'the grid\'s corner');
  assert.deepEqual(ask(995.5, 5.5, { windowSides: ALL }), { kind: 'window', side: 'right' }, 'right and top of the grid: 5.5 each');
});

test('a window edge the workspace does not offer is answered by the pane under the pointer', () => {
  assert.deepEqual(ask(5, 300, { windowSides: ['top', 'bottom', 'right'] }), { kind: 'edge', pane: 1, side: 'left' });
  assert.deepEqual(ask(20, 5, { windowSides: [] }), { kind: 'row', pane: 1, index: 0 });
});

test('over the dragged pane itself, outside the grid, or on a hairline there is no drop', () => {
  assert.equal(ask(750, 300), null, 'its own body');
  assert.equal(ask(800, 15), null, 'its own row');
  assert.equal(ask(520, 300), null, 'its own edge band');
  assert.equal(ask(-5, 300), null, 'over the strip, left of the grid');
  assert.equal(ask(1001, 300), null);
  assert.equal(ask(250, 700), null);
  assert.equal(ask(500.5, 300), null, 'the hairline between the panes');
});

test('a pane can still be dropped on a window edge while it is over itself', () => {
  assert.deepEqual(ask(995, 300, { windowSides: ALL }), { kind: 'window', side: 'right' });
});

test('the middle of a tab\'s own body means no change, and its own edges make a pane of its own', () => {
  assert.equal(ask(750, 300, tab), null);
  assert.deepEqual(ask(520, 300, tab), { kind: 'edge', pane: 2, side: 'left' });
  assert.deepEqual(ask(750, 570, tab), { kind: 'edge', pane: 2, side: 'bottom' });
});

test('a tab\'s own row is a row like any other, counted among the other chips (S5)', () => {
  // the right pane now shows three chips, tabs 20, 21 and 22, centred at 571, 655 and 739; the second is held
  const own = { moving: { kind: 'tab', tab: 21 } as Moving, ownPane: 2, panes: [left, box(2, 501, 500, 3)] };
  assert.deepEqual(ask(520, 15, own), { kind: 'row', pane: 2, index: 0 }, 'before every other chip');
  assert.deepEqual(ask(600, 15, own), { kind: 'row', pane: 2, index: 1 }, 'past the first chip (571); the held chip itself is not counted');
  assert.deepEqual(ask(655, 15, own), { kind: 'row', pane: 2, index: 1 }, 'over its own chip: where it already is');
  assert.deepEqual(ask(740, 15, own), { kind: 'row', pane: 2, index: 2 }, 'past the third chip (739): after both others');
  assert.deepEqual(ask(980, 15, own), { kind: 'row', pane: 2, index: 2 }, 'past the last chip: the end');
  const first = { ...own, moving: { kind: 'tab', tab: 20 } as Moving };
  assert.deepEqual(ask(660, 15, first), { kind: 'row', pane: 2, index: 1 }, 'the first chip held, past the second (655)');
  assert.deepEqual(ask(655, 15, first), { kind: 'row', pane: 2, index: 0 }, 'level with it is not past it');
  assert.equal(ask(800, 15, tab), null, 'a pane that shows no chips has one tab: nothing to reorder');
});

test('a tab over another pane means that pane\'s row, edges and body, as a pane does', () => {
  assert.deepEqual(ask(250, 300, tab), { kind: 'body', pane: 1 });
  assert.deepEqual(ask(250, 570, tab), { kind: 'edge', pane: 1, side: 'bottom' });
  assert.deepEqual(ask(100, 15, tab), { kind: 'row', pane: 1, index: 1 });
});

test('two drops are the same place only when everything that is drawn for them is the same', () => {
  assert.equal(sameDrop(null, null), true);
  assert.equal(sameDrop(null, { kind: 'body', pane: 1 }), false);
  assert.equal(sameDrop({ kind: 'body', pane: 1 }, { kind: 'body', pane: 1 }), true);
  assert.equal(sameDrop({ kind: 'body', pane: 1 }, { kind: 'body', pane: 2 }), false);
  assert.equal(sameDrop({ kind: 'row', pane: 1, index: 1 }, { kind: 'row', pane: 1, index: 1 }), true);
  assert.equal(sameDrop({ kind: 'row', pane: 1, index: 1 }, { kind: 'row', pane: 1, index: 2 }), false);
  assert.equal(sameDrop({ kind: 'edge', pane: 1, side: 'left' }, { kind: 'edge', pane: 1, side: 'left' }), true);
  assert.equal(sameDrop({ kind: 'edge', pane: 1, side: 'left' }, { kind: 'edge', pane: 1, side: 'right' }), false);
  assert.equal(sameDrop({ kind: 'window', side: 'top' }, { kind: 'window', side: 'top' }), true);
  assert.equal(sameDrop({ kind: 'window', side: 'top' }, { kind: 'edge', pane: 1, side: 'top' }), false);
});

// ---- S4: the top band shows the layouts (F9) ----

const PIC = layoutsPicture(GRID, LAYOUT_NAMES, LAYOUTS);

test('the band along the grid\'s top edge means the layouts, where the pointer is nearer the top than a side (F9)', () => {
  assert.equal(inLayoutsBand({ x: 500, y: 0 }, GRID), true);
  assert.equal(inLayoutsBand({ x: 500, y: WINDOW_BAND - 1 }, GRID), true);
  assert.equal(inLayoutsBand({ x: 500, y: WINDOW_BAND }, GRID), false, 'the band is 12 px');
  assert.equal(inLayoutsBand({ x: 8, y: 3 }, GRID), true, 'nearer the top');
  assert.equal(inLayoutsBand({ x: 5, y: 8 }, GRID), false, 'the corner goes to the nearer side');
  assert.equal(inLayoutsBand({ x: 5, y: 5 }, GRID), false, 'a tie goes to the side, as findDrop does');
  assert.equal(inLayoutsBand({ x: 995, y: 8 }, GRID), false);
  assert.equal(inLayoutsBand({ x: -1, y: 3 }, GRID), false, 'over the strip');
  assert.equal(inLayoutsBand({ x: 500, y: -2 }, GRID), false);
  assert.equal(inLayoutsBand({ x: 1001, y: 3 }, GRID), false);
});

test('the layouts open in the band, stay while the pointer is in the band or over the picture, and go once it leaves both (F9)', () => {
  const inPicture = { x: PIC.rect.x + 2, y: PIC.rect.y + PIC.rect.height - 2 };
  assert.equal(layoutsShowing(false, { x: 500, y: 3 }, GRID, PIC), true, 'opened by the band');
  assert.equal(layoutsShowing(true, inPicture, GRID, PIC), true, 'kept over the picture');
  assert.equal(layoutsShowing(true, { x: 20, y: 3 }, GRID, PIC), true, 'kept in the band, away from the picture');
  assert.equal(layoutsShowing(true, { x: 500, y: PIC.rect.y + PIC.rect.height + 5 }, GRID, PIC), false, 'gone below it');
  assert.equal(layoutsShowing(true, { x: 20, y: 200 }, GRID, PIC), false, 'gone beside it');
  assert.equal(layoutsShowing(false, inPicture, GRID, PIC), false, 'being where the picture would be does not open it');
});

test('two layout boxes are the same place only when layout and box both are (F9)', () => {
  assert.equal(sameDrop({ kind: 'layout', layout: 'halves', box: 1 }, { kind: 'layout', layout: 'halves', box: 1 }), true);
  assert.equal(sameDrop({ kind: 'layout', layout: 'halves', box: 1 }, { kind: 'layout', layout: 'halves', box: 0 }), false);
  assert.equal(sameDrop({ kind: 'layout', layout: 'halves', box: 1 }, { kind: 'layout', layout: 'thirds', box: 1 }), false);
  assert.equal(sameDrop({ kind: 'layout', layout: 'halves', box: 1 }, { kind: 'body', pane: 1 }), false);
  assert.equal(sameDrop({ kind: 'layout', layout: 'halves', box: 1 }, null), false);
});

test('layouts stay while the pointer is in the picture, including its left and top edges and not its right and bottom (F9)', () => {
  const { x, y, width, height } = PIC.rect;
  const at = (px: number, py: number) => layoutsShowing(true, { x: px, y: py }, GRID, PIC);
  assert.equal(at(x, y + height / 2), true, 'the left edge is in');
  assert.equal(at(x - 1, y + height / 2), false, 'one pixel left of it is out');
  assert.equal(at(x + width - 1, y + height / 2), true);
  assert.equal(at(x + width, y + height / 2), false, 'the right edge is out');
  assert.equal(at(x + width / 2, y + height - 1), true);
  assert.equal(at(x + width / 2, y + height), false, 'the bottom edge is out');
  assert.equal(at(x + width / 2, y), true);
});

test('a point is in a rect by its left and top edges, not its right and bottom', () => {
  const r = { x: 10, y: 20, width: 30, height: 40 };
  assert.equal(inside(r, { x: 10, y: 20 }), true);
  assert.equal(inside(r, { x: 39.5, y: 59.5 }), true);
  assert.equal(inside(r, { x: 40, y: 30 }), false);
  assert.equal(inside(r, { x: 20, y: 60 }), false);
  assert.equal(inside(r, { x: 9.5, y: 30 }), false);
  assert.equal(inside(r, { x: 20, y: 19.5 }), false);
});

test('the top edge is not one of the window sides a pointer may drop on, since it shows the layouts (F9)', () => {
  assert.deepEqual(pointerWindowSides(['left', 'right', 'top', 'bottom']), ['left', 'right', 'bottom']);
  assert.deepEqual(pointerWindowSides(['top']), []);
  assert.deepEqual(pointerWindowSides([]), []);
  assert.deepEqual(pointerWindowSides(['bottom', 'left']), ['bottom', 'left']);
});

test('the window draws again for the first aim, and whenever the layouts or the drop differ, even while the drop stays none (F9)', () => {
  const none = { open: false, drop: null };
  assert.equal(aimChanged(null, none), true, 'the first move draws');
  assert.equal(aimChanged(none, { open: false, drop: null }), false, 'nothing changed');
  assert.equal(aimChanged(none, { open: true, drop: null }), true, 'the layouts open, no box yet');
  assert.equal(aimChanged({ open: true, drop: null }, none), true, 'the layouts close, still no drop');
  const body = { kind: 'body', pane: 1 } as const;
  assert.equal(aimChanged({ open: false, drop: body }, { open: false, drop: { kind: 'body', pane: 1 } }), false);
  assert.equal(aimChanged({ open: false, drop: body }, { open: false, drop: { kind: 'body', pane: 2 } }), true);
  assert.equal(aimChanged({ open: true, drop: { kind: 'layout', layout: 'halves', box: 0 } }, { open: true, drop: { kind: 'layout', layout: 'halves', box: 1 } }), true);
  assert.equal(aimChanged({ open: true, drop: { kind: 'layout', layout: 'halves', box: 0 } }, { open: true, drop: { kind: 'layout', layout: 'halves', box: 0 } }), false);
});
