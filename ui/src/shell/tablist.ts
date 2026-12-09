// The tab list a pane's count opens (F12): drawn inside the pane's own box right under its row, as wide as the pane and no
// taller than its body (listplan.ts decides where), one open at a time. The front tab's item takes the focus, ↑ ↓ move
// (and wrap), Home and End go to the ends, Enter picks, Esc closes and gives the focus back to the count, Tab closes it
// and lets the focus move on, and a click anywhere else closes it. A pick, and whatever changes the arrangement, close
// it too (the window decides that, through `follow`); a drag of an item (drag.ts) reorders it in place.
//
// Its state is behind `createTabList`; nothing listens to the document until `mount`, which the window calls after the
// drag has mounted, so an Esc that takes a drag back has been seen (and marked) by the drag before the list sees it.
import { endsLayer, make } from './dom';
import { listPlace } from './listplan';
import type { PaneId, TabId } from './workspace';

export interface ListItem { id: TabId; label: string; front: boolean }
export interface ListRequest {
  paneId: PaneId;
  /** The pane the list opens in; it is drawn inside this element and never past its edges. */
  pane: HTMLElement;
  /** The pane's row, whose bottom edge the list sits against. */
  row: HTMLElement;
  /** The count that opened it: it gets the focus back on Esc, and a click on it while open only closes. */
  count: HTMLElement;
  items: ListItem[];
  /** What the arrangement was when it opened (the window's own key): any other arrangement closes it. */
  arrangement: string;
}
/** What is open: the pane, the list's own element and the count that opened it. */
export interface OpenList { paneId: PaneId; element: HTMLElement; count: HTMLElement }

export interface TabList {
  /** Starts listening to the document: after the drag's own listeners, so its Esc is seen first. */
  mount(): void;
  show(request: ListRequest): void;
  close(restoreFocus?: boolean): void;
  /** The same list in a new order (after a reorder in it), the front item holding the focus. */
  refresh(items: ListItem[], arrangement: string): void;
  /** Runs a change that the list itself makes (its own reorder), which must not close it. */
  keepOpen<T>(change: () => T): T;
  /** Closes the list unless the arrangement is the one it opened with; `livePanes` are the panes that still exist. */
  follow(livePanes: PaneId[], arrangement: string): void;
  open(): OpenList | null;
  /** Whether the click that just arrived on the count ends a press that closed the list (it must not open it again). */
  takeCountSwallow(): boolean;
}

export function createTabList(): TabList {
  let current: { element: HTMLElement; request: ListRequest; arrangement: string } | null = null;
  let swallowCount = false;
  let keeping = false;

  const close = (restoreFocus = false) => {
    if (!current) return;
    const { element, request } = current;
    current = null;
    element.remove();
    request.count.setAttribute('aria-expanded', 'false');
    if (restoreFocus && request.count.isConnected) request.count.focus({ preventScroll: true });
  };

  const fill = (element: HTMLElement, items: ListItem[]) => {
    element.replaceChildren(...items.map((item) => {
      const button = make('button', item.front ? 'tab-item front' : 'tab-item', {
        type: 'button', role: 'option', 'data-item': String(item.id), 'aria-selected': String(item.front),
        title: item.label, tabindex: item.front ? '0' : '-1',
      });
      button.append(make('span', 'tab-item-name', {}, item.label));
      return button;
    }));
  };

  /** Puts the list where listplan.ts says: measured at its own height first, then cut to the pane's body. */
  const place = (element: HTMLElement, request: ListRequest) => {
    element.style.height = 'auto';
    const content = element.scrollHeight;
    const size = { width: request.pane.clientWidth, height: request.pane.clientHeight };
    const box = listPlace(size, request.row.offsetHeight, content);
    element.style.left = `${box.x}px`;
    element.style.top = `${box.y}px`;
    element.style.width = `${box.width}px`;
    element.style.height = `${box.height}px`;
  };

  const focusFront = () =>
    current?.element.querySelector<HTMLElement>('.tab-item.front')?.focus({ preventScroll: true });

  const keys = (element: HTMLElement) => (e: KeyboardEvent) => {
    if (e.key === 'Tab') { close(true); return; }
    const buttons = [...element.querySelectorAll<HTMLElement>('.tab-item')];
    const at = buttons.indexOf(document.activeElement as HTMLElement);
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (step) { e.preventDefault(); buttons[(at + step + buttons.length) % buttons.length]?.focus(); }
    else if (e.key === 'Home') { e.preventDefault(); buttons[0]?.focus(); }
    else if (e.key === 'End') { e.preventDefault(); buttons[buttons.length - 1]?.focus(); }
  };

  return {
    mount() {
      document.addEventListener('pointerdown', (e) => {
        swallowCount = false;
        if (!current || (e.target instanceof Node && current.element.contains(e.target))) return;
        swallowCount = e.target instanceof Node && current.request.count.contains(e.target);
        close();
      }, true);
      // an Esc that took a drag back (it calls preventDefault) is not also a close
      document.addEventListener('keydown', (e) => {
        if (!current || !endsLayer(e) || (e.key === 'Escape' && e.defaultPrevented)) return;
        // an Esc taken here is not also an end to full screen; and Ctrl+Enter would go on to press the count, which has the focus again, and open the list anew
        e.preventDefault();
        close(true);
      });
    },
    show(request) {
      close();
      const element = make('div', 'tab-list', { role: 'listbox', 'aria-label': 'Every tab in this pane' });
      fill(element, request.items);
      element.addEventListener('keydown', keys(element));
      request.pane.append(element);
      place(element, request);
      request.count.setAttribute('aria-expanded', 'true');
      current = { element, request, arrangement: request.arrangement };
      focusFront();
      // the front item is in view when the list is taller than the pane's body
      element.querySelector('.tab-item.front')?.scrollIntoView({ block: 'nearest' });
    },
    close,
    refresh(items, arrangement) {
      if (!current) return;
      current.arrangement = arrangement;
      fill(current.element, items);
      place(current.element, current.request);
      focusFront();
    },
    keepOpen(change) {
      keeping = true;
      try { return change(); } finally { keeping = false; }
    },
    follow(livePanes, arrangement) {
      if (!current) return;
      if (!current.request.pane.isConnected || !livePanes.includes(current.request.paneId)) { close(); return; }
      if (!keeping && current.arrangement !== arrangement) close();
    },
    open: () => current && { paneId: current.request.paneId, element: current.element, count: current.request.count },
    takeCountSwallow() {
      const was = swallowCount;
      swallowCount = false;
      return was;
    },
  };
}
