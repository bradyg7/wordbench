// Where Send to's picture opens when it belongs to a trail entry (design/features/frame, F18, F19; S7 build calls): beside the
// list or tab that holds the entry, not under an icon. Plain TypeScript with erasable syntax and only a type import (erased),
// so the unit tests run it with `node --experimental-strip-types`.
import type { Rect, Size } from './workspace';

/** What the picture keeps clear of the window's edges, and of the list or tab it sits beside (px). */
export const BESIDE_MARGIN = 4;

/**
 * Where the picture's top-left corner goes, in the window's coordinates: to the right of `host` (the list, or the tab's
 * pane) when it fits there, else on its left, its top level with the entry and moved up (or down) to stay inside the window.
 */
export function sendBeside(host: Rect, entry: Rect, picture: Size, window: Size): { x: number; y: number } {
  const right = host.x + host.width + BESIDE_MARGIN;
  const x = right + picture.width <= window.width - BESIDE_MARGIN ? right : Math.max(BESIDE_MARGIN, host.x - BESIDE_MARGIN - picture.width);
  const y = Math.max(BESIDE_MARGIN, Math.min(entry.y, window.height - BESIDE_MARGIN - picture.height));
  return { x, y };
}
