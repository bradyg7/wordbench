// The right-click menu a pane opens (F5): drawn inside the pane's own box, as words or one row of icons (menuplan.ts
// decides which and where), one open at a time. The first choice takes focus, ↑ ↓ move, Enter picks, Esc closes and
// gives the focus back to what was right-clicked, Tab closes it and lets the focus move on, and a pick or a click
// anywhere else closes it (after a pick the caller moves the focus to the tab it opened).
import { endsLayer, make } from './dom';
import { BESIDE, FORWARD, NEW_PANE, NEW_TAB } from './icons';
import { menuForm, menuPlace } from './menuplan';
import type { Choice, MenuItem } from './menuplan';

const ICONS: Record<Choice, string> = { tab: NEW_TAB, here: FORWARD, beside: BESIDE, pane: NEW_PANE };

export interface MenuRequest {
  /** The pane the menu opens in; it is drawn inside this element and never past its edges. */
  pane: HTMLElement;
  /** Where the pointer was, in the page's coordinates. */
  at: { x: number; y: number };
  items: MenuItem[];
  /** What the focus goes back to on Esc and Tab: the thing right-clicked when it can take focus, else the tab's own content. */
  restore: HTMLElement;
  onPick(choice: Choice): void;
}

let open: { element: HTMLElement; restore: HTMLElement } | null = null;

export function closeMenu(restoreFocus = false): void {
  if (!open) return;
  const { element, restore } = open;
  open = null;
  element.remove();
  if (restoreFocus && restore.isConnected) restore.focus({ preventScroll: true });
}

function draw(request: MenuRequest, form: 'words' | 'icons'): HTMLElement {
  const menu = make('div', `menu in-pane ${form}`, { role: 'menu' });
  for (const item of request.items) {
    const button = make('button', 'menu-item', { role: 'menuitem', type: 'button', 'data-choice': item.choice });
    if (form === 'words') button.innerHTML = `${ICONS[item.choice]}<span>${item.words}</span>`;
    else {
      button.innerHTML = ICONS[item.choice];
      button.title = item.words;
      button.setAttribute('aria-label', item.words);
    }
    button.addEventListener('click', () => { closeMenu(); request.onPick(item.choice); });
    menu.append(button);
  }
  // the browser's own menu would sit over ours
  menu.addEventListener('contextmenu', (e) => e.preventDefault());
  menu.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') { closeMenu(true); return; }
    const buttons = [...menu.querySelectorAll<HTMLElement>('.menu-item')];
    const at = buttons.indexOf(document.activeElement as HTMLElement);
    const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (step) { e.preventDefault(); buttons[(at + step + buttons.length) % buttons.length]?.focus(); }
    else if (e.key === 'Home') { e.preventDefault(); buttons[0]?.focus(); }
    else if (e.key === 'End') { e.preventDefault(); buttons[buttons.length - 1]?.focus(); }
  });
  return menu;
}

export function showMenu(request: MenuRequest): void {
  closeMenu();
  const box = request.pane.getBoundingClientRect();
  // the words are measured where they will sit, hidden, since only the browser knows how wide they are
  let element = draw(request, 'words');
  element.style.visibility = 'hidden';
  element.style.left = '0';
  element.style.top = '0';
  request.pane.append(element);
  if (menuForm({ width: box.width, height: box.height }, { width: element.offsetWidth, height: element.offsetHeight }) === 'icons') {
    element.remove();
    element = draw(request, 'icons');
    element.style.visibility = 'hidden';
    element.style.left = '0';
    element.style.top = '0';
    request.pane.append(element);
  }
  const place = menuPlace(
    { width: box.width, height: box.height },
    { width: element.offsetWidth, height: element.offsetHeight },
    { x: request.at.x - box.left, y: request.at.y - box.top },
  );
  element.style.left = `${place.x}px`;
  element.style.top = `${place.y}px`;
  element.style.visibility = '';
  open = { element, restore: request.restore };
  element.querySelector<HTMLElement>('.menu-item')?.focus();
}

/** Starts listening to the document, once, from the window (a listener registered at import would run before the window is ready). */
export function mountMenu(): void {
  document.addEventListener('pointerdown', (e) => {
    if (open && !(e.target instanceof Node && open.element.contains(e.target))) closeMenu();
  }, true);
  // preventDefault says an Esc was taken, so it does not also end full screen; for Ctrl+Enter it stops Enter pressing the focused item
  document.addEventListener('keydown', (e) => { if (endsLayer(e) && open) { e.preventDefault(); closeMenu(true); } });
}
