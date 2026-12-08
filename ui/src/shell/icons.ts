// The shell's icons, each written once: the window's row, the strip and the right-click menu share them.
import { icon } from './dom';

export const GRIP = '<svg viewBox="0 0 12 16" aria-hidden="true"><circle cx="3.5" cy="3" r="1.4"/><circle cx="8.5" cy="3" r="1.4"/><circle cx="3.5" cy="8" r="1.4"/><circle cx="8.5" cy="8" r="1.4"/><circle cx="3.5" cy="13" r="1.4"/><circle cx="8.5" cy="13" r="1.4"/></svg>';
export const CAME_FROM = icon('<path d="M17 17 7 7M7 15V7h8"/>');
export const CLOSE = icon('<path d="M7 7l10 10M17 7 7 17"/>');
export const PLUS = icon('<path d="M12 5v14M5 12h14"/>');
/** ← in the row. */
export const BACK = icon('<path d="M19 12H5M11 6l-6 6 6 6"/>');
/** → in the row, and "Here" in the menu: going on in the same tab. */
export const FORWARD = icon('<path d="M5 12h14M13 6l6 6-6 6"/>');
export const NEW_TAB = icon('<rect x="4" y="7" width="16" height="12" rx="2"/><path d="M12 10v6M9 13h6"/>');
export const BESIDE = icon('<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M12 5v14"/>');
export const NEW_PANE = icon('<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M15 9v6M12 12h6"/>');
export const FULL_SCREEN = icon('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>');
export const BACK_FROM_FULL = icon('<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>');
/** Send to, in the row: a pane and an arrow going out of it. */
export const SEND_TO = icon('<rect x="3.5" y="5" width="12" height="14" rx="2"/><path d="M12 12h9M18 9l3 3-3 3"/>');
/** The strip's Trail button: a dotted path between two places. */
export const TRAIL_ICON = icon('<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 17c5-1 1-6 5.5-7.5" stroke-dasharray="2 2.5"/>');
/** "Open as a tab", in the trail list's head: a tab. */
export const AS_TAB = icon('<path d="M3.5 18.5V8a2 2 0 0 1 2-2H10l1.5 2.5h7a2 2 0 0 1 2 2v8z"/>');
