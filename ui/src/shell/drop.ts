// Finding the drop (design/features/frame, seam "Finding the drop"; S3 build calls): from where the pointer is and where
// the panes are, which place a drop means. No page: the window measures the panes once, when a drag starts, and asks
// here on every move, so the answer does not shift as the others make room. Plain TypeScript with erasable syntax and
// only type imports (erased), so the unit tests run it with `node --experimental-strip-types`.
import type { Drop, Moving, PaneId, Rect, Side, Size } from './workspace';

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

const inside = (r: Rect, p: Point): boolean => p.x >= r.x && p.x < r.x + r.width && p.y >= r.y && p.y < r.y + r.height;

/** The side whose distance is the smallest of those under their limit, the nearer winning at a corner. */
function nearest(candidates: [Side, number, number][]): Side | null {
  let best: [Side, number] | null = null;
  for (const [side, distance, limit] of candidates) if (distance < limit && (!best || distance < best[1])) best = [side, distance];
  return best ? best[0] : null;
}

/**
 * Which drop the pointer means, or null when letting go there changes nothing: outside the grid (over the strip too), on
 * a hairline, over the pane being dragged, and, for a tab, over its own row or the middle of its own body (reordering
 * along the row is S5).
 */
export function findDrop(q: DropQuery): Drop | null {
  const p = q.point;
  if (p.x < 0 || p.y < 0 || p.x >= q.grid.width || p.y >= q.grid.height) return null;

  const edge = nearest([
    ['left', p.x, q.windowSides.includes('left') ? WINDOW_BAND : 0],
    ['right', q.grid.width - p.x, q.windowSides.includes('right') ? WINDOW_BAND : 0],
    ['top', p.y, q.windowSides.includes('top') ? WINDOW_BAND : 0],
    ['bottom', q.grid.height - p.y, q.windowSides.includes('bottom') ? WINDOW_BAND : 0],
  ]);
  if (edge) return { kind: 'window', side: edge };

  const box = q.panes.find((candidate) => inside(candidate.rect, p));
  if (!box) return null;
  const own = box.id === q.ownPane;
  if (own && q.moving.kind === 'pane') return null;

  if (inside(box.row, p)) {
    if (own) return null;
    const index = box.chips.length ? box.chips.filter((chip) => chip.x + chip.width / 2 < p.x).length : box.tabCount;
    return { kind: 'row', pane: box.id, index };
  }

  const top = box.row.y + box.row.height;
  const body: Rect = { x: box.rect.x, y: top, width: box.rect.width, height: box.rect.y + box.rect.height - top };
  const across = Math.min(BAND_MAX, body.width / 4);
  const down = Math.min(BAND_MAX, body.height / 4);
  const side = nearest([
    ['left', p.x - body.x, across],
    ['right', body.x + body.width - p.x, across],
    ['top', p.y - body.y, down],
    ['bottom', body.y + body.height - p.y, down],
  ]);
  if (side) return { kind: 'edge', pane: box.id, side };
  return own ? null : { kind: 'body', pane: box.id };
}
