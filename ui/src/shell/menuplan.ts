// The right-click menu's rules, with no page: which choices a target offers, whether the menu is words or icons in the
// pane it opens in, and where it sits. Plain TypeScript with erasable syntax and only a type import (erased), so the unit tests run it
// with `node --experimental-strip-types` (design/features/frame, F5; Q40: what a pane opens stays inside its edges).

import type { Size } from './workspace';

export type Choice = 'tab' | 'here' | 'beside' | 'pane';
export interface MenuItem { choice: Choice; words: string }
export interface Point { x: number; y: number }
/** Words in a column, or one row of icons (named by `title` and `aria-label`) in a pane too small for the words (Q41). */
export type Form = 'words' | 'icons';

/**
 * The choices for something the person right-clicked: `sameApp` when it is a place of the tab's own app (only then can a
 * tab go there in place), `step` when it is a ← or → (a click on those already goes there), `reader` when it is a place
 * in a reader (New pane is then called New reader).
 */
export function menuItems(target: { sameApp: boolean; step: boolean; reader: boolean }): MenuItem[] {
  const items: MenuItem[] = [{ choice: 'tab', words: 'New tab' }];
  if (target.sameApp && !target.step) items.push({ choice: 'here', words: 'Here' });
  items.push({ choice: 'beside', words: 'Beside' }, { choice: 'pane', words: target.reader ? 'New reader' : 'New pane' });
  return items;
}

/** Icons when the menu's words, measured, do not fit wholly inside the pane. */
export function menuForm(pane: Size, words: Size): Form {
  return words.width <= pane.width && words.height <= pane.height ? 'words' : 'icons';
}

/** Where the menu's top-left corner goes, in the pane's own coordinates: at the pointer, moved back to stay inside. */
export function menuPlace(pane: Size, menu: Size, pointer: Point): Point {
  const within = (at: number, room: number) => Math.max(0, Math.min(at, room));
  return { x: within(pointer.x, pane.width - menu.width), y: within(pointer.y, pane.height - menu.height) };
}
