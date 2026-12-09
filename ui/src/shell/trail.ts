// The trail (design/features/frame, F18, F19; S7 build calls): the list of closed tabs, newest first, opened beside the strip, and
// the trail as a tab of the shell's own. Both show the same entries, each a row: its label (a click reopens it) and its Send-to
// icon. This file draws and listens; what reopening does is the workspace's, and where Send to's picture sits is sendbeside.ts.
// The list closes on Esc (giving the focus back to the strip's button) and on a click anywhere else; nothing listens to the
// document until `mount`, which the window calls after the drag has mounted, so an Esc that takes a drag back is seen by the drag first.
import type { App } from './content';
import { ENTRY_ATTR, endsLayer, make } from './dom';
import { AS_TAB, SEND_TO } from './icons';
import { closeSend, moveSendIcon, openSendIcon, showSend } from './sendto';
import { sendBeside } from './sendbeside';
import { sendPicture } from './sendplan';
import type { SendPane } from './sendplan';
import { NO_PANE, TRAIL } from './workspace';
import type { AppId, Drop, Moving, TabId, Workspace } from './workspace';

/** One entry as the window labels it. */
export interface TrailEntry { tab: TabId; label: string }

/** What the entries say, so the list and the tab are drawn again only when it changes. */
const entriesKey = (entries: TrailEntry[]): string => entries.map((entry) => `${entry.tab}:${entry.label}`).join('|');

/** The entries of the trail, newest first, drawn into `into`; "Nothing closed yet" when there are none. */
function fillEntries(into: HTMLElement, entries: TrailEntry[]): void {
  if (!entries.length) { into.replaceChildren(make('p', 'trail-empty', {}, 'Nothing closed yet')); return; }
  into.replaceChildren(...entries.map((entry) => {
    const row = make('div', 'trail-entry', { [ENTRY_ATTR]: String(entry.tab) });
    const open = make('button', 'trail-open', { type: 'button', 'data-reopen': String(entry.tab), title: entry.label });
    open.append(make('span', 'trail-name', {}, entry.label));
    const send = make('button', 'ib trail-send', { type: 'button', 'data-trail-send': String(entry.tab), title: 'Send to', 'aria-label': 'Send to' });
    send.innerHTML = SEND_TO;
    row.append(open, send);
    return row;
  }));
}

/** ↑ ↓ move between the entries (and wrap), Home and End go to the first and last; the focus lands on an entry's own button. */
function moveAmongEntries(e: KeyboardEvent, container: HTMLElement): void {
  const opens = [...container.querySelectorAll<HTMLElement>('.trail-open')];
  const at = opens.findIndex((button) => button.parentElement?.contains(document.activeElement));
  const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
  if (step) { e.preventDefault(); opens[(at + step + opens.length) % opens.length]?.focus(); }
  else if (e.key === 'Home') { e.preventDefault(); opens[0]?.focus(); }
  else if (e.key === 'End') { e.preventDefault(); opens[opens.length - 1]?.focus(); }
}

/** The newest entry, else the list's tab icon, else the tab itself: where the focus goes when what it was on is gone. */
const newestIn = (into: HTMLElement): HTMLElement | null =>
  into.querySelector<HTMLElement>('.trail-open') ?? into.closest('.trail')?.querySelector<HTMLElement>('.trail-astab') ?? into.closest<HTMLElement>('.tab-content');

/**
 * The entries drawn again into a list or a tab that is showing them. A rebuilt row is a new element, so what pointed at the
 * old one is pointed at the new one by its entry's id: the focus (on the row, or on its Send-to icon) stays on that entry,
 * and an open Send-to picture still returns the focus to that entry's icon. If the entry is gone, the focus goes to the
 * newest entry and the picture closes with it.
 */
function redrawEntries(into: HTMLElement, entries: TrailEntry[]): void {
  const active = document.activeElement;
  const held = active instanceof HTMLElement && into.contains(active)
    ? { tab: active.closest<HTMLElement>(`[${ENTRY_ATTR}]`)?.getAttribute(ENTRY_ATTR), icon: active.matches('.trail-send') }
    : null;
  const sending = openSendIcon();
  const sent = sending && into.contains(sending) ? sending.dataset.trailSend : undefined;
  fillEntries(into, entries);
  if (sent !== undefined) {
    const icon = into.querySelector<HTMLElement>(`[data-trail-send="${sent}"]`);
    if (icon) moveSendIcon(icon);
    else closeSend();
  }
  if (!held) return;
  const same = held.tab ? into.querySelector<HTMLElement>(`[${ENTRY_ATTR}="${held.tab}"] ${held.icon ? '.trail-send' : '.trail-open'}`) : null;
  if (same) same.focus();
  else newestIn(into)?.focus({ preventScroll: true });
}

interface TrailList {
  mount(): void;
  /** Opens the list beside the strip, or closes it when `button` already opened it. */
  toggle(button: HTMLElement, entries: TrailEntry[]): void;
  close(restoreFocus?: boolean): void;
  /** The element that holds the open list's entries, null when it is closed. */
  body(): HTMLElement | null;
  /** The list fades and lets the pointer through while an entry is dragged (every pane must be reachable). */
  fade(on: boolean): void;
}

function createTrailList(grid: HTMLElement): TrailList {
  let current: { element: HTMLElement; body: HTMLElement; button: HTMLElement } | null = null;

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
      document.addEventListener('keydown', (e) => {
        if (!current || !endsLayer(e)) return;
        // an Esc that took a drag back, or closed the picture, is not also a close; Ctrl+Enter always closes the list (and its
        // picture), and its preventDefault stops Enter pressing the entry that has the focus
        if (e.key === 'Escape' && e.defaultPrevented) return;
        e.preventDefault();
        close(true);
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
      const edge = grid.parentElement?.dataset.strip;
      if (edge === 'top' || edge === 'bottom') element.style.left = `${button.getBoundingClientRect().left - grid.getBoundingClientRect().left}px`;
      button.setAttribute('aria-expanded', 'true');
      current = { element, body, button };
      newestIn(body)?.focus({ preventScroll: true });
    },
    close,
    body: () => current?.body ?? null,
    fade(on) {
      current?.element.classList.toggle('fading', on);
    },
  };
}

/** What the trail needs of the window. */
export interface TrailHost {
  workspace: Workspace;
  grid: HTMLElement;
  /** A tab's label as its app gives it (the chip's). */
  labelOf(tab: { app: AppId; place: string }): string;
  /** Every pane of the grid with its front tab's label, for Send to's picture. */
  panes(): SendPane[];
  /** The tab the person is now looking at takes the focus. */
  focusTab(id: TabId): void;
}

export interface Trail {
  /** The trail as a tab (F19): the shell's own app, never in the strip. */
  app: App;
  mount(): void;
  toggle(button: HTMLElement): void;
  close(): void;
  fade(on: boolean): void;
  /** The entries as they are now, newest first. */
  entries(): TrailEntry[];
  /** Shows the entries again in the list and in every trail tab, where they changed. */
  refresh(): void;
  /** A click on an entry: the list closes (it is used once, Q40) and the tab is back, in front, with the focus. */
  reopen(tab: TabId): void;
  /** The list's tab icon: the trail as a tab of the focused pane, or the one already open brought forward. */
  openAsTab(): void;
  /** An entry's Send-to icon: the picture of the grid beside the list (or the trail's tab), every pane a target; a pick reopens it there. */
  sendEntry(icon: HTMLElement, tab: TabId): void;
}

export function createTrail(host: TrailHost): Trail {
  const { workspace, grid } = host;
  const list = createTrailList(grid);
  /** Every place the entries are drawn now (the open list's body, each trail tab's list), with the key of what it shows. */
  const shown = new Map<HTMLElement, string>();
  const entries = (): TrailEntry[] => workspace.closedList().map((entry) => ({ tab: entry.tab, label: host.labelOf(entry) }));
  const sizeOfGrid = () => ({ width: grid.clientWidth, height: grid.clientHeight });

  const app: App = {
    id: TRAIL, name: 'Trail', icon: '', inStrip: false, home: '', label: () => 'Trail',
    draw(_place, into) {
      into.classList.add('trail-tab');
      const body = make('div', 'trail-entries');
      // a heading for a screen reader; the tab's own label already says Trail
      into.append(make('h2', 'sr-only', {}, 'Trail'), body);
      const now = entries();
      fillEntries(body, now);
      shown.set(body, entriesKey(now));
      into.addEventListener('keydown', (e) => moveAmongEntries(e, body));
    },
  };

  return {
    app,
    mount: list.mount,
    toggle(button) {
      list.toggle(button, entries());
      const body = list.body();
      if (body) shown.set(body, entriesKey(entries()));
    },
    close: () => list.close(),
    fade: list.fade,
    entries,
    refresh() {
      const now = entries();
      const key = entriesKey(now);
      for (const [into, was] of shown) {
        if (!into.isConnected) { shown.delete(into); continue; }
        if (was === key) continue;
        shown.set(into, key);
        redrawEntries(into, now);
      }
    },
    reopen(tab) {
      list.close();
      const id = workspace.reopenTab(tab);
      if (id !== null) host.focusTab(id);
    },
    openAsTab() {
      list.close();
      host.focusTab(workspace.openTrail());
    },
    sendEntry(icon, tab) {
      if (openSendIcon() === icon) { closeSend(true); return; }
      const row = icon.closest<HTMLElement>(`[${ENTRY_ATTR}]`);
      const where = icon.closest<HTMLElement>('.trail, .pane');
      if (!row || !where) return;
      const size = sizeOfGrid();
      const moving: Moving = { kind: 'closed', tab };
      // an edge too small to split joins that pane's tabs, and is then named "With ...": the same code as a drop decides
      const joins = (drop: Drop) => workspace.preview(moving, drop, size)?.landing.kind === 'row';
      showSend({
        icon, picture: sendPicture(size, host.panes(), NO_PANE, joins),
        place: (picture, window) => sendBeside(where.getBoundingClientRect(), row.getBoundingClientRect(), picture, window),
        onPick: (drop) => {
          if (!workspace.drop(moving, drop, sizeOfGrid())) {
            // nothing changed (the place is gone): the entry is still listed, and the focus is back on its icon, which a redraw may have made again
            where.querySelector<HTMLElement>(`[data-trail-send="${tab}"]`)?.focus({ preventScroll: true });
            return;
          }
          list.close();
          host.focusTab(tab);
        },
      });
    },
  };
}
