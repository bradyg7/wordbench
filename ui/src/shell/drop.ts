// Finding the drop (design/features/frame, seam "Finding the drop"; S3 build calls): from where the pointer is and where
// the panes are, which place a drop means. No page: the window measures the panes once, when a drag starts, and asks
// here on every move, so the answer does not shift as the others make room. Plain TypeScript with erasable syntax and
// only type imports (erased), so the unit tests run it with `node --experimental-strip-types`.
import type { Drop, Moving, PaneId, Rect, Side, Size, TabId } from './workspace';
import type { Picture } from './layoutpicture';

export interface Point { x: number; y: number }

/** A band along each of the grid's own edges that means a new column or row across the whole window (px). */
export const WINDOW_BAND = 12;
/** A band along each edge of a pane's body that splits that side is a quarter of the body, at most this (px). */
export const BAND_MAX = 96;

/** One pane as measured: all rects in the grid's own coordinates. */
export interface PaneBox {
  id: PaneId;
  rect: Rect;
  /** The pane's one slim row: the grip, the chips and the buttons. */
  row: Rect;
  /** Each chip, in tab order; none when the pane shows no chips (it holds one tab). */
  chips: Rect[];
  /** Each tab of the pane, in tab order (the chips' tabs, when it shows chips). */
  tabs: TabId[];
  tabCount: number;
}

export interface DropQuery {
  point: Point;
  grid: Size;
  panes: PaneBox[];
  moving: Moving;
  /** The pane the moved thing is in (the pane itself, or the tab's pane). */
  ownPane: PaneId;
  /** The window edges that may take a new row or column; the workspace knows which squeeze a pane too small. */
  windowSides: readonly Side[];
}

/** Whether a point is in a rect: its left and top edges are in, its right and bottom edges are not. */
export const inside = (r: Rect, p: Point): boolean => p.x >= r.x && p.x < r.x + r.width && p.y >= r.y && p.y < r.y + r.height;

interface Reach { side: Side; distance: number; limit: number }

/**
 * The side the pointer is nearest to, among those it is within the limit of. On an exact tie the side listed first wins
 * (left, right, top, bottom: the strict comparison keeps the earlier one), so a corner always answers the same way.
 */
function nearest(reaches: Reach[]): Side | null {
  let best: Reach | null = null;
  for (const reach of reaches) if (reach.distance < reach.limit && (!best || reach.distance < best.distance)) best = reach;
  return best ? best.side : null;
}

/**
 * Which drop the pointer means, or null when letting go there changes nothing: outside the grid (over the strip too), on
 * a hairline, over the pane being dragged, and, for a tab, over the middle of its own body. A tab's own row is a row like
 * any other (S5): the spot is counted among the other chips, as the workspace counts it.
 */
export function findDrop(q: DropQuery): Drop | null {
  const p = q.point;
  if (p.x < 0 || p.y < 0 || p.x >= q.grid.width || p.y >= q.grid.height) return null;

  const edge = nearest([
    { side: 'left', distance: p.x, limit: q.windowSides.includes('left') ? WINDOW_BAND : 0 },
    { side: 'right', distance: q.grid.width - p.x, limit: q.windowSides.includes('right') ? WINDOW_BAND : 0 },
    { side: 'top', distance: p.y, limit: q.windowSides.includes('top') ? WINDOW_BAND : 0 },
    { side: 'bottom', distance: q.grid.height - p.y, limit: q.windowSides.includes('bottom') ? WINDOW_BAND : 0 },
  ]);
  if (edge) return { kind: 'window', side: edge };

  const box = q.panes.find((candidate) => inside(candidate.rect, p));
  if (!box) return null;
  const own = box.id === q.ownPane;
  if (own && q.moving.kind === 'pane') return null;

  if (inside(box.row, p)) {
    // a pane with no chips has one tab, and a tab alone in its row has nowhere else to go
    if (own && !box.chips.length) return null;
    // a tab is in one pane only, so another pane's row finds nothing (-1)
    const held = q.moving.kind === 'tab' ? box.tabs.indexOf(q.moving.tab) : -1;
    const index = box.chips.length ? box.chips.filter((chip, i) => i !== held && chip.x + chip.width / 2 < p.x).length : box.tabCount;
    return { kind: 'row', pane: box.id, index };
  }

  const top = box.row.y + box.row.height;
  const body: Rect = { x: box.rect.x, y: top, width: box.rect.width, height: box.rect.y + box.rect.height - top };
  const across = Math.min(BAND_MAX, body.width / 4);
  const down = Math.min(BAND_MAX, body.height / 4);
  const side = nearest([
    { side: 'left', distance: p.x - body.x, limit: across },
    { side: 'right', distance: body.x + body.width - p.x, limit: across },
    { side: 'top', distance: p.y - body.y, limit: down },
    { side: 'bottom', distance: body.y + body.height - p.y, limit: down },
  ]);
  if (side) return { kind: 'edge', pane: box.id, side };
  return own ? null : { kind: 'body', pane: box.id };
}

/**
 * Whether the pointer is in the band along the grid's top edge, where the layouts show instead of a new row (S4): on the
 * grid, within the band, and nearer the top than the left or right edge (a tie goes to the side, as in `findDrop`).
 */
export function inLayoutsBand(point: Point, grid: Size): boolean {
  if (point.x < 0 || point.y < 0 || point.x >= grid.width || point.y >= grid.height) return false;
  return point.y < WINDOW_BAND && point.y < point.x && point.y < grid.width - point.x;
}

/**
 * Whether the layouts are showing after the pointer moved: they open in the band, and stay while the pointer is in the
 * band or over the picture; once it leaves both they go, and being over where the picture would be does not open them.
 */
export function layoutsShowing(was: boolean, point: Point, grid: Size, picture: Picture): boolean {
  return inLayoutsBand(point, grid) || (was && inside(picture.rect, point));
}

/** The window edges a pointer drag may drop on: the top edge is not one, since it shows the layouts instead (S4). */
export function pointerWindowSides(sides: readonly Side[]): Side[] {
  return sides.filter((side) => side !== 'top');
}

/** What a drag last drew for the pointer: whether the layouts were showing, and the drop shown. */
export interface Aim { open: boolean; drop: Drop | null }

/** Whether the window must draw again for the pointer's new aim: the first time, and whenever the layouts or the drop differ. */
export function aimChanged(drawn: Aim | null, now: Aim): boolean {
  return !drawn || drawn.open !== now.open || !sameDrop(drawn.drop, now.drop);
}

/** The same place, as far as what is drawn goes. */
export function sameDrop(a: Drop | null, b: Drop | null): boolean {
  if (!a || !b) return a === b;
  if (a.kind !== b.kind) return false;
  if (a.kind === 'window' && b.kind === 'window') return a.side === b.side;
  if (a.kind === 'edge' && b.kind === 'edge') return a.pane === b.pane && a.side === b.side;
  if (a.kind === 'layout' && b.kind === 'layout') return a.layout === b.layout && a.box === b.box;
  if (a.kind === 'row' && b.kind === 'row') return a.pane === b.pane && a.index === b.index;
  return a.kind === 'body' && b.kind === 'body' && a.pane === b.pane;
}
