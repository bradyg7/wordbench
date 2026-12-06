// Send to's picture of the grid (design/features/frame, F14): its size, each pane's zones and their names, and where it
// opens. No window: the panes are plain boxes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sendPicture, sendPlace, PICTURE_MAX, ZONE_MAX } from '../src/shell/sendplan.ts';
import type { SendPane } from '../src/shell/sendplan.ts';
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

test('the picture has the grid\'s shape, at most 260 by 160 (F14)', () => {
  const wide = sendPicture(GRID, PANES, 1, never).size;
  assert.ok(wide.width <= PICTURE_MAX.width + 1e-6 && wide.height <= PICTURE_MAX.height + 1e-6);
  assert.ok(Math.abs(wide.width / wide.height - 1000 / 600) < 1e-6, 'the same shape');
  assert.equal(Math.max(wide.width / PICTURE_MAX.width, wide.height / PICTURE_MAX.height), 1, 'as large as it may be');
  const phone = sendPicture({ width: 346, height: 844 }, PANES, 1, never).size;
  assert.ok(phone.height <= 160 + 1e-6 && phone.width < 100, 'a tall grid is a tall picture');
  assert.ok(Math.abs(phone.width / phone.height - 346 / 844) < 1e-6);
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

test('a band is a quarter of its pane\'s picture, at most 14 px (F14)', () => {
  const [, upper] = sendPicture(GRID, PANES, 1, never).panes;
  const [left, , top] = upper.zones;
  assert.equal(left.rect.width, ZONE_MAX, 'a big pane: 14 px');
  assert.equal(top.rect.height, ZONE_MAX);
  const tiny = sendPicture({ width: 100, height: 100 }, [{ id: 1, rect: { x: 0, y: 0, width: 50, height: 100 }, label: 'a' }, { id: 2, rect: { x: 51, y: 0, width: 49, height: 100 }, label: 'b' }], 1, never);
  const small = tiny.panes[1];
  assert.ok(Math.abs(small.zones[0].rect.width - small.rect.width / 4) < 1e-6, 'a small pane: a quarter');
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
  const picture = { width: 260, height: 156 };
  const win = { width: 1400, height: 900 };
  assert.deepEqual(sendPlace({ x: 900, y: 10, width: 24, height: 24 }, picture, win), { x: 900 + 24 - 260, y: 10 + 24 + 4 });
  assert.equal(sendPlace({ x: 50, y: 10, width: 24, height: 24 }, picture, win).x, 4, 'not past the left edge');
  assert.equal(sendPlace({ x: 1390, y: 10, width: 24, height: 24 }, picture, win).x, 1400 - 260 - 4, 'not past the right edge');
  assert.equal(sendPlace({ x: 900, y: 800, width: 24, height: 24 }, picture, win).y, 900 - 156 - 4, 'not past the bottom');
  const phone = sendPlace({ x: 330, y: 0, width: 24, height: 24 }, { width: 65, height: 160 }, { width: 390, height: 844 });
  assert.deepEqual(phone, { x: 330 + 24 - 65, y: 28 });
});
