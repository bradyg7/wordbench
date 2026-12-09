// Where the tab list sits (design/features/frame, F12; S5 build calls; Q35, Q41: what a pane opens stays inside its edges).
// No page: the window measures the pane, its row and the list's own height and asks here. Plain TypeScript with erasable
// syntax and only a type import (erased), so the unit tests run it with `node --experimental-strip-types`.
import type { Rect, Size } from './workspace';

/**
 * The list's box in the pane's own coordinates: right under the row, from the pane's left edge to its right with no
 * margin, as tall as its items (`content`) but at most the pane's body (what is under the row), scrolling inside past that.
 */
export function listPlace(pane: Size, row: number, content: number): Rect {
  const body = Math.max(0, pane.height - row);
  return { x: 0, y: row, width: pane.width, height: Math.max(0, Math.min(content, body)) };
}
