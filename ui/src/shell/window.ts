// The shell's window: draws the workspace and redraws only what changed. One element per pane and one per tab, each made
// once; a tab that is not in front stays alive and hidden, so switching is instant and every tab keeps its own spot.
// Every write to the page is guarded by the value last written: setting a class or a style to what it already is still
// counts as a change to anything watching, and a pane the person did not touch must see none.
import type { App, OpenRequest } from './content';
import { icon, make } from './dom';
import { mountStrip } from './strip';
import type { PaneId, PaneView, TabId, TabView, Workspace } from './workspace';

interface ChipEls { chip: HTMLElement; name: HTMLButtonElement; label: string; front: boolean; closable: boolean }
interface PaneEls {
  pane: HTMLElement;
  chips: HTMLElement;
  cameFromButton: HTMLButtonElement;
  stage: HTMLElement;
  chipEls: Map<TabId, ChipEls>;
  rect: string;
  focused: boolean;
  cameFromKey: string;
}
interface ContentEls { content: HTMLElement; front: boolean }

const GRIP = '<svg viewBox="0 0 12 16" aria-hidden="true"><circle cx="3.5" cy="3" r="1.4"/><circle cx="8.5" cy="3" r="1.4"/><circle cx="3.5" cy="8" r="1.4"/><circle cx="8.5" cy="8" r="1.4"/><circle cx="3.5" cy="13" r="1.4"/><circle cx="8.5" cy="13" r="1.4"/></svg>';
const CAME_FROM = icon('<path d="M17 17 7 7M7 15V7h8"/>');
const CLOSE = icon('<path d="M7 7l10 10M17 7 7 17"/>');

export function mountWindow(root: HTMLElement, apps: App[], workspace: Workspace): void {
  const appById = new Map(apps.map((app) => [app.id, app]));
  const paneEls = new Map<PaneId, PaneEls>();
  const contentEls = new Map<TabId, ContentEls>();

  const strip = make('nav', 'strip', { 'aria-label': 'Apps' });
  const grid = make('div', 'grid');
  root.append(strip, grid);
  mountStrip(strip, root, apps, workspace);

  const labelOf = (tab: { app: TabView['app']; place: string }) => appById.get(tab.app)?.label(tab.place) ?? tab.place;

  const openFrom = (origin: TabId, request: OpenRequest) => {
    const spec = { app: request.app, place: request.place };
    if (request.where === 'beside') workspace.openBeside(origin, spec);
    else workspace.openAfter(origin, spec);
  };

  // preventDefault because Ctrl+Shift+T is also a browser's own key for a closed tab
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 't') { e.preventDefault(); workspace.reopen(); }
  });

  grid.addEventListener('pointerdown', (e) => {
    const pane = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-pane]') : null;
    if (pane) workspace.focus(Number(pane.dataset.pane));
  }, true);
  grid.addEventListener('click', (e) => {
    const hit = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-front],[data-close],[data-back]') : null;
    if (!hit) return;
    if (hit.dataset.front) workspace.front(Number(hit.dataset.front));
    else if (hit.dataset.back) workspace.front(Number(hit.dataset.back));
    else if (hit.dataset.close) {
      const tab = Number(hit.dataset.close);
      // the scroll event for the last movement may not have arrived yet
      const drawn = contentEls.get(tab);
      if (drawn) workspace.setSpot(tab, drawn.content.scrollTop);
      workspace.close(tab);
    }
  });

  const makePane = (view: PaneView): PaneEls => {
    const pane = make('section', 'pane', { 'data-pane': String(view.id) });
    const row = make('div', 'row');
    const grip = make('span', 'grip');
    grip.innerHTML = GRIP;
    const chips = make('div', 'chips', { role: 'tablist' });
    const cameFromButton = make('button', 'ib', { type: 'button' });
    cameFromButton.innerHTML = CAME_FROM;
    cameFromButton.hidden = true;
    row.append(grip, chips, cameFromButton);
    const stage = make('div', 'stage');
    pane.append(row, stage);
    grid.append(pane);
    return { pane, chips, cameFromButton, stage, chipEls: new Map(), rect: '', focused: false, cameFromKey: '' };
  };

  const makeChip = (tab: TabView): ChipEls => {
    const chip = make('span', 'chip');
    const name = make('button', 'chip-name', { type: 'button', role: 'tab', 'data-front': String(tab.id) });
    chip.append(name);
    return { chip, name, label: '', front: false, closable: false };
  };

  const makeContent = (tab: TabView, inPane: PaneEls): ContentEls => {
    const content = make('div', 'tab-content', { 'data-tab': String(tab.id), 'data-app': tab.app, 'data-place': tab.place });
    appById.get(tab.app)?.draw(tab.place, content, { open: (request) => openFrom(tab.id, request) });
    content.addEventListener('scroll', () => workspace.setSpot(tab.id, content.scrollTop), { passive: true });
    inPane.stage.append(content);
    if (tab.spot) content.scrollTop = tab.spot;
    return { content, front: false };
  };

  const drawChips = (inPane: PaneEls, view: PaneView, labels: Map<TabId, string>) => {
    const wanted = view.tabs.length > 1 ? view.tabs : [];
    const wantedIds = new Set(wanted.map((tab) => tab.id));
    for (const [id, drawn] of inPane.chipEls) if (!wantedIds.has(id)) { drawn.chip.remove(); inPane.chipEls.delete(id); }
    wanted.forEach((tab, index) => {
      let drawn = inPane.chipEls.get(tab.id);
      if (!drawn) { drawn = makeChip(tab); inPane.chipEls.set(tab.id, drawn); }
      const label = labels.get(tab.id) ?? '';
      if (drawn.label !== label) { drawn.name.textContent = label; drawn.label = label; }
      if (drawn.front !== tab.front) {
        drawn.chip.classList.toggle('front', tab.front);
        drawn.name.setAttribute('aria-selected', String(tab.front));
        drawn.front = tab.front;
      }
      if (drawn.closable !== tab.closable) {
        drawn.closable = tab.closable;
        drawn.chip.querySelector('.chip-x')?.remove();
        if (tab.closable) {
          const close = make('button', 'chip-x', { type: 'button', 'aria-label': `Close ${label}`, 'data-close': String(tab.id) });
          close.innerHTML = CLOSE;
          drawn.chip.append(close);
        }
      }
      if (inPane.chips.children[index] !== drawn.chip) inPane.chips.insertBefore(drawn.chip, inPane.chips.children[index] ?? null);
    });
  };

  const drawCameFrom = (inPane: PaneEls, view: PaneView, labels: Map<TabId, string>) => {
    const cameFrom = view.tabs.find((tab) => tab.front)?.cameFrom ?? null;
    const key = cameFrom === null ? '' : `${cameFrom}:${labels.get(cameFrom) ?? ''}`;
    if (inPane.cameFromKey === key) return;
    inPane.cameFromKey = key;
    const button = inPane.cameFromButton;
    button.hidden = cameFrom === null;
    if (cameFrom === null) { button.removeAttribute('data-back'); button.removeAttribute('aria-label'); button.removeAttribute('title'); return; }
    const name = `Came from ${labels.get(cameFrom) ?? ''}`;
    button.dataset.back = String(cameFrom);
    button.setAttribute('aria-label', name);
    button.title = name;
  };

  const render = () => {
    const views = workspace.where({ width: grid.clientWidth, height: grid.clientHeight });
    const labels = new Map<TabId, string>();
    for (const view of views) for (const tab of view.tabs) labels.set(tab.id, labelOf(tab));
    const livePanes = new Set(views.map((view) => view.id));

    for (const [id, drawn] of contentEls) if (!labels.has(id)) { drawn.content.remove(); contentEls.delete(id); }
    for (const [id, drawn] of paneEls) if (!livePanes.has(id)) { drawn.pane.remove(); paneEls.delete(id); }

    for (const view of views) {
      let drawn = paneEls.get(view.id);
      if (!drawn) { drawn = makePane(view); paneEls.set(view.id, drawn); }

      const rect = `left:${view.rect.x}px;top:${view.rect.y}px;width:${view.rect.width}px;height:${view.rect.height}px`;
      if (drawn.rect !== rect) { drawn.pane.style.cssText = rect; drawn.rect = rect; }
      if (drawn.focused !== view.focused) { drawn.pane.classList.toggle('focus', view.focused); drawn.focused = view.focused; }

      drawChips(drawn, view, labels);
      drawCameFrom(drawn, view, labels);

      for (const tab of view.tabs) {
        let content = contentEls.get(tab.id);
        if (!content) { content = makeContent(tab, drawn); contentEls.set(tab.id, content); }
        if (content.front !== tab.front) { content.content.classList.toggle('front', tab.front); content.front = tab.front; }
      }
    }
  };

  workspace.subscribe(render);
  new ResizeObserver(render).observe(grid);
  render();
}
