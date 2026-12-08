// Send to's picture, open under a pane's Send-to icon (F14, Q13, Q18): the person's own grid, every other pane's edges and
// middle a button named by `title` and `aria-label`, one open at a time. The first place takes the focus; a pick, Esc or a
// click anywhere else closes it, and Esc gives the focus back to the icon. The arrows go to the nearest place that way, Home
// and End to the first and last, and Enter or Space picks, since each place is a button (F25). sendplan.ts decides what is
// in it, where it sits and where an arrow goes.
import { endsLayer, make } from './dom';
import { nearestPlace, sendPlace } from './sendplan';
import type { Direction, SendPicture } from './sendplan';
import type { Drop, Rect, Size } from './workspace';

export interface SendRequest {
  /** The icon the picture opens under, and gets the focus back on Esc. */
  icon: HTMLElement;
  picture: SendPicture;
  /** Where the picture opens, when it is not under the icon (a trail entry's opens beside its list): its size and the window's. */
  place?(picture: Size, window: Size): { x: number; y: number };
  onPick(drop: Drop): void;
}

let open: { element: HTMLElement; icon: HTMLElement } | null = null;

/** The icon the open picture belongs to, or null when none is open. */
export const openSendIcon = (): HTMLElement | null => open?.icon ?? null;

/** An open picture now belongs to this icon (the entry's row was drawn again): Esc gives the focus back to it. */
export function moveSendIcon(icon: HTMLElement): void {
  if (open) open.icon = icon;
}

export function closeSend(restoreFocus = false): void {
  if (!open) return;
  const { element, icon } = open;
  open = null;
  element.remove();
  if (restoreFocus && icon.isConnected) icon.focus({ preventScroll: true });
}

const ARROWS: Record<string, Direction> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };

/** The arrows, Home and End among the picture's places; `rects` are where the buttons sit, in the same order. */
function moveAmongPlaces(e: KeyboardEvent, buttons: HTMLElement[], rects: Rect[]): void {
  const direction = ARROWS[e.key];
  const to = direction
    ? nearestPlace(rects, buttons.indexOf(document.activeElement as HTMLElement), direction)
    : e.key === 'Home' ? 0 : e.key === 'End' ? buttons.length - 1 : null;
  if (to === null) return;
  buttons[to].focus({ preventScroll: true });
}

const px = (r: Rect) => `left:${r.x}px;top:${r.y}px;width:${r.width}px;height:${r.height}px`;

export function showSend(request: SendRequest): void {
  closeSend();
  const { picture } = request;
  const element = make('div', 'send', { role: 'dialog', 'aria-label': 'Send to' });
  const box = make('div', 'send-box');
  box.style.width = `${picture.size.width}px`;
  box.style.height = `${picture.size.height}px`;
  const buttons: HTMLElement[] = [];
  const rects: Rect[] = [];
  for (const pane of picture.panes) {
    const drawn = make('div', pane.own ? 'send-pane me' : 'send-pane');
    drawn.style.cssText = px(pane.rect);
    box.append(drawn);
    for (const zone of pane.zones) {
      const button = make('button', 'send-zone', { type: 'button', title: zone.name, 'aria-label': zone.name });
      button.style.cssText = px(zone.rect);
      button.addEventListener('click', () => { closeSend(); request.onPick(zone.drop); });
      box.append(button);
      buttons.push(button);
      rects.push(zone.rect);
    }
  }
  element.append(box);
  element.addEventListener('keydown', (e) => moveAmongPlaces(e, buttons, rects));
  element.style.visibility = 'hidden';
  document.body.append(element);
  const own = { width: element.offsetWidth, height: element.offsetHeight };
  const win = { width: innerWidth, height: innerHeight };
  const at = request.place ? request.place(own, win) : sendPlace(request.icon.getBoundingClientRect(), own, win);
  element.style.left = `${at.x}px`;
  element.style.top = `${at.y}px`;
  element.style.visibility = '';
  open = { element, icon: request.icon };
  element.querySelector<HTMLElement>('.send-zone')?.focus({ preventScroll: true });
}

/** Starts listening to the document, once, from the window (a listener registered at import would run before the window is ready). */
export function mountSend(): void {
  // a click anywhere else closes it; the icon's own click decides whether it opens again
  document.addEventListener('pointerdown', (e) => {
    if (open && !(e.target instanceof Node && (open.element.contains(e.target) || open.icon.contains(e.target)))) closeSend();
  }, true);
  document.addEventListener('keydown', (e) => { if (endsLayer(e) && open) { e.preventDefault(); closeSend(true); } });
}
