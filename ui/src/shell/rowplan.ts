// What a pane's row shows when the pane is narrow (design/features/frame, S6 build call "A row too narrow for its icons"). The grip,
// the count, ← → ↖ and ✕ always stay, each 24 px; when they and the wanted icons do not all fit, Send to goes first, then full screen
// (both stay reachable: Send to by dragging the grip, full screen by Ctrl+Enter), and below that the row goes tight (no gaps, no
// padding). No page: plain TypeScript with erasable syntax, so the unit tests run it with `node --experimental-strip-types`.

/** What the row needs to decide, in px and counts. */
export interface RowNeeds {
  /** The pane's width. */
  width: number;
  /** Whether the pane holds several tabs, so its count may show (it and the chips keep their room whether or not the count shows right now, so the answer never flips with it). */
  count: boolean;
  /** How many of ←, → and ↖ the row shows. */
  steps: number;
  /** Whether the pane's ✕ shows. */
  closable: boolean;
  /** The icons that are wanted (there is another pane to send to, or to cover). */
  sendTo: boolean;
  fullScreen: boolean;
}

export interface RowPlan {
  sendTo: boolean;
  fullScreen: boolean;
  /** Whether the row drops its gaps and padding to make room. */
  tight: boolean;
}

const ICON = 24;
const NORMAL = { gap: 4, padding: 4, count: 40 };
const TIGHT = { gap: 0, padding: 0, count: 28 };
/** What the chips' box keeps while the pane holds several tabs: a chip's name and its ✕, so a chip can still be pressed and dragged. */
const CHIPS = 48;

/** The width the row needs: its padding, its items (the grip, the chips' box, which has room of its own only in a pane of several tabs, and the rest) and the gaps between them. */
const needed = (spacing: typeof NORMAL, needs: RowNeeds, icons: number): number => {
  const items = 2 + (needs.count ? 1 : 0) + needs.steps + icons + (needs.closable ? 1 : 0);
  const widths = ICON + (needs.count ? spacing.count + CHIPS : 0) + (needs.steps + icons + (needs.closable ? 1 : 0)) * ICON;
  return 2 * spacing.padding + widths + (items - 1) * spacing.gap;
};

/** The richest row that fits: all the wanted icons, then without Send to, then without either; each first with normal spacing, then tight. */
export function planRow(needs: RowNeeds): RowPlan {
  const tries: Pick<RowPlan, 'sendTo' | 'fullScreen'>[] = [
    { sendTo: needs.sendTo, fullScreen: needs.fullScreen },
    { sendTo: false, fullScreen: needs.fullScreen },
    { sendTo: false, fullScreen: false },
  ];
  for (const icons of tries) {
    const count = Number(icons.sendTo) + Number(icons.fullScreen);
    if (needed(NORMAL, needs, count) <= needs.width) return { ...icons, tight: false };
    if (needed(TIGHT, needs, count) <= needs.width) return { ...icons, tight: true };
  }
  return { sendTo: false, fullScreen: false, tight: true };
}
