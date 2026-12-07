// Reordering by hand (design/features/frame, F11, F12; S5 build calls): where a held chip, or a held item of the tab list,
// lands among the others and how far each other one slides aside. One function for both, since a row runs along x and a
// list along y and the rule is the same along either: items are only a start and a size on one axis. No page: the window
// measures the items once, when the press becomes a reorder, and asks here on every move. Plain TypeScript with erasable
// syntax, so the unit tests run it with `node --experimental-strip-types`.

/** One item along an axis: where it starts (px) and how long it is. */
export interface Extent { start: number; size: number }

/** What a held item does for a pointer that has moved `delta` px along the axis since it was pressed. */
export interface Placing {
  /** How far the held item is from where it started: the pointer's move, held between the bounds. */
  offset: number;
  /** Where it lands among the others (the index it would have once taken out of the order and put back). */
  index: number;
  /** How far each item slides to make room, in the items' own order; the held one's is 0. */
  slides: number[];
}

/**
 * The held item follows the pointer along the axis but stays within `bounds` (the first item's start to the last item's
 * end); it lands after every other item whose centre is before its own; each other item that now sits on the other side of
 * it slides by the held item's size plus the gap between items, towards where the held one was.
 */
export function placeHeld(
  items: readonly Extent[], heldAt: number, delta: number, bounds: { min: number; max: number },
): Placing {
  const me = items[heldAt];
  // an item half out of view at the start can always move the other way, so it never jumps when it is picked up
  const low = Math.min(0, bounds.min - me.start);
  const high = Math.max(0, bounds.max - (me.start + me.size));
  const offset = Math.max(low, Math.min(high, delta));
  const centre = me.start + offset + me.size / 2;
  let index = 0;
  items.forEach((other, i) => { if (i !== heldAt && other.start + other.size / 2 < centre) index++; });
  // held against an end of the items it lands at that end, whatever the widths:
  // a long item's centre may never reach the centre of a short last one
  const last = items[items.length - 1];
  if (me.start + offset + me.size >= last.start + last.size) index = items.length - 1;
  else if (me.start + offset <= items[0].start) index = 0;
  // the gap is read from the layout: after the held item when something follows it, else before it
  const gap = heldAt + 1 < items.length ? items[heldAt + 1].start - (me.start + me.size)
    : heldAt > 0 ? me.start - (items[heldAt - 1].start + items[heldAt - 1].size) : 0;
  const step = me.size + gap;
  const slides = items.map((_, i) => {
    // an item after the held one is at one less once the held one is taken out of the order
    if (i > heldAt && i - 1 < index) return -step;
    if (i < heldAt && i >= index) return step;
    return 0;
  });
  return { offset, index, slides };
}
