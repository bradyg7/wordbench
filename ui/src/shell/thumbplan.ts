// The scroll thumb's arithmetic (design/features/frame, F21; S10 build calls): how tall it is, where it sits, and where a
// drag of it scrolls the tab to. No page: plain TypeScript with erasable syntax, so the unit tests run it with
// `node --experimental-strip-types`. All in px, measured from the top of the pane's body.

/** However long the tab, the thumb stays tall enough to catch. */
const SHORTEST = 30;
/** How near the pane's right edge the pointer is "at the edge". */
const EDGE = 16;

export interface Thumb { top: number; height: number }

/** The tab's sizes as the page gives them: what shows (`view`), the whole of it (`content`) and how far down it is. */
export interface Scrolled { view: number; content: number; top: number }

const heightOf = (view: number, content: number) => Math.min(view, Math.max(SHORTEST, (view * view) / content));

/** The thumb for a tab, or null when the tab fits its pane, which never has one. */
export function thumbFor({ view, content, top }: Scrolled): Thumb | null {
  if (content <= view) return null;
  const height = heightOf(view, content);
  const far = content - view;
  return { height, top: (Math.min(far, Math.max(0, top)) / far) * (view - height) };
}

/** Where the tab is scrolled to once the thumb has been dragged `by` px from where it was at `top`: the thumb stays under the pointer. */
export function draggedTo({ view, content, top }: Scrolled, by: number): number {
  const far = content - view;
  const room = view - heightOf(view, content);
  // a pane no taller than the thumb has nowhere to drag to. A tab that fits has no thumb to drag at all (thumbFor gives null), so it is not asked about here
  if (room <= 0) return top;
  return Math.min(far, Math.max(0, top + (by * far) / room));
}

/** Whether a pointer is at the right edge of a pane's body (inside it, or on its very edge). */
export function atEdge(point: { x: number; y: number }, box: { left: number; right: number; top: number; bottom: number }): boolean {
  return point.y >= box.top && point.y < box.bottom && point.x <= box.right && box.right - point.x <= EDGE;
}
