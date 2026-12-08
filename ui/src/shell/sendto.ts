// Send to's picture, open under a pane's Send-to icon (F14, Q13, Q18): the person's own grid, every other pane's edges and
// middle a button named by `title` and `aria-label`, one open at a time. The first place takes the focus; a pick, Esc or a
// click anywhere else closes it, and Esc gives the focus back to the icon. sendplan.ts decides what is in it and where it
// sits; the arrows are S9's (F25), Tab and Enter work because each place is a button.
import { endsLayer, make } from './dom';
import { sendPlace } from './sendplan';
import type { SendPicture } from './sendplan';
import type { Drop, Rect } from './workspace';

export interface SendRequest {
  /** The icon the picture opens under, and gets the focus back on Esc. */
  icon: HTMLElement;
  picture: SendPicture;
  onPick(drop: Drop): void;
}

let open: { element: HTMLElement; icon: HTMLElement } | null = null;

/** The icon the open picture belongs to, or null when none is open. */
export const openSendIcon = (): HTMLElement | null => open?.icon ?? null;

export function closeSend(restoreFocus = false): void {
  if (!open) return;
  const { element, icon } = open;
  open = null;
  element.remove();
  if (restoreFocus && icon.isConnected) icon.focus({ preventScroll: true });
}

const px = (r: Rect) => `left:${r.x}px;top:${r.y}px;width:${r.width}px;height:${r.height}px`;

export function showSend(request: SendRequest): void {
  closeSend();
  const { picture } = request;
  const element = make('div', 'send', { role: 'dialog', 'aria-label': 'Send to' });
  const box = make('div', 'send-box');
  box.style.width = `${picture.size.width}px`;
  box.style.height = `${picture.size.height}px`;
  for (const pane of picture.panes) {
    const drawn = make('div', pane.own ? 'send-pane me' : 'send-pane');
    drawn.style.cssText = px(pane.rect);
    box.append(drawn);
    for (const zone of pane.zones) {
      const button = make('button', 'send-zone', { type: 'button', title: zone.name, 'aria-label': zone.name });
      button.style.cssText = px(zone.rect);
      button.addEventListener('click', () => { closeSend(); request.onPick(zone.drop); });
      box.append(button);
    }
  }
  element.append(box);
  element.style.visibility = 'hidden';
  document.body.append(element);
  const at = sendPlace(request.icon.getBoundingClientRect(), { width: element.offsetWidth, height: element.offsetHeight }, { width: innerWidth, height: innerHeight });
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
