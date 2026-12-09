// The picture of the layouts (design/features/frame, F9): where each layout and box sits, shrunk to fit, and which box a
// point is over. No window: the shapes come from the workspace.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inside } from '../src/shell/drop.ts';
import { layoutBoxAt, layoutsPicture } from '../src/shell/layoutpicture.ts';
import type { Picture } from '../src/shell/layoutpicture.ts';
import { LAYOUT_NAMES, LAYOUTS, boxCount } from '../src/shell/workspace.ts';
import type { Rect } from '../src/shell/workspace.ts';

// the design's numbers, written out here so a change to them is seen: a 72 by 44 layout, 8 px between and around, 2 px between boxes, 4 px from the top
const THUMB = { width: 72, height: 44 };
const PAD = 8;
const BOX_GAP = 2;
const TOP = 4;
const picture = (width: number): Picture => layoutsPicture({ width, height: 600 }, LAYOUT_NAMES, LAYOUTS);
const within = (inner: Rect, outer: Rect) =>
  inner.x >= outer.x - 1e-6 && inner.y >= outer.y - 1e-6 && inner.x + inner.width <= outer.x + outer.width + 1e-6 && inner.y + inner.height <= outer.y + outer.height + 1e-6;
const apart = (a: Rect, b: Rect) => a.x + a.width <= b.x + 1e-6 || b.x + b.width <= a.x + 1e-6 || a.y + a.height <= b.y + 1e-6 || b.y + b.height <= a.y + 1e-6;
const middle = (r: Rect) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });

test('the five layouts sit side by side at the grid\'s top centre, each as a small picture of its boxes (F9)', () => {
  const p = picture(1000);
  assert.deepEqual(p.layouts.map((l) => l.name), ['halves', 'thirds', 'wide', 'stack', 'quarters']);
  assert.equal(p.scale, 1);
  assert.equal(p.rect.x + p.rect.width / 2, 500, 'centred');
  assert.equal(p.rect.y, TOP, 'it begins inside the top band, so the pointer goes straight in');
  assert.equal(p.rect.width, 2 * PAD + 5 * THUMB.width + 4 * 8);
  assert.equal(p.rect.height, 2 * PAD + THUMB.height);
  assert.equal(p.layouts[0].rect.x, p.rect.x + PAD);
  assert.equal(p.layouts[0].rect.y, p.rect.y + PAD);
  p.layouts.forEach((l, i) => {
    assert.deepEqual([l.rect.width, l.rect.height], [THUMB.width, THUMB.height]);
    assert.ok(within(l.rect, p.rect));
    if (i) assert.ok(p.layouts[i - 1].rect.x + p.layouts[i - 1].rect.width < l.rect.x, 'left to right, apart');
    assert.equal(l.boxes.length, boxCount(l.name));
    for (const box of l.boxes) assert.ok(within(box, l.rect));
    l.boxes.forEach((a, k) => l.boxes.slice(k + 1).forEach((b) => assert.ok(apart(a, b), `${l.name}: two boxes overlap`)));
  });
});

test('each layout\'s boxes are its own shape, counted column by column, top to bottom (F9)', () => {
  const by = (name: string) => picture(1000).layouts.find((l) => l.name === name)!.boxes;
  const [a, b, c] = by('thirds');
  assert.ok(a.x < b.x && b.x < c.x && a.y === b.y && Math.abs(a.width - b.width) < 1e-6);
  const [wide, narrow] = by('wide');
  assert.ok(Math.abs(wide.width - 2 * narrow.width) < 1e-6, 'twice as wide');
  const top = picture(1000).layouts[3].rect.y;
  const [whole, upper, lower] = by('stack');
  assert.ok(whole.height > upper.height && upper.x === lower.x && whole.x < upper.x);
  assert.deepEqual([whole.y, whole.height], [top, THUMB.height], 'the one box is the whole layout height');
  assert.equal(upper.y, top, 'the two boxes start at the top');
  assert.equal(upper.height, (THUMB.height - BOX_GAP) / 2);
  assert.equal(lower.y, upper.y + upper.height + BOX_GAP, 'with the gap between them');
  assert.equal(lower.y + lower.height, top + THUMB.height, 'and end at the bottom');
  const [q0, q1, q2, q3] = by('quarters');
  assert.ok(q0.x === q1.x && q2.x === q3.x && q2.x > q0.x && q0.y === q2.y && q1.y === q3.y);
  assert.equal(q1.y, q0.y + q0.height + BOX_GAP, 'the second row starts a gap below the first');
  assert.equal(q0.height, (THUMB.height - BOX_GAP) / 2);
  assert.equal(q0.x + q0.width + BOX_GAP, q2.x, 'and the second column a gap right of the first');
});

test('the picture shrinks as a whole to fit a narrow grid, and stays inside it (F9)', () => {
  for (const width of [346, 390, 400]) {
    const p = picture(width);
    assert.ok(p.scale < 1, `${width} wide: shrunk`);
    assert.ok(p.rect.x >= 0 && p.rect.x + p.rect.width <= width, `${width} wide: inside the grid`);
    assert.ok(Math.abs(p.rect.x + p.rect.width / 2 - width / 2) < 1e-6);
    for (const l of p.layouts) assert.ok(within(l.rect, p.rect));
  }
  const narrow = picture(346);
  const scale = (346 - 8) / (2 * PAD + 5 * THUMB.width + 4 * 8);
  assert.ok(Math.abs(narrow.scale - scale) < 1e-9);
  assert.ok(Math.abs(narrow.rect.height - (2 * PAD + THUMB.height) * scale) < 1e-9, 'the height shrinks with it');
  assert.ok(Math.abs(narrow.rect.width - 338) < 1e-9, 'it fills the grid less its 4 px sides');
  assert.ok(Math.abs(narrow.layouts[0].rect.x - (narrow.rect.x + PAD * scale)) < 1e-9, 'so does the margin around the layouts');
  assert.ok(Math.abs(narrow.layouts[0].rect.y - (narrow.rect.y + PAD * scale)) < 1e-9);
  assert.ok(Math.abs(narrow.layouts[0].rect.width - THUMB.width * scale) < 1e-9);
  const q = narrow.layouts[4].boxes;
  assert.ok(Math.abs(q[1].y - (q[0].y + q[0].height + BOX_GAP * scale)) < 1e-9, 'and the gap between two boxes');
});

test('the box under a point is the one picked, and only an offered layout answers (F9)', () => {
  const p = picture(1000);
  const all = [...LAYOUT_NAMES];
  const thirds = p.layouts[1];
  assert.deepEqual(layoutBoxAt(p, middle(thirds.boxes[2]), all), { kind: 'layout', layout: 'thirds', box: 2 });
  assert.deepEqual(layoutBoxAt(p, middle(p.layouts[3].boxes[1]), all), { kind: 'layout', layout: 'stack', box: 1 });
  assert.deepEqual(layoutBoxAt(p, middle(p.layouts[4].boxes[3]), all), { kind: 'layout', layout: 'quarters', box: 3 });
  assert.equal(layoutBoxAt(p, middle(thirds.boxes[0]), ['halves', 'quarters']), null, 'a dimmed layout lights nothing');
  assert.deepEqual(layoutBoxAt(p, middle(p.layouts[0].boxes[0]), ['halves']), { kind: 'layout', layout: 'halves', box: 0 });
});

test('over the picture but on no box is no drop; so is anywhere else (F9)', () => {
  const p = picture(1000);
  const [one, two] = p.layouts[0].boxes;
  const between = { x: (one.x + one.width + two.x) / 2 - 0.0, y: one.y + 5 };
  assert.ok(inside(p.rect, between));
  assert.equal(layoutBoxAt(p, { x: one.x + one.width + 0.5, y: one.y + 5 }, [...LAYOUT_NAMES]), null, 'in the gap between two boxes');
  assert.equal(layoutBoxAt(p, { x: p.rect.x + 1, y: p.rect.y + 1 }, [...LAYOUT_NAMES]), null, 'in the picture\'s own margin');
  assert.ok(inside(p.rect, { x: p.rect.x + 1, y: p.rect.y + 1 }));
  assert.equal(inside(p.rect, { x: 5, y: 300 }), false);
  const { x, y, width, height } = p.layouts[0].boxes[0];
  assert.deepEqual(layoutBoxAt(p, { x, y }, [...LAYOUT_NAMES]), { kind: 'layout', layout: 'halves', box: 0 }, 'a box includes its left and top edges');
  assert.equal(layoutBoxAt(p, { x: x + width, y: y + 1 }, [...LAYOUT_NAMES]), null, 'and not its right edge');
  assert.equal(layoutBoxAt(p, { x: x + 1, y: y + height }, [...LAYOUT_NAMES]), null, 'nor its bottom edge');
  assert.equal(layoutBoxAt(p, { x: 5, y: 300 }, [...LAYOUT_NAMES]), null);
  assert.equal(inside(p.rect, { x: 500, y: p.rect.y + p.rect.height + 1 }), false);
});
