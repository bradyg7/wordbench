// The tab list a pane's count opens (F12): drawn inside the pane's own box right under its row, as wide as the pane and no
// taller than its body (listplan.ts decides where), one open at a time. The front tab's item takes the focus, ↑ ↓ move,
// Enter picks, Esc closes and gives the focus back to the count, Tab closes it and lets the focus move on, and a click
// anywhere else closes it. A pick, and whatever changes the arrangement, close it too (the window decides that); a drag of
// an item (drag.ts) reorders it in place.
import { make } from './dom';
import { listPlace } from './listplan';
import type { TabId } from './workspace';

export interface ListItem { id: TabId; label: string; front: boolean }
export interface ListRequest {
  /** The pane the list opens in; it is drawn inside this element and never past its edges. */
  pane: HTMLElement;
  /** The pane's row, whose bottom edge the list sits against. */
  row: HTMLElement;
  /** The count that opened it: it gets the focus back on Esc, and a click on it while open only closes. */
  count: HTMLElement;
  items: ListItem[];
}

let open: { element: HTMLElement; request: ListRequest } | null = null;
/** A press on the count closed the list, so the click that follows it must not open it again. */
let swallowCount = false;

export const listElement = (): HTMLElement | null => open?.element ?? null;
export const listCount = (): HTMLElement | null => open?.request.count ?? null;
/** The pane the open list belongs to. */
export const listPane = (): HTMLElement | null => open?.request.pane ?? null;

export function closeList(restoreFocus = false): void {
  if (!open) return;
  const { element, request } = open;
  open = null;
  element.remove();
  request.count.setAttribute('aria-expanded', 'false');
  if (restoreFocus && request.count.isConnected) request.count.focus({ preventScroll: true });
}

/** Whether the click that just arrived on the count is the end of a press that closed the list: it is then not a click to open. */
export function takeCountSwallow(): boolean {
  const was = swallowCount;
  swallowCount = false;
  return was;
}

function fill(element: HTMLElement, items: ListItem[]): void {
  element.replaceChildren(...items.map((item) => {
    const button = make('button', item.front ? 'tab-item front' : 'tab-item', {
      type: 'button', role: 'option', 'data-item': String(item.id), 'aria-selected': String(item.front), title: item.label,
      tabindex: item.front ? '0' : '-1',
    });
    button.append(make('span', 'tab-item-name', {}, item.label));
    return button;
  }));
}

/** Puts the list where listplan.ts says: measured at its own height first, then cut to the pane's body. */
function place(element: HTMLElement, request: ListRequest): void {
  element.style.height = 'auto';
  const content = element.scrollHeight;
  const box = listPlace({ width: request.pane.clientWidth, height: request.pane.clientHeight }, request.row.offsetHeight, content);
  element.style.left = `${box.x}px`;
  element.style.top = `${box.y}px`;
  element.style.width = `${box.width}px`;
  element.style.height = `${box.height}px`;
}

const focusFront = () => open?.element.querySelector<HTMLElement>('.tab-item.front')?.focus({ preventScroll: true });

export function showList(request: ListRequest): void {
  closeList();
  const element = make('div', 'tab-list', { role: 'listbox', 'aria-label': 'Every tab in this pane' });
  fill(element, request.items);
  element.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') { closeList(true); return; }
    const buttons = [...element.querySelectorAll<HTMLElement>('.tab-item')];
    const at = buttons.indexOf(document.activeElement as HTMLElement);
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (step) { e.preventDefault(); buttons[(at + step + buttons.length) % buttons.length]?.focus({ preventScroll: false }); }
    else if (e.key === 'Home') { e.preventDefault(); buttons[0]?.focus(); }
    else if (e.key === 'End') { e.preventDefault(); buttons[buttons.length - 1]?.focus(); }
  });
  request.pane.append(element);
  place(element, request);
  request.count.setAttribute('aria-expanded', 'true');
  open = { element, request };
  focusFront();
  // the front item is in view when the list is taller than the pane's body
  element.querySelector('.tab-item.front')?.scrollIntoView({ block: 'nearest' });
}

/** The same list in a new order (after a reorder in it): the item that is in front takes the focus again. */
export function refreshList(items: ListItem[]): void {
  if (!open) return;
  fill(open.element, items);
  place(open.element, open.request);
  focusFront();
}

document.addEventListener('pointerdown', (e) => {
  swallowCount = false;
  if (!open || (e.target instanceof Node && open.element.contains(e.target))) return;
  swallowCount = e.target instanceof Node && open.request.count.contains(e.target);
  closeList();
}, true);
// an Esc that took a drag back (it calls preventDefault) is not also a close
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open && !e.defaultPrevented) closeList(true); });
