// Send to's picture of the person's own grid (design/features/frame, F14, Q13, Q18; S4 build calls), with no page: its
// size, each pane's place in it, every clickable place with its name, and where the picture opens. Plain TypeScript with
// erasable syntax and only type imports (erased), so the unit tests run it with `node --experimental-strip-types`.
import type { Drop, PaneId, Rect, Side, Size } from './workspace';

/** The picture is the grid's shape, shrunk to fit this (px). */
export const PICTURE_MAX: Size = { width: 320, height: 200 };
/** A band along a pane's picture is a third of it, at most this (px): the 24 px target wherever the pane's picture is big enough. */
export const ZONE_MAX = 24;
/** What the picture keeps clear of the window's edges (px), and how far under the icon it opens. */
export const WINDOW_MARGIN = 4;
export const BELOW_ICON = 4;

/** One pane of the grid as the window shows it now: where it is, and the label of its front tab (for the names). */
export interface SendPane { id: PaneId; rect: Rect; label: string }
/** One clickable place: the drop it means, where it sits in the picture, and its name (hover, and a screen reader). */
export interface Zone { drop: Drop; rect: Rect; name: string }
export interface PicturePane { id: PaneId; rect: Rect; /** The pane being sent: shown, not clickable. */ own: boolean; zones: Zone[] }
export interface SendPicture { size: Size; panes: PicturePane[] }

const WORDS: Record<Side, string> = { left: 'Left of', right: 'Right of', top: 'Above', bottom: 'Below' };

/**
 * The picture for sending `own` somewhere. Every other pane has a band along each edge and its middle, in that order
 * (left, right, top, bottom, middle); the left and right bands run the pane's full height, so a corner belongs to them. `joins` says whether a drop would join the pane's tabs instead of splitting it
 * (an edge too small to split, F8), and that place is then named "With …": what it says is what happens.
 */
export function sendPicture(grid: Size, panes: SendPane[], own: PaneId, joins: (drop: Drop) => boolean): SendPicture {
  const scale = Math.min(1, PICTURE_MAX.width / grid.width, PICTURE_MAX.height / grid.height);
  const size: Size = { width: grid.width * scale, height: grid.height * scale };
  return {
    size,
    panes: panes.map((pane): PicturePane => {
      const x = pane.rect.x * scale;
      const y = pane.rect.y * scale;
      const w = pane.rect.width * scale;
      const h = pane.rect.height * scale;
      const rect: Rect = { x, y, width: w, height: h };
      if (pane.id === own) return { id: pane.id, rect, own: true, zones: [] };
      const ex = Math.min(ZONE_MAX, w / 3);
      const ey = Math.min(ZONE_MAX, h / 3);
      const place = (drop: Drop, at: Rect, words: string): Zone => ({ drop, rect: at, name: `${joins(drop) ? 'With' : words} ${pane.label}` });
      const edge = (side: Side, at: Rect): Zone => place({ kind: 'edge', pane: pane.id, side }, at, WORDS[side]);
      return {
        id: pane.id, rect, own: false,
        zones: [
          edge('left', { x, y, width: ex, height: h }),
          edge('right', { x: x + w - ex, y, width: ex, height: h }),
          edge('top', { x: x + ex, y, width: w - 2 * ex, height: ey }),
          edge('bottom', { x: x + ex, y: y + h - ey, width: w - 2 * ex, height: ey }),
          { drop: { kind: 'body', pane: pane.id }, rect: { x: x + ex, y: y + ey, width: w - 2 * ex, height: h - 2 * ey }, name: `With ${pane.label}` },
        ],
      };
    }),
  };
}

export type Direction = 'left' | 'right' | 'up' | 'down';

/**
 * Where an arrow goes from one place of the picture (F25): of the places whose middle lies past this one's edge on that
 * side, the one with the nearest middle. With none there the focus stays: the arrows do not wrap.
 */
export function nearestPlace(places: Rect[], from: number, direction: Direction): number {
  const middle = (r: Rect) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
  const here = places[from];
  const at = middle(here);
  const past: Record<Direction, (to: { x: number; y: number }) => boolean> = {
    left: (to) => to.x < here.x,
    right: (to) => to.x > here.x + here.width,
    up: (to) => to.y < here.y,
    down: (to) => to.y > here.y + here.height,
  };
  let best = from;
  let nearest = Infinity;
  places.forEach((place, index) => {
    const to = middle(place);
    const far = Math.hypot(to.x - at.x, to.y - at.y);
    if (past[direction](to) && far < nearest) { best = index; nearest = far; }
  });
  return best;
}

/** Where the picture's top-left corner goes, in the window's coordinates: right-aligned under the icon, kept inside the window. */
export function sendPlace(icon: Rect, picture: Size, window: Size): { x: number; y: number } {
  const within = (at: number, room: number) => Math.max(WINDOW_MARGIN, Math.min(at, room - WINDOW_MARGIN));
  return {
    x: within(icon.x + icon.width - picture.width, window.width - picture.width),
    y: within(icon.y + icon.height + BELOW_ICON, window.height - picture.height),
  };
}
