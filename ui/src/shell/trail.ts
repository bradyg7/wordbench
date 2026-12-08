// The trail (design/features/frame, F18, F19; S7 build calls): the list of closed tabs, newest first, opened beside the strip, and
// the entries it shares with the trail as a tab. Each entry is a row: its label (a click reopens it) and its Send-to icon. This
// file draws and listens; what reopening does is the workspace's, and where Send to's picture sits is sendbeside.ts. The list
// closes on Esc (giving the focus back to the strip's button) and on a click anywhere else; nothing listens to the document
// until `mount`, which the window calls after the drag has mounted, so an Esc that takes a drag back is seen by the drag first.
import { make } from './dom';
import { AS_TAB, SEND_TO } from './icons';
import { closeSend } from './sendto';
import type { TabId } from './workspace';

/** One entry as the window labels it. */
export interface TrailEntry { tab: TabId; label: string }

/** What the entries say, so the list and the tab are drawn again only when it changes. */
export const entriesKey = (entries: TrailEntry[]): string => entries.map((entry) => `${entry.tab}:${entry.label}`).join('|');

/** The entries of the trail, newest first, drawn into `into`; "Nothing closed yet" when there are none. */
export function fillEntries(into: HTMLElement, entries: TrailEntry[]): void {
  if (!entries.length) { into.replaceChildren(make('p', 'trail-empty', {}, 'Nothing closed yet')); return; }
  into.replaceChildren(...entries.map((entry) => {
    const row = make('div', 'trail-entry', { 'data-entry': String(entry.tab) });
    const open = make('button', 'trail-open', { type: 'button', 'data-reopen': String(entry.tab), title: entry.label });
    open.append(make('span', 'trail-name', {}, entry.label));
    const send = make('button', 'ib trail-send', { type: 'button', 'data-trail-send': String(entry.tab), title: 'Send to', 'aria-label': 'Send to' });
    send.innerHTML = SEND_TO;
    row.append(open, send);
    return row;
  }));
}

/** ↑ ↓ move between the entries (and wrap), Home and End go to the first and last; the focus lands on an entry's own button. */
export function moveAmongEntries(e: KeyboardEvent, container: HTMLElement): void {
  const opens = [...container.querySelectorAll<HTMLElement>('.trail-open')];
  const at = opens.findIndex((button) => button.parentElement?.contains(document.activeElement));
  const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
  if (step) { e.preventDefault(); opens[(at + step + opens.length) % opens.length]?.focus(); }
  else if (e.key === 'Home') { e.preventDefault(); opens[0]?.focus(); }
  else if (e.key === 'End') { e.preventDefault(); opens[opens.length - 1]?.focus(); }
}

export interface TrailList {
  mount(): void;
  /** Opens the list beside the strip, or closes it when `button` already opened it. */
  toggle(button: HTMLElement, entries: TrailEntry[]): void;
  close(restoreFocus?: boolean): void;
  isOpen(): boolean;
  /** The same list with these entries, when they changed. */
  refresh(entries: TrailEntry[]): void;
  /** The list fades and lets the pointer through while an entry is dragged (every pane must be reachable). */
  fade(on: boolean): void;
}

export function createTrailList(grid: HTMLElement): TrailList {
  let current: { element: HTMLElement; body: HTMLElement; button: HTMLElement; key: string } | null = null;

  const focusNewest = () => {
    const first = current?.element.querySelector<HTMLElement>('.trail-open') ?? current?.element.querySelector<HTMLElement>('.trail-astab');
    first?.focus({ preventScroll: true });
  };

  const close = (restoreFocus = false) => {
    if (!current) return;
    const { element, button } = current;
    current = null;
    // the picture that belongs to an entry of this list goes with it
    closeSend();
    element.remove();
    button.setAttribute('aria-expanded', 'false');
    if (restoreFocus && button.isConnected) button.focus({ preventScroll: true });
  };

  return {
    mount() {
      document.addEventListener('pointerdown', (e) => {
        if (!current) return;
        const target = e.target instanceof Node ? e.target : null;
        // the button decides for itself (its click toggles); the picture of an entry is part of the list while it is open
        if (!target || current.element.contains(target) || current.button.contains(target) || (target instanceof Element && target.closest('.send'))) return;
        close();
      }, true);
      // an Esc that took a drag back, or closed the picture, is not also a close
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && current && !e.defaultPrevented) { e.preventDefault(); close(true); }
      });
    },
    toggle(button, entries) {
      if (current?.button === button) { close(true); return; }
      close();
      const element = make('div', 'trail', { role: 'dialog', 'aria-label': 'Trail' });
      const head = make('div', 'trail-head');
      const asTab = make('button', 'ib trail-astab', { type: 'button', 'data-trail-astab': '1', title: 'Open as a tab', 'aria-label': 'Open as a tab' });
      asTab.innerHTML = AS_TAB;
      head.append(make('span', 'trail-title', {}, 'Trail'), asTab);
      const body = make('div', 'trail-entries');
      fillEntries(body, entries);
      element.append(head, body);
      element.addEventListener('keydown', (e) => moveAmongEntries(e, body));
      grid.append(element);
      button.setAttribute('aria-expanded', 'true');
      current = { element, body, button, key: entriesKey(entries) };
      focusNewest();
    },
    close,
    isOpen: () => current !== null,
    refresh(entries) {
      if (!current) return;
      const key = entriesKey(entries);
      if (key === current.key) return;
      current.key = key;
      const hadFocus = current.element.contains(document.activeElement);
      fillEntries(current.body, entries);
      if (hadFocus) focusNewest();
    },
    fade(on) {
      current?.element.classList.toggle('fading', on);
    },
  };
}
