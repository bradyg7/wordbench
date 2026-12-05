// The right-click menu a pane opens (F5): drawn inside the pane's own box, as words or one row of icons (menuplan.ts
// decides which and where), one open at a time. The first choice takes focus, ↑ ↓ move, Enter picks, Esc closes and
// gives the focus back, and a pick or a click anywhere else closes it.
import { icon, make } from './dom';
import { menuForm, menuPlace } from './menuplan';
import type { Choice, MenuItem } from './menuplan';

const ICONS: Record<Choice, string> = {
  tab: icon('<rect x="4" y="7" width="16" height="12" rx="2"/><path d="M12 10v6M9 13h6"/>'),
  here: icon('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  beside: icon('<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M12 5v14"/>'),
  pane: icon('<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M15 9v6M12 12h6"/>'),
};

export interface MenuRequest {
  /** The pane the menu opens in; it is drawn inside this element and never past its edges. */
  pane: HTMLElement;
  /** Where the pointer was, in the page's coordinates. */
  at: { x: number; y: number };
  items: MenuItem[];
  onPick(choice: Choice): void;
}

let open: { element: HTMLElement; restore: Element | null } | null = null;

export function closeMenu(restoreFocus = false): void {
  if (!open) return;
  const { element, restore } = open;
  open = null;
  element.remove();
  if (restoreFocus && restore instanceof HTMLElement && restore.isConnected) restore.focus();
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
  menu.addEventListener('keydown', (e) => {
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
  const restore = document.activeElement;
  closeMenu();
  const box = request.pane.getBoundingClientRect();
  // the words are measured where they will sit, hidden, since only the browser knows how wide they are
  let element = draw(request, 'words');
  element.style.visibility = 'hidden';
  request.pane.append(element);
  if (menuForm({ width: box.width, height: box.height }, { width: element.offsetWidth, height: element.offsetHeight }) === 'icons') {
    element.remove();
    element = draw(request, 'icons');
    element.style.visibility = 'hidden';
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
  open = { element, restore };
  element.querySelector<HTMLElement>('.menu-item')?.focus();
}

document.addEventListener('pointerdown', (e) => {
  if (open && !(e.target instanceof Node && open.element.contains(e.target))) closeMenu();
}, true);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) closeMenu(true); });
