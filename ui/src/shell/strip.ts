// The strip: the apps on the window's edge, and the small menu a right-click on one opens; `mountStrip` returns what closes it.
import type { App } from './content';
import { endsLayer, icon, make } from './dom';
import { PLUS, TRAIL_ICON } from './icons';
import type { Workspace } from './workspace';

export function mountStrip(strip: HTMLElement, menuParent: HTMLElement, apps: App[], workspace: Workspace, onTrail: (button: HTMLElement) => void): () => void {
  let menu: HTMLElement | null = null;
  const closeMenu = () => { menu?.remove(); menu = null; };

  const showMenu = (app: App, x: number, y: number) => {
    closeMenu();
    const shown = make('div', 'menu', { role: 'menu' });
    const newOne = make('button', 'menu-item', { role: 'menuitem', type: 'button' });
    newOne.innerHTML = `${PLUS}<span>New one</span>`;
    newOne.addEventListener('click', () => { closeMenu(); workspace.openNewFromStrip({ app: app.id, place: app.home }); });
    shown.append(newOne);
    menuParent.append(shown);
    // measured after it is in the page, so a menu opened near an edge stays inside the window
    shown.style.left = `${Math.max(0, Math.min(x, menuParent.clientWidth - shown.offsetWidth))}px`;
    shown.style.top = `${Math.max(0, Math.min(y, menuParent.clientHeight - shown.offsetHeight))}px`;
    menu = shown;
    newOne.focus();
  };

  for (const app of apps.filter((candidate) => candidate.inStrip)) {
    const button = make('button', 'app', { type: 'button', 'aria-label': app.name, title: app.name, 'data-app': app.id });
    button.innerHTML = icon(app.icon);
    button.addEventListener('click', () => workspace.openFromStrip({ app: app.id, place: app.home }));
    button.addEventListener('contextmenu', (e) => { e.preventDefault(); showMenu(app, e.clientX, e.clientY); });
    strip.append(button);
  }

  // the trail is not an app with places, so it has no menu of its own: a right-click does nothing (the browser's menu shows)
  const trail = make('button', 'app', { type: 'button', 'aria-label': 'Trail', title: 'Trail', 'aria-expanded': 'false', 'aria-haspopup': 'dialog', 'data-trail-button': '' });
  trail.innerHTML = TRAIL_ICON;
  trail.addEventListener('click', () => onTrail(trail));
  strip.append(trail);

  document.addEventListener('pointerdown', (e) => {
    if (menu && !(e.target instanceof Node && menu.contains(e.target))) closeMenu();
  }, true);
  // preventDefault for Ctrl+Enter too: it stops Enter pressing the focused "New one", and the window then toggles full screen
  document.addEventListener('keydown', (e) => { if (endsLayer(e) && menu) { e.preventDefault(); closeMenu(); } });
  return closeMenu;
}
