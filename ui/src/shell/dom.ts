// One way to make an element, for the window, the strip and the test app.
import { keyLine } from './keys';
export function make<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', attrs: Record<string, string> = {}, text = ''): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
  if (text) element.textContent = text;
  return element;
}

/** The inside of a 24 by 24 SVG icon, drawn in the text colour. */
export const icon = (inner: string): string => `<svg viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`;

/** What a trail entry's row is marked with (its tab's id), and what an app's list item that opens a thing is marked with (the app and the place), which drag.ts reads to start a drag. */
export const ENTRY_ATTR = 'data-entry';
export const DRAG_APP_ATTR = 'data-drag-app';
export const DRAG_PLACE_ATTR = 'data-drag-place';

/** The keys that end an open layer (menu, list, Send-to picture, "Close all?" box): Esc, and Ctrl+Enter (⌘+Enter) and the frame's keys (F25), which then act. */
export const endsLayer = (e: KeyboardEvent): boolean => e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) || keyLine(e) !== null;
