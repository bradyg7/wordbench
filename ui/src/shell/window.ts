// The shell's window: draws the workspace and redraws only what changed. One element per pane and one per tab, each made
// once; a tab that is not in front stays alive and hidden, so switching is instant and every tab keeps its own spot.
// Every write to the page is guarded by the value last written: setting a class or a style to what it already is still
// counts as a change to anything watching, and a pane the person did not touch must see none.
import type { App, OpenRequest } from './content';
import { make } from './dom';
import { BACK, CAME_FROM, CLOSE, FORWARD, GRIP } from './icons';
import { showMenu } from './menu';
import { menuItems } from './menuplan';
import type { Choice } from './menuplan';
import { mountStrip } from './strip';
import { READER } from './workspace';
import type { AppId, PaneId, PaneView, Spec, TabId, TabView, Workspace } from './workspace';

interface ChipEls { chip: HTMLElement; name: HTMLButtonElement; label: string; front: boolean; closable: boolean }
interface PaneEls {
  pane: HTMLElement;
  chips: HTMLElement;
  cameFromButton: HTMLButtonElement;
  backButton: HTMLButtonElement;
  forwardButton: HTMLButtonElement;
  stage: HTMLElement;
  chipEls: Map<TabId, ChipEls>;
  rect: string;
  focused: boolean;
  cameFromKey: string;
  stepsKey: string;
}
interface ContentEls { content: HTMLElement; place: string; front: boolean }

export function mountWindow(root: HTMLElement, apps: App[], workspace: Workspace): void {
  const appById = new Map(apps.map((app) => [app.id, app]));
  const paneEls = new Map<PaneId, PaneEls>();
  const contentEls = new Map<TabId, ContentEls>();

  const strip = make('nav', 'strip', { 'aria-label': 'Apps' });
  const grid = make('div', 'grid');
  root.append(strip, grid);
  mountStrip(strip, root, apps, workspace);

  const labelOf = (tab: { app: TabView['app']; place: string }) => appById.get(tab.app)?.label(tab.place) ?? tab.place;

  /** The scroll event for the last movement may not have arrived yet, so the spot is read now. */
  const flushSpot = (tab: TabId) => {
    const drawn = contentEls.get(tab);
    if (drawn) workspace.setSpot(tab, drawn.content.scrollTop);
  };

  const openFrom = (origin: TabId, tabApp: AppId, request: OpenRequest) => {
    if (request.where === 'here') {
      if (request.app !== tabApp) throw new Error(`A ${tabApp} tab cannot go to a place of ${request.app}: open it as a new tab, beside or in a new pane.`);
      flushSpot(origin);
      workspace.go(origin, request.place);
      return;
    }
    const spec = { app: request.app, place: request.place };
    if (request.where === 'beside') workspace.openBeside(origin, spec);
    else workspace.openAfter(origin, spec);
  };

  const sizeOfGrid = () => ({ width: grid.clientWidth, height: grid.clientHeight });
  const tabView = (id: TabId): TabView | undefined => workspace.where(sizeOfGrid()).flatMap((view) => view.tabs).find((tab) => tab.id === id);
  const frontTabOf = (pane: HTMLElement): TabView | undefined =>
    workspace.where(sizeOfGrid()).find((view) => view.id === Number(pane.dataset.pane))?.tabs.find((tab) => tab.front);

  /** The tab the person is now looking at takes the focus (not scrolling it, so its spot stays exact). */
  const focusTab = (id: TabId) => contentEls.get(id)?.content.focus({ preventScroll: true });

  /** What each choice of the right-click menu does with a spec, from the tab that was right-clicked in; the tab it opened or went to. */
  const choose = (origin: TabView, choice: Choice, spec: Spec): TabId => {
    flushSpot(origin.id);
    if (choice === 'tab') return workspace.openAfter(origin.id, spec);
    if (choice === 'beside') return workspace.openBeside(origin.id, spec);
    if (choice === 'pane') return workspace.openInNewPane(origin.id, spec);
    workspace.go(origin.id, spec.place);
    return origin.id;
  };

  /** A right-click on ← or →: that step opened as a new tab, beside or in a new pane, never Here (a click already goes there). */
  const stepMenu = (e: MouseEvent, pane: HTMLElement, step: HTMLElement) => {
    const origin = frontTabOf(pane);
    const to = origin && (step.dataset.step === 'back' ? origin.back : origin.forward);
    if (!origin || !to) return;
    e.preventDefault();
    const spec = { app: origin.app, place: to.place, spot: to.spot };
    showMenu({
      pane, at: { x: e.clientX, y: e.clientY }, restore: step,
      items: menuItems({ sameApp: true, step: true, reader: origin.app === READER }),
      onPick: (choice) => focusTab(choose(origin, choice, spec)),
    });
  };

  /** A right-click on something its app marks as openable; elsewhere the browser's own menu shows. */
  const contentMenu = (e: MouseEvent, pane: HTMLElement, target: Element, content: HTMLElement) => {
    const origin = tabView(Number(content.dataset.tab));
    const found = origin && appById.get(origin.app)?.openableAt?.(target);
    if (!origin || !found) return;
    e.preventDefault();
    // a word cannot take the focus, so the tab's own content gets it back
    const restore = target.closest<HTMLElement>('a[href],button') ?? content;
    showMenu({
      pane, at: { x: e.clientX, y: e.clientY }, restore,
      items: menuItems({ sameApp: found.app === origin.app, step: false, reader: found.app === READER }),
      onPick: (choice) => focusTab(choose(origin, choice, { app: found.app, place: found.place })),
    });
  };

  grid.addEventListener('contextmenu', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    const pane = target?.closest<HTMLElement>('[data-pane]');
    if (!target || !pane) return;
    const step = target.closest<HTMLElement>('[data-step]');
    const content = target.closest<HTMLElement>('.tab-content');
    if (step) stepMenu(e, pane, step);
    else if (content) contentMenu(e, pane, target, content);
  });

  // preventDefault because Ctrl+Shift+T is also a browser's own key for a closed tab
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 't') { e.preventDefault(); workspace.reopen(); }
  });

  grid.addEventListener('pointerdown', (e) => {
    const pane = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-pane]') : null;
    if (pane) workspace.focus(Number(pane.dataset.pane));
  }, true);
  grid.addEventListener('click', (e) => {
    const hit = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-front],[data-close],[data-back],[data-step]') : null;
    if (!hit) return;
    if (hit.dataset.front) workspace.front(Number(hit.dataset.front));
    else if (hit.dataset.back) workspace.front(Number(hit.dataset.back));
    else if (hit.dataset.close) {
      const tab = Number(hit.dataset.close);
      flushSpot(tab);
      workspace.close(tab);
    } else if (hit.dataset.step) {
      const tab = Number(hit.dataset.stepTab);
      flushSpot(tab);
      if (hit.dataset.step === 'back') workspace.back(tab);
      else workspace.forward(tab);
    }
  });

  const stepButton = (which: 'back' | 'forward', picture: string): HTMLButtonElement => {
    const button = make('button', 'ib', { type: 'button', 'data-step': which });
    button.innerHTML = picture;
    button.hidden = true;
    return button;
  };

  const makePane = (view: PaneView): PaneEls => {
    const pane = make('section', 'pane', { 'data-pane': String(view.id) });
    const row = make('div', 'row');
    const grip = make('span', 'grip');
    grip.innerHTML = GRIP;
    const chips = make('div', 'chips', { role: 'tablist' });
    const cameFromButton = make('button', 'ib', { type: 'button' });
    cameFromButton.innerHTML = CAME_FROM;
    cameFromButton.hidden = true;
    const backButton = stepButton('back', BACK);
    const forwardButton = stepButton('forward', FORWARD);
    row.append(grip, chips, backButton, forwardButton, cameFromButton);
    const stage = make('div', 'stage');
    pane.append(row, stage);
    grid.append(pane);
    return { pane, chips, cameFromButton, backButton, forwardButton, stage, chipEls: new Map(), rect: '', focused: false, cameFromKey: '', stepsKey: '' };
  };

  const makeChip = (tab: TabView): ChipEls => {
    const chip = make('span', 'chip');
    const name = make('button', 'chip-name', { type: 'button', role: 'tab', 'data-front': String(tab.id) });
    chip.append(name);
    return { chip, name, label: '', front: false, closable: false };
  };

  const makeContent = (tab: TabView, inPane: PaneEls): ContentEls => {
    const content = make('div', 'tab-content', { 'data-tab': String(tab.id), 'data-app': tab.app, 'data-place': tab.place, tabindex: '-1' });
    appById.get(tab.app)?.draw(tab.place, content, { open: (request) => openFrom(tab.id, tab.app, request) });
    content.addEventListener('scroll', () => workspace.setSpot(tab.id, content.scrollTop), { passive: true });
    inPane.stage.append(content);
    if (tab.spot) content.scrollTop = tab.spot;
    return { content, place: tab.place, front: false };
  };

  const drawChips = (inPane: PaneEls, view: PaneView, labels: Map<TabId, string>) => {
    const wanted = view.tabs.length > 1 ? view.tabs : [];
    const wantedIds = new Set(wanted.map((tab) => tab.id));
    for (const [id, drawn] of inPane.chipEls) if (!wantedIds.has(id)) { drawn.chip.remove(); inPane.chipEls.delete(id); }
    wanted.forEach((tab, index) => {
      let drawn = inPane.chipEls.get(tab.id);
      if (!drawn) { drawn = makeChip(tab); inPane.chipEls.set(tab.id, drawn); }
      const label = labels.get(tab.id) ?? '';
      if (drawn.label !== label) {
        drawn.name.textContent = label;
        drawn.chip.querySelector('.chip-x')?.setAttribute('aria-label', `Close ${label}`);
        drawn.label = label;
      }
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

  /** ← and → show only while the front tab has a step that way, each naming where it goes. */
  const drawSteps = (inPane: PaneEls, view: PaneView) => {
    const tab = view.tabs.find((candidate) => candidate.front);
    const name = (step: { place: string } | null | undefined, word: string) => (tab && step ? `${word} ${labelOf({ app: tab.app, place: step.place })}` : '');
    const back = name(tab?.back, 'Back to');
    const forward = name(tab?.forward, 'Forward to');
    const key = `${tab?.id ?? ''}|${back}|${forward}`;
    if (inPane.stepsKey === key) return;
    inPane.stepsKey = key;
    for (const [button, text] of [[inPane.backButton, back], [inPane.forwardButton, forward]] as const) {
      button.hidden = text === '';
      if (text === '') { button.removeAttribute('aria-label'); button.removeAttribute('title'); button.removeAttribute('data-step-tab'); continue; }
      button.setAttribute('aria-label', text);
      button.title = text;
      button.dataset.stepTab = String(tab?.id);
    }
  };

  const render = () => {
    const views = workspace.where(sizeOfGrid());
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
      drawSteps(drawn, view);

      for (const tab of view.tabs) {
        let content = contentEls.get(tab.id);
        // a new place is a fresh element, so the app's listeners on the old one never pile up
        if (content && content.place !== tab.place) { content.content.remove(); contentEls.delete(tab.id); content = undefined; }
        if (!content) { content = makeContent(tab, drawn); contentEls.set(tab.id, content); }
        if (content.front !== tab.front) { content.content.classList.toggle('front', tab.front); content.front = tab.front; }
      }
    }
  };

  workspace.subscribe(render);
  new ResizeObserver(render).observe(grid);
  render();
}
