// Send to's picture of the grid (design/features/frame, F14): its size, each pane's zones and their names, and where it
// opens. No window: the panes are plain boxes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { nearestPlace, sendPicture, sendPlace } from '../src/shell/sendplan.ts';
import type { Direction, SendPane } from '../src/shell/sendplan.ts';
import type { Drop, Rect } from '../src/shell/workspace.ts';

const GRID = { width: 1000, height: 600 };
/** Three panes: a wide one on the left, two stacked on the right. */
const PANES: SendPane[] = [
  { id: 1, rect: { x: 0, y: 0, width: 500, height: 600 }, label: 'Orrin 1:1' },
  { id: 2, rect: { x: 501, y: 0, width: 499, height: 300 }, label: 'baro' },
  { id: 3, rect: { x: 501, y: 301, width: 499, height: 299 }, label: 'Moss' },
];
const never = () => false;
const within = (inner: Rect, outer: Rect) => inner.x >= outer.x - 1e-6 && inner.y >= outer.y - 1e-6 && inner.x + inner.width <= outer.x + outer.width + 1e-6 && inner.y + inner.height <= outer.y + outer.height + 1e-6;
const apart = (a: Rect, b: Rect) => a.x + a.width <= b.x + 1e-6 || b.x + b.width <= a.x + 1e-6 || a.y + a.height <= b.y + 1e-6 || b.y + b.height <= a.y + 1e-6;

test('the picture has the grid\'s shape, at most 320 by 200 (F14)', () => {
  const wide = sendPicture(GRID, PANES, 1, never).size;
  assert.ok(Math.abs(wide.width - 320) < 1e-6, 'a grid this wide is limited by the width: 320');
  assert.ok(wide.height < 200, 'and is then under 200 tall');
  assert.ok(Math.abs(wide.width / wide.height - 1000 / 600) < 1e-6, 'the same shape');
  const square = sendPicture({ width: 800, height: 800 }, PANES, 1, never).size;
  assert.ok(Math.abs(square.height - 200) < 1e-6 && square.width <= 320, 'a grid this tall is limited by the height: 200');
  const phone = sendPicture({ width: 346, height: 844 }, PANES, 1, never).size;
  assert.ok(Math.abs(phone.height - 200) < 1e-6 && phone.width < 100, 'a tall grid is a tall picture');
  assert.ok(Math.abs(phone.width / phone.height - 346 / 844) < 1e-6);
  const small = sendPicture({ width: 100, height: 60 }, PANES, 1, never).size;
  assert.deepEqual(small, { width: 100, height: 60 }, 'a small grid is never made bigger');
});

test('every other pane has a band along each edge and its middle, in that order; the pane\'s own place is shown, not clickable (F14)', () => {
  const picture = sendPicture(GRID, PANES, 1, never);
  const [mine, upper, lower] = picture.panes;
  assert.deepEqual([mine.own, upper.own, lower.own], [true, false, false]);
  assert.deepEqual(mine.zones, []);
  assert.deepEqual(upper.zones.map((z) => z.drop), [
    { kind: 'edge', pane: 2, side: 'left' }, { kind: 'edge', pane: 2, side: 'right' },
    { kind: 'edge', pane: 2, side: 'top' }, { kind: 'edge', pane: 2, side: 'bottom' }, { kind: 'body', pane: 2 },
  ] satisfies Drop[]);
  for (const pane of [upper, lower]) {
    assert.ok(within(pane.rect, { x: 0, y: 0, ...picture.size }));
    pane.zones.forEach((z, i) => {
      assert.ok(within(z.rect, pane.rect), `${z.name} is inside its pane`);
      pane.zones.slice(i + 1).forEach((other) => assert.ok(apart(z.rect, other.rect), `${z.name} and ${other.name} overlap`));
    });
  }
});

test('a band is a third of its pane\'s picture, at most 24 px, in each direction on its own (F14)', () => {
  const [, upper] = sendPicture(GRID, PANES, 1, never).panes;
  const [left, right, top, bottom] = upper.zones;
  assert.equal(left.rect.width, 24, 'a big pane: 24 px wide');
  assert.equal(right.rect.width, 24);
  assert.equal(top.rect.height, 24, 'and 24 px high');
  assert.equal(bottom.rect.height, 24);
  const grid = { width: 100, height: 45 };
  const [, small] = sendPicture(grid, [{ id: 1, rect: { x: 0, y: 0, width: 50, height: 45 }, label: 'a' }, { id: 2, rect: { x: 50, y: 0, width: 50, height: 45 }, label: 'b' }], 1, never).panes;
  const [l, r, t, b, mid] = small.zones;
  assert.ok(Math.abs(l.rect.width - 50 / 3) < 1e-6 && Math.abs(r.rect.width - 50 / 3) < 1e-6, 'a small pane: a third of its width');
  assert.ok(Math.abs(t.rect.height - 15) < 1e-6 && Math.abs(b.rect.height - 15) < 1e-6, 'a third of its height, not of its width (50 / 3 would be 16.7)');
  assert.ok(Math.abs(mid.rect.height - 15) < 1e-6 && Math.abs(mid.rect.width - 50 / 3) < 1e-6, 'what is left is the middle');
});

test('the left and right bands run the pane\'s full height, so a corner belongs to them (F14)', () => {
  const [, upper] = sendPicture(GRID, PANES, 1, never).panes;
  const [left, right, top, bottom] = upper.zones;
  assert.equal(left.rect.y, upper.rect.y);
  assert.equal(left.rect.height, upper.rect.height);
  assert.equal(right.rect.height, upper.rect.height);
  const at = (x: number, y: number) => upper.zones.filter((z) => x >= z.rect.x && x < z.rect.x + z.rect.width && y >= z.rect.y && y < z.rect.y + z.rect.height).map((z) => z.name);
  const { x, y, width, height } = upper.rect;
  assert.deepEqual(at(x + 1, y + 1), ['Left of baro'], 'the top left corner');
  assert.deepEqual(at(x + width - 1, y + 1), ['Right of baro'], 'the top right corner');
  assert.deepEqual(at(x + 1, y + height - 1), ['Left of baro'], 'the bottom left corner');
  assert.deepEqual(at(x + width - 1, y + height - 1), ['Right of baro'], 'the bottom right corner');
  assert.deepEqual(at(x + width / 2, y + 1), ['Above baro']);
  assert.deepEqual(at(x + width / 2, y + height - 1), ['Below baro']);
  assert.equal(top.rect.x, left.rect.x + left.rect.width, 'the top band starts where the left band ends');
  assert.equal(bottom.rect.x + bottom.rect.width, right.rect.x, 'and the bottom band ends where the right one starts');
});

test('each place is named by the front tab of its pane: left of, right of, above, below, with (F14)', () => {
  const [, upper, lower] = sendPicture(GRID, PANES, 1, never).panes;
  assert.deepEqual(upper.zones.map((z) => z.name), ['Left of baro', 'Right of baro', 'Above baro', 'Below baro', 'With baro']);
  assert.deepEqual(lower.zones.map((z) => z.name), ['Left of Moss', 'Right of Moss', 'Above Moss', 'Below Moss', 'With Moss']);
});

test('an edge that would join the pane\'s tabs says "With" instead, as the drop will do (F14, F8)', () => {
  const joinsBelowBaro = (drop: Drop) => drop.kind === 'edge' && drop.pane === 2 && (drop.side === 'bottom' || drop.side === 'left');
  const [, upper, lower] = sendPicture(GRID, PANES, 1, joinsBelowBaro).panes;
  assert.deepEqual(upper.zones.map((z) => z.name), ['With baro', 'Right of baro', 'Above baro', 'With baro', 'With baro']);
  assert.deepEqual(lower.zones.map((z) => z.name), ['Left of Moss', 'Right of Moss', 'Above Moss', 'Below Moss', 'With Moss'], 'only the pane asked about');
  assert.deepEqual(upper.zones[0].drop, { kind: 'edge', pane: 2, side: 'left' }, 'the drop is still the edge: the workspace does the joining');
});

test('the picture opens right-aligned under the icon and stays inside the window (F14)', () => {
  const picture = { width: 320, height: 192 };
  const win = { width: 1400, height: 900 };
  assert.deepEqual(sendPlace({ x: 900, y: 10, width: 24, height: 24 }, picture, win), { x: 900 + 24 - 320, y: 10 + 24 + 4 });
  assert.equal(sendPlace({ x: 50, y: 10, width: 24, height: 24 }, picture, win).x, 4, 'not past the left edge');
  assert.equal(sendPlace({ x: 1390, y: 10, width: 24, height: 24 }, picture, win).x, 1400 - 320 - 4, 'not past the right edge');
  assert.equal(sendPlace({ x: 900, y: 800, width: 24, height: 24 }, picture, win).y, 900 - 192 - 4, 'not past the bottom');
  const phone = sendPlace({ x: 330, y: 0, width: 24, height: 24 }, { width: 82, height: 200 }, { width: 390, height: 844 });
  assert.deepEqual(phone, { x: 330 + 24 - 82, y: 28 });
});

/** A picture's places with names: one pane of five (the bands and the middle), and one more place off to the right. */
const PLACES: Record<string, Rect> = {
  left: { x: 0, y: 0, width: 24, height: 200 },
  right: { x: 126, y: 0, width: 24, height: 200 },
  top: { x: 24, y: 0, width: 102, height: 24 },
  bottom: { x: 24, y: 176, width: 102, height: 24 },
  middle: { x: 24, y: 24, width: 102, height: 152 },
  far: { x: 200, y: 0, width: 24, height: 200 },
};
const NAMES = Object.keys(PLACES);
const arrow = (from: string, direction: Direction) => NAMES[nearestPlace(Object.values(PLACES), NAMES.indexOf(from), direction)];

test('an arrow goes to the nearest place that lies that way (F25)', () => {
  assert.equal(arrow('left', 'right'), 'middle', 'not the band across the top or the far side');
  assert.equal(arrow('middle', 'left'), 'left');
  assert.equal(arrow('middle', 'right'), 'right', 'the nearer of the two to the right');
  assert.equal(arrow('middle', 'up'), 'top');
  assert.equal(arrow('middle', 'down'), 'bottom');
  assert.equal(arrow('top', 'down'), 'middle');
  assert.equal(arrow('bottom', 'up'), 'middle');
  assert.equal(arrow('right', 'right'), 'far');
});

test('with no place that way the focus stays: the arrows do not wrap (F25)', () => {
  assert.equal(arrow('left', 'left'), 'left');
  assert.equal(arrow('far', 'right'), 'far');
  assert.equal(arrow('top', 'up'), 'top');
  assert.equal(arrow('bottom', 'down'), 'bottom');
  assert.equal(arrow('left', 'up'), 'left', 'the top band is beside it, not above its edge');
  assert.equal(arrow('left', 'down'), 'left');
});

test('from the first place of a real picture, the arrows reach every place (F25)', () => {
  const places = sendPicture(GRID, PANES, 1, never).panes.flatMap((pane) => pane.zones.map((zone) => zone.rect));
  const reached = new Set([0]);
  for (const from of reached) for (const direction of ['left', 'right', 'up', 'down'] as const) reached.add(nearestPlace(places, from, direction));
  assert.equal(reached.size, places.length);
});

test('a place whose middle is only level with this one\'s edge does not lie past it (F25)', () => {
  const here = { x: 100, y: 100, width: 100, height: 100 };
  /** A small place with its middle there. */
  const at = (x: number, y: number) => ({ x: x - 5, y: y - 5, width: 10, height: 10 });
  const onEdge: [Direction, Rect, Rect][] = [
    ['left', at(100, 150), at(99, 150)],
    ['right', at(200, 150), at(201, 150)],
    ['up', at(150, 100), at(150, 99)],
    ['down', at(150, 200), at(150, 201)],
  ];
  for (const [direction, level, past] of onEdge) {
    assert.equal(nearestPlace([here, level], 0, direction), 0, `${direction}: level with the edge`);
    assert.equal(nearestPlace([here, past], 0, direction), 1, `${direction}: one past it`);
  }
});

test('of two places equally near, an arrow goes to the one that comes first (F25)', () => {
  const here = { x: 100, y: 100, width: 100, height: 100 };
  const above = { x: 20, y: 60, width: 20, height: 20 };
  const below = { x: 20, y: 220, width: 20, height: 20 };
  assert.equal(nearestPlace([here, above, below], 0, 'left'), 1);
  assert.equal(nearestPlace([here, below, above], 0, 'left'), 1);
});
