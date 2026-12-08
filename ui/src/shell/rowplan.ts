// What a pane's row shows when the pane is narrow (design/features/frame, S6 build call "A row too narrow for its icons"). The grip,
// the count, ← → ↖ and ✕ always stay, each 24 px; when they and the wanted icons do not all fit, Send to goes first, then full screen
// (both stay reachable: Send to by dragging the grip, full screen by Ctrl+Enter), and below that the row goes tight (no gaps, no
// padding). No page: plain TypeScript with erasable syntax, so the unit tests run it with `node --experimental-strip-types`.

export interface RowNeeds {
  width: number;
  /** Whether the pane holds several tabs, so its count may show (it and the chips keep their room whether or not the count shows right now, so the answer never flips with it). */
  count: boolean;
  steps: number;
  closable: boolean;
  sendTo: boolean;
  fullScreen: boolean;
}

export interface RowPlan {
  sendTo: boolean;
  fullScreen: boolean;
  tight: boolean;
}

// These numbers mirror shell.css, which draws the row: ICON is the 24 px of `.grip`, `.ib`, `.chip-x` and `.count`'s min-width; NORMAL is
// `.row`'s gap and padding (var(--space-1)) and the count's usual width; TIGHT is `.pane.tight` (no gap or padding, the count's 2 px
// padding). Change one side and the other must follow, or an icon is cut off or room is wasted.
const ICON = 24;
const NORMAL = { gap: 4, padding: 4, count: 40 };
const TIGHT = { gap: 0, padding: 0, count: 28 };
/** Mirrors `.chip-name`'s min-width (24 px) and `.chip-x` (24 px) in shell.css: the least a chip needs to be pressed and dragged. */
const CHIPS = 48;

/** The width the row needs: its padding, its items (the grip, the chips' box, which has room of its own only in a pane of several tabs, and the rest) and the gaps between them. */
const needed = (spacing: typeof NORMAL, needs: RowNeeds, icons: number): number => {
  const items = 2 + (needs.count ? 1 : 0) + needs.steps + icons + (needs.closable ? 1 : 0);
  const widths = ICON + (needs.count ? spacing.count + CHIPS : 0) + (needs.steps + icons + (needs.closable ? 1 : 0)) * ICON;
  return 2 * spacing.padding + widths + (items - 1) * spacing.gap;
};

/** Send to goes before full screen because dragging the grip still reaches Send to's places, while full screen has only the icon and Ctrl+Enter; spacing tightens only after the icons would be dropped at normal spacing. */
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
