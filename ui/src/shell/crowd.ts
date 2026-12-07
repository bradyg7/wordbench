// A crowded row (F12, Q40): the chips keep their natural width and scroll sideways; the count of every tab shows only while
// they do not all fit, checked whenever the row's width or its chips change. The front tab's chip is scrolled into view
// whenever it comes to the front. This is the window's, drawn into the elements it passes; it keeps no state of its own.
import type { TabId } from './workspace';

/** What the rule on whether the chips fit is decided from: sizes the window measures, in px. */
export interface Fit {
  /** How many chips the row holds. */
  chips: number;
  /** The width of all the chips together, and the width of the box they scroll in. */
  scrollWidth: number;
  clientWidth: number;
  /** Whether the count shows now, how wide it is, and the gap between it and the chips. */
  countShown: boolean;
  countWidth: number;
  gap: number;
}

/**
 * Whether the row is crowded. It is decided as if the count were not there (it takes room itself, and counting it would
 * flip the answer back and forth): the chips do not fit when they are wider than their box plus the room the count takes now.
 */
export function isCrowded(fit: Fit): boolean {
  const room = fit.clientWidth + (fit.countShown ? fit.countWidth + fit.gap : 0);
  return fit.chips > 0 && fit.scrollWidth > room;
}

/** What a row needs for this: its elements, and the chips it shows. */
export interface CrowdRow {
  pane: HTMLElement;
  row: HTMLElement;
  chips: HTMLElement;
  count: HTMLButtonElement;
  /** What the count was last drawn for. */
  countKey: string;
  chipEls: Map<TabId, { chip: HTMLElement; front: boolean }>;
}

export interface Crowd {
  /** Starts watching the row's chips for a change of width. */
  watch(row: CrowdRow): void;
  unwatch(row: CrowdRow): void;
  /** Draws the number of tabs on the count (only when it changed). */
  drawCount(row: CrowdRow, tabs: number): void;
  /** Asks again whether the chips fit, and shows or hides the count. */
  check(row: CrowdRow): void;
  /** Scrolls the chip sideways into view inside its row, and nothing else. */
  reveal(row: CrowdRow, chip: HTMLElement): void;
}

/** `onUncrowded` is told when a count goes (the tab list that count opened must close with it). */
export function createCrowd(onUncrowded: (count: HTMLElement) => void): Crowd {
  const rowOfChips = new WeakMap<Element, CrowdRow>();

  const reveal = (row: CrowdRow, chip: HTMLElement) => {
    const inside = row.chips.getBoundingClientRect();
    const box = chip.getBoundingClientRect();
    if (box.width === 0) return;
    // a chip wider than the row (a narrow pane) shows its start rather than its end
    if (box.left < inside.left) row.chips.scrollLeft += box.left - inside.left;
    else if (box.right > inside.right) row.chips.scrollLeft += Math.min(box.right - inside.right, box.left - inside.left);
  };

  const check = (row: CrowdRow) => {
    const shown = !row.count.hidden;
    const crowded = isCrowded({
      chips: row.chipEls.size, scrollWidth: row.chips.scrollWidth, clientWidth: row.chips.clientWidth,
      countShown: shown, countWidth: row.count.offsetWidth, gap: parseFloat(getComputedStyle(row.row).columnGap) || 0,
    });
    if (crowded === shown) return;
    row.count.hidden = !crowded;
    if (!crowded) onUncrowded(row.count);
    const front = [...row.chipEls.values()].find((chip) => chip.front);
    if (front) reveal(row, front.chip);
  };

  // asked a frame later: showing or hiding the count resizes the chips, which a watcher must not do while it is being told
  const watcher = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const row = rowOfChips.get(entry.target);
      if (row) requestAnimationFrame(() => { if (row.pane.isConnected) check(row); });
    }
  });

  return {
    watch(row) { rowOfChips.set(row.chips, row); watcher.observe(row.chips); },
    unwatch(row) { watcher.unobserve(row.chips); },
    drawCount(row, tabs) {
      const key = String(tabs);
      if (row.countKey === key) return;
      row.countKey = key;
      row.count.textContent = `${tabs} ▾`;
      row.count.setAttribute('aria-label', `Every tab in this pane (${tabs})`);
    },
    check,
    reveal,
  };
}
