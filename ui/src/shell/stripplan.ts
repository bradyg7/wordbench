// Where the strip goes (design/features/frame, F26; S10 build calls): the four edges it can sit on, and which one a
// pointer dragging it means. No page: plain TypeScript with erasable syntax, so the unit tests run it with
// `node --experimental-strip-types`.
import type { Side, Size } from './workspace';

export const STRIP_SIDES: readonly Side[] = ['left', 'right', 'top', 'bottom'];

/** How near a window edge the pointer must be for the strip to show there. */
const REACH = 80;

/**
 * The edge the strip shows on while it is dragged: the nearest one within reach of the pointer (the edge it was on, when
 * that one is as near as any), and away from every edge the one it was on.
 */
export function sideUnder(point: { x: number; y: number }, window: Size, was: Side): Side {
  const away: Record<Side, number> = { left: point.x, right: window.width - point.x, top: point.y, bottom: window.height - point.y };
  const nearest = Math.min(...STRIP_SIDES.map((side) => away[side]));
  if (nearest > REACH || away[was] === nearest) return was;
  return STRIP_SIDES.find((side) => away[side] === nearest)!;
}
