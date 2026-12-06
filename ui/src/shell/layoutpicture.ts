// The picture of the layouts (design/features/frame, F9; S4 build calls): where each layout and each of its boxes sits
// when they are drawn side by side at the top centre of the grid, and which box a point is over. No page: the window
// draws what this says and the drag asks it on every move. Plain TypeScript with erasable syntax and only type imports
// (erased), so the unit tests run it with `node --experimental-strip-types`; the layouts' shapes are handed in.
import type { LayoutDrop, LayoutName, LayoutShape, Rect, Size } from './workspace';

/** One layout drawn at full size (px); the whole picture shrinks together when the grid is narrower than the row. */
export const THUMB: Size = { width: 72, height: 44 };
/** The space between two layouts, around them inside the picture, and between two boxes of one layout (px, before shrinking). */
export const GAP = 8;
export const PAD = 8;
export const BOX_GAP = 2;
/** How far the picture sits from the grid's top edge, and the least from its sides (px): it overlaps the top band, so the pointer goes straight in. */
export const TOP = 4;
export const SIDE_MIN = 4;

export interface PictureLayout { name: LayoutName; rect: Rect; /** Each box, counted column by column, top to bottom within a column. */ boxes: Rect[] }
export interface Picture { rect: Rect; layouts: PictureLayout[]; scale: number }

const inside = (r: Rect, x: number, y: number): boolean => x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height;

/** One layout's boxes inside its rect: columns by their shares, a small gap between neighbours. */
function boxesOf(shape: LayoutShape, rect: Rect, gap: number): Rect[] {
  const total = shape.cols.reduce((a, b) => a + b, 0);
  const room = rect.width - gap * (shape.cols.length - 1);
  const out: Rect[] = [];
  let x = rect.x;
  shape.cols.forEach((share, c) => {
    const width = (room * share) / total;
    const rows = shape.rows[c];
    const height = (rect.height - gap * (rows - 1)) / rows;
    for (let r = 0; r < rows; r++) out.push({ x, y: rect.y + r * (height + gap), width, height });
    x += width + gap;
  });
  return out;
}

/** The layouts side by side, at the grid's top centre, shrunk to fit a narrow grid. */
export function layoutsPicture(grid: Size, order: readonly LayoutName[], shapes: Record<LayoutName, LayoutShape>): Picture {
  const natural = 2 * PAD + order.length * THUMB.width + (order.length - 1) * GAP;
  const scale = Math.min(1, Math.max(grid.width - 2 * SIDE_MIN, 1) / natural);
  const width = natural * scale;
  const height = (2 * PAD + THUMB.height) * scale;
  const rect: Rect = { x: (grid.width - width) / 2, y: TOP, width, height };
  const layouts = order.map((name, i): PictureLayout => {
    const at: Rect = { x: rect.x + (PAD + i * (THUMB.width + GAP)) * scale, y: rect.y + PAD * scale, width: THUMB.width * scale, height: THUMB.height * scale };
    return { name, rect: at, boxes: boxesOf(shapes[name], at, BOX_GAP * scale) };
  });
  return { rect, layouts, scale };
}

/** Whether a point is over the picture, its margin included. */
export const overPicture = (picture: Picture, point: { x: number; y: number }): boolean => inside(picture.rect, point.x, point.y);

/** The box under a point, as a drop; only boxes of layouts that are offered answer, so a dimmed layout lights nothing. */
export function layoutBoxAt(picture: Picture, point: { x: number; y: number }, offered: readonly LayoutName[]): LayoutDrop | null {
  for (const layout of picture.layouts) {
    if (!offered.includes(layout.name)) continue;
    const box = layout.boxes.findIndex((r) => inside(r, point.x, point.y));
    if (box >= 0) return { kind: 'layout', layout: layout.name, box };
  }
  return null;
}
