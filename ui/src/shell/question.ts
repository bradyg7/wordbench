// The "Close all?" box a pane's ✕ opens on a pane of several tabs (F17): drawn inside the pane right under its row, as wide as
// the pane and never past its edges (listplan.ts decides where, as for the tab list), scrolling inside when the pane is too
// small to show it whole. "Close all" takes the focus; Enter picks it, Esc or Cancel closes the box and gives the focus back
// to the pane's ✕, and a click anywhere else, or any change to the arrangement (the window decides that, through `follow`),
// cancels it. One at a time. Nothing listens to the document until `mount`, which the window calls.
import type { Answer } from './closeplan';
import { endsLayer, make } from './dom';
import { listPlace } from './listplan';
import type { PaneId } from './workspace';

export interface AskRequest {
  paneId: PaneId;
  /** The pane the box opens in; it is drawn inside this element and never past its edges. */
  pane: HTMLElement;
  /** The pane's row, whose bottom edge the box sits against. */
  row: HTMLElement;
  /** The pane's ✕: it gets the focus back on Esc and Cancel. */
  close: HTMLElement;
  /** What the arrangement was when it opened (the window's own key): any other arrangement cancels it. */
  arrangement: string;
  /** The answer, and whether "Don't ask again" was ticked; the box is already closed. */
  onAnswer(answer: Answer, dontAsk: boolean): void;
}

export interface Question {
  /** Starts listening to the document. */
  mount(): void;
  show(request: AskRequest): void;
  close(restoreFocus?: boolean): void;
  /** Cancels the box unless the arrangement is the one it opened with; `livePanes` are the panes that still exist. */
  follow(livePanes: PaneId[], arrangement: string): void;
  open(): { paneId: PaneId; element: HTMLElement } | null;
}

export function createQuestion(): Question {
  let current: { element: HTMLElement; request: AskRequest } | null = null;

  const close = (restoreFocus = false) => {
    if (!current) return;
    const { element, request } = current;
    current = null;
    element.remove();
    if (restoreFocus && request.close.isConnected) request.close.focus({ preventScroll: true });
  };

  /** Puts the box where listplan.ts says: measured at its own height first, then cut to the pane's body. */
  const place = (element: HTMLElement, request: AskRequest) => {
    element.style.height = 'auto';
    const content = element.scrollHeight;
    const box = listPlace({ width: request.pane.clientWidth, height: request.pane.clientHeight }, request.row.offsetHeight, content);
    element.style.left = `${box.x}px`;
    element.style.top = `${box.y}px`;
    element.style.width = `${box.width}px`;
    element.style.height = `${box.height}px`;
  };

  return {
    mount() {
      document.addEventListener('pointerdown', (e) => {
        if (current && !(e.target instanceof Node && current.element.contains(e.target))) close();
      }, true);
      document.addEventListener('keydown', (e) => {
        if (endsLayer(e) && current) { e.preventDefault(); close(true); }
      });
    },
    show(request) {
      close();
      const element = make('div', 'ask', { role: 'group', 'aria-label': 'Close all?' });
      const tick = make('input', '', { type: 'checkbox', id: `ask-${request.paneId}` });
      const label = make('label', 'ask-tick', { for: tick.id });
      label.append(tick, make('span', '', {}, "Don't ask again"));
      const yes = make('button', 'ask-yes', { type: 'button' }, 'Close all');
      const no = make('button', 'ask-no', { type: 'button' }, 'Cancel');
      yes.addEventListener('click', () => { close(); request.onAnswer('close', tick.checked); });
      no.addEventListener('click', () => { close(true); request.onAnswer('cancel', tick.checked); });
      const buttons = make('div', 'ask-buttons');
      buttons.append(yes, no);
      element.append(make('p', 'ask-title', {}, 'Close all?'), label, buttons);
      request.pane.append(element);
      place(element, request);
      current = { element, request };
      yes.focus({ preventScroll: true });
    },
    close,
    follow(livePanes, arrangement) {
      if (!current) return;
      if (!current.request.pane.isConnected || !livePanes.includes(current.request.paneId) || current.request.arrangement !== arrangement) close();
    },
    open: () => current && { paneId: current.request.paneId, element: current.element },
  };
}
