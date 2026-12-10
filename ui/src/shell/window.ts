// The shell's window: draws the workspace and redraws only what changed. One element per pane and one per tab, each made
// once; a tab that is not in front stays alive and hidden, so switching is instant and every tab keeps its own spot.
// Every write to the page is guarded by the value last written: setting a class or a style to what it already is still
// counts as a change to anything watching, and a pane the person did not touch must see none.
import { onDo } from '../api';
import type { App, OpenRequest } from './content';
import { DRAG_APP_ATTR, DRAG_PLACE_ATTR, make } from './dom';
import { mountDrag } from './drag';
import type { HoldKind, HoldSetup, LayoutsView } from './drag';
import { sameDrop } from './drop';
import { attachThumb } from './thumb';
import type { Thumbs } from './thumb';
import type { PaneBox } from './drop';
import { asksFirst, askingAfter } from './closeplan';
import type { ShellSettings } from './closeplan';
import { isReopenKey, keyLine } from './keys';
import { flushPane, runLine } from './lines';
import type { LineHost } from './lines';
import { BACK, BACK_FROM_FULL, CAME_FROM, CLOSE, FORWARD, FULL_SCREEN, GRIP, SEND_TO } from './icons';
import { closeMenu, mountMenu, showMenu } from './menu';
import { menuItems } from './menuplan';
import type { Choice } from './menuplan';
import { closeSend, mountSend, openSendIcon, showSend } from './sendto';
import { sendPicture } from './sendplan';
import type { SendPane } from './sendplan';
import { mountStrip } from './strip';
import { createTrail } from './trail';
import { createCrowd } from './crowd';
import { planRow } from './rowplan';
import type { Extent, Placing } from './reorder';
import { createQuestion } from './question';
import { createTabList } from './tablist';
import { themeAttr } from './theme';
import type { ListItem } from './tablist';
import { READER } from './workspace';
import type { AppId, Drop, LayoutDrop, Moving, PaneId, PaneView, Preview, Rect, Spec, Side, TabId, TabView, Workspace } from './workspace';

interface ChipEls { chip: HTMLElement; name: HTMLButtonElement; label: string; front: boolean; closable: boolean }
interface PaneEls {
  pane: HTMLElement;
  row: HTMLElement;
  chips: HTMLElement;
  /** The count of every tab, shown only while the chips do not all fit (F12). */
  count: HTMLButtonElement;
  countKey: string;
  cameFromButton: HTMLButtonElement;
  backButton: HTMLButtonElement;
  forwardButton: HTMLButtonElement;
  sendButton: HTMLButtonElement;
  sendShown: boolean;
  fullButton: HTMLButtonElement;
  fullKey: string;
  /** Whether the full-screen icon, and the row's tight spacing, are drawn now (the row's plan, from rowplan.ts). */
  fullShown: boolean;
  tight: boolean;
  /** The pane's ✕, not shown on the pane that holds the last reader. */
  closeButton: HTMLButtonElement;
  closeShown: boolean;
  full: boolean;
  stage: HTMLElement;
  thumbs: Thumbs;
  chipEls: Map<TabId, ChipEls>;
  rect: string;
  focused: boolean;
  cameFromKey: string;
  stepsKey: string;
}
interface ContentEls { content: HTMLElement; place: string; front: boolean }
/** The grab strip over a hairline, and what was last written to it. */
interface LineEls { strip: HTMLElement; key: string }
/** About 8 px wide around the 1 px line (Q36). */
const STRIP_REACH = 4;
/** The tab in front in a pane, if the pane is there. */
const frontOf = (view: PaneView | undefined): TabView | undefined => view?.tabs.find((tab) => tab.front);
const rectCss = (r: Rect) => `left:${r.x}px;top:${r.y}px;width:${r.width}px;height:${r.height}px`;

/** `keepSettings` keeps a setting that changes without the arrangement. */
export function mountWindow(root: HTMLElement, apps: App[], workspace: Workspace, settings: ShellSettings, keepSettings: () => void): void {
  // these two listened to the document from the moment their modules loaded, before the drag's: they still come first
  mountMenu();
  mountSend();
  const paneEls = new Map<PaneId, PaneEls>();
  const contentEls = new Map<TabId, ContentEls>();
  const lineEls = new Map<string, LineEls>();
  const tabList = createTabList();
  const question = createQuestion();
  const crowd = createCrowd((count) => { if (tabList.open()?.count === count) tabList.close(); });

  const strip = make('nav', 'strip', { 'aria-label': 'Apps' });
  const grid = make('div', 'grid');
  root.append(strip, grid);
  const trail = createTrail({
    workspace, grid,
    labelOf: (tab) => labelOf(tab),
    panes: () => sendPanes(workspace.where(sizeOfGrid())),
    focusTab: (id) => focusTab(id),
  });
  const appById = new Map([...apps, trail.app].map((app) => [app.id, app]));
  const closeStripMenu = mountStrip(strip, root, apps, workspace, (button) => trail.toggle(button));

  const labelOf = (tab: { app: TabView['app']; place: string }) => appById.get(tab.app)?.label(tab.place) ?? tab.place;

  /** The pane filling the window as last drawn, and the spots its tabs were at when it began: full screen gives them back exactly. */
  let fullDrawn: PaneId | null = null;
  let keptSpots: { tab: TabId; place: string; spot: number }[] = [];
  /** A pane changes size to fill the window, which scrolls its tabs by itself: for these the workspace holds (and saves) the spot kept on the way in, and what the screen says is not read. */
  const heldByFull = (tab: TabId, place: string) => fullDrawn !== null && keptSpots.some((kept) => kept.tab === tab && kept.place === place);

  /** The scroll event for the last movement may not have arrived yet, so the spot is read now. */
  const flushSpot = (tab: TabId) => {
    const drawn = contentEls.get(tab);
    if (drawn && !heldByFull(tab, drawn.place)) workspace.setSpot(tab, drawn.content.scrollTop);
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
  /** The front tab of the pane `pick` chooses (by its id, or the focused one), read fresh from the workspace. */
  const frontIn = (pick: (view: PaneView) => boolean): TabView | undefined => frontOf(workspace.where(sizeOfGrid()).find(pick));
  const frontOfPane = (id: PaneId) => frontIn((view) => view.id === id);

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
    const origin = frontOfPane(Number(pane.dataset.pane));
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
    if (isReopenKey(e)) { e.preventDefault(); workspace.reopen(); }
  });

  // ---- full screen (F15) ----

  const leaveFull = () => {
    const was = workspace.fullScreen();
    if (was === null || !workspace.leaveFull()) return;
    focusTab(was);
  };
  /** The icon and Ctrl+Enter both come here: `tab` is the front tab of the pane they mean (full screen starts only for a front tab). */
  const toggleFull = (tab: TabView | undefined) => {
    if (workspace.fullScreen() !== null) leaveFull();
    else if (tab && workspace.full(tab.id)) focusTab(tab.id);
  };

  // ---- closing a pane (F17): a pane of one tab closes at once, a pane of several asks first ----

  /** Spots are read before the tabs go, since a closed tab is reopened at its spot; the neighbour that took the focus gets the window's focus too. */
  const closePaneNow = (view: PaneView) => {
    flushPane(flushSpot, view);
    workspace.closePane(view.id);
    const next = frontIn((candidate) => candidate.focused);
    if (next) focusTab(next.id);
  };
  const closeWhole = (button: HTMLButtonElement, id: PaneId) => {
    const views = workspace.where(sizeOfGrid());
    // the ✕ is drawn only on a pane that exists and is closable, and any change to the arrangement cancels an open question
    const view = views.find((candidate) => candidate.id === id)!;
    const drawn = paneEls.get(id)!;
    if (!asksFirst(view.tabs.length, settings.askBeforeClosingPane)) { closePaneNow(view); return; }
    question.show({
      paneId: id, pane: drawn.pane, row: drawn.row, close: button, arrangement: arrangementKey(views),
      onAnswer: (answer, dontAsk) => {
        settings.askBeforeClosingPane = askingAfter(settings.askBeforeClosingPane, dontAsk, answer);
        if (answer === 'close') closePaneNow(view);
      },
    });
  };

  /** Every pane with the label of its front tab: what Send to's picture names its places by. */
  const sendPanes = (views: PaneView[]): SendPane[] => views.map((view) => ({ id: view.id, rect: view.rect, label: labelOf(frontOf(view)!) }));

  /** The Send-to icon: opens the picture of the grid under it, or closes it when it is already open (F14). */
  const toggleSend = (icon: HTMLButtonElement, id: PaneId) => {
    if (openSendIcon() === icon) { closeSend(true); return; }
    const size = sizeOfGrid();
    const views = workspace.where(size);
    const moving: Moving = { kind: 'pane', pane: id };
    const front = frontOf(views.find((view) => view.id === id));
    if (views.length < 2 || !front) return;
    // an edge too small to split joins that pane's tabs, and is then named "With ...": the same code as a drop decides
    const joins = (drop: Drop) => workspace.preview(moving, drop, size)?.landing.kind === 'row';
    showSend({
      icon, picture: sendPicture(size, sendPanes(views), id, joins),
      onPick: (drop) => {
        // the spots are read before the window redraws what moves, as a drag does
        flushPane(flushSpot, views.find((view) => view.id === id));
        workspace.drop(moving, drop, sizeOfGrid());
        focusTab(front.id);
      },
    });
  };

  grid.addEventListener('pointerdown', (e) => {
    const pane = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-pane]') : null;
    if (pane) workspace.focus(Number(pane.dataset.pane));
  }, true);
  grid.addEventListener('click', (e) => {
    const hit = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-front],[data-close],[data-back],[data-step],[data-send],[data-full],[data-close-pane],[data-count],[data-item],[data-reopen],[data-trail-send],[data-trail-astab]') : null;
    if (!hit) return;
    if (hit.dataset.send) toggleSend(hit as HTMLButtonElement, Number(hit.dataset.send));
    else if (hit.dataset.full) toggleFull(frontOfPane(Number(hit.dataset.full)));
    else if (hit.dataset.closePane) closeWhole(hit as HTMLButtonElement, Number(hit.dataset.closePane));
    else if (hit.dataset.count) toggleList(hit as HTMLButtonElement, Number(hit.dataset.count));
    else if (hit.dataset.item) pickFromList(Number(hit.dataset.item));
    else if (hit.dataset.reopen) trail.reopen(Number(hit.dataset.reopen));
    else if (hit.dataset.trailSend) trail.sendEntry(hit, Number(hit.dataset.trailSend));
    else if (hit.dataset.trailAstab) trail.openAsTab();
    else if (hit.dataset.front) workspace.front(Number(hit.dataset.front));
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

  // ---- the tab list (F12): the count opens it inside the pane, under the row ----

  /** What the arrangement is, as far as the open list cares: where each pane is and which tabs it holds, in order. */
  const arrangementKey = (views: PaneView[]) =>
    views.map((view) => `${view.id}@${rectCss(view.rect)}:${view.tabs.map((tab) => tab.id).join()}`).join('|');

  const itemsOf = (view: PaneView): ListItem[] => view.tabs.map((tab) => ({ id: tab.id, label: labelOf(tab), front: tab.front }));

  const toggleList = (count: HTMLButtonElement, id: PaneId) => {
    // a press on the count closed the list already, and the click that follows it must not open it again
    if (tabList.takeCountSwallow()) return;
    if (tabList.open()?.count === count) { tabList.close(); return; }
    const views = workspace.where(sizeOfGrid());
    const view = views.find((candidate) => candidate.id === id);
    const drawn = paneEls.get(id);
    if (!view || !drawn || view.tabs.length < 2) return;
    const arrangement = arrangementKey(views);
    tabList.show({ paneId: id, pane: drawn.pane, row: drawn.row, count, items: itemsOf(view), arrangement });
  };

  /** A tab picked in the list comes to the front as a chip click does: chip in view, list closed, focus on the tab. */
  const pickFromList = (tab: TabId) => {
    tabList.close();
    workspace.front(tab);
    for (const drawn of paneEls.values()) {
      const chip = drawn.chipEls.get(tab);
      if (chip) crowd.reveal(drawn, chip.chip);
    }
    focusTab(tab);
  };

    const stepButton = (which: 'back' | 'forward', picture: string): HTMLButtonElement => {
    const button = make('button', 'ib', { type: 'button', 'data-step': which });
    button.innerHTML = picture;
    button.hidden = true;
    return button;
  };

  const makePane = (view: PaneView): PaneEls => {
    const pane = make('section', 'pane', { 'data-pane': String(view.id) });
    const row = make('div', 'row');
    const grip = make('span', 'grip', { title: 'Move pane', 'aria-label': 'Move pane', role: 'img' });
    grip.innerHTML = GRIP;
    const chips = make('div', 'chips', { role: 'tablist' });
    const count = make('button', 'count', { type: 'button', 'data-count': String(view.id), 'aria-haspopup': 'listbox', 'aria-expanded': 'false', title: 'Every tab in this pane' });
    count.hidden = true;
    const cameFromButton = make('button', 'ib', { type: 'button' });
    cameFromButton.innerHTML = CAME_FROM;
    cameFromButton.hidden = true;
    const backButton = stepButton('back', BACK);
    const forwardButton = stepButton('forward', FORWARD);
    const sendButton = make('button', 'ib', { type: 'button', 'data-send': String(view.id), title: 'Send to', 'aria-label': 'Send to' });
    sendButton.innerHTML = SEND_TO;
    sendButton.hidden = true;
    const fullButton = make('button', 'ib', { type: 'button', 'data-full': String(view.id) });
    fullButton.hidden = true;
    const closeButton = make('button', 'ib', { type: 'button', 'data-close-pane': String(view.id), title: 'Close pane', 'aria-label': 'Close pane' });
    closeButton.innerHTML = CLOSE;
    closeButton.hidden = true;
    row.append(grip, chips, count, backButton, forwardButton, cameFromButton, sendButton, fullButton, closeButton);
    const stage = make('div', 'stage');
    pane.append(row, stage);
    grid.append(pane);
    const made: PaneEls = {
      pane, row, chips, count, countKey: '', cameFromButton, backButton, forwardButton, sendButton, sendShown: false,
      fullButton, fullKey: '', fullShown: false, tight: false, closeButton, closeShown: false, full: false, stage, thumbs: attachThumb(stage),
      chipEls: new Map(), rect: '', focused: false, cameFromKey: '', stepsKey: '',
    };
    crowd.watch(made);
    return made;
  };

  const makeChip = (tab: TabView): ChipEls => {
    const chip = make('span', 'chip');
    const name = make('button', 'chip-name', { type: 'button', role: 'tab', 'data-front': String(tab.id) });
    chip.append(name);
    return { chip, name, label: '', front: false, closable: false };
  };

  const makeContent = (tab: TabView, inPane: PaneEls): ContentEls => {
    const content = make('div', 'tab-content', { 'data-tab': String(tab.id), 'data-app': tab.app, 'data-place': tab.place, tabindex: '-1' });
    const drawn: ContentEls = { content, place: tab.place, front: false };
    appById.get(tab.app)?.draw(tab.place, content, {
      moved: (place) => {
        // an element already replaced by a newer one has nothing to say about the tab
        const now = contentEls.get(tab.id);
        if (now && now !== drawn) return;
        drawn.place = place;
        content.dataset.place = place;
        workspace.moved(tab.id, place);
      },
      open: (request) => openFrom(tab.id, tab.app, request),
      draggable: (item, opens) => {
        // a link would start the browser's own drag, which the pointer drag (drag.ts) replaces
        item.draggable = false;
        item.setAttribute(DRAG_APP_ATTR, opens.app);
        item.setAttribute(DRAG_PLACE_ATTR, opens.place);
      },
    });
    content.addEventListener('scroll', () => {
      if (!heldByFull(tab.id, drawn.place)) workspace.setSpot(tab.id, content.scrollTop);
    }, { passive: true });
    inPane.stage.append(content);
    if (tab.spot) content.scrollTop = tab.spot;
    return drawn;
  };

  const drawChips = (inPane: PaneEls, view: PaneView, labels: Map<TabId, string>) => {
    const wanted = view.tabs.length > 1 ? view.tabs : [];
    const wantedIds = new Set(wanted.map((tab) => tab.id));
    let changed = false;
    for (const [id, drawn] of inPane.chipEls) if (!wantedIds.has(id)) { drawn.chip.remove(); inPane.chipEls.delete(id); changed = true; }
    // whether the chips fit is asked again only when they changed (the observer watches the row's own width)
    const fronted: ChipEls[] = [];
    wanted.forEach((tab, index) => {
      let drawn = inPane.chipEls.get(tab.id);
      if (!drawn) { drawn = makeChip(tab); inPane.chipEls.set(tab.id, drawn); changed = true; }
      const label = labels.get(tab.id) ?? '';
      if (drawn.label !== label) {
        drawn.name.textContent = label;
        drawn.chip.querySelector('.chip-x')?.setAttribute('aria-label', `Close ${label}`);
        drawn.label = label;
        changed = true;
      }
      if (drawn.front !== tab.front) {
        drawn.chip.classList.toggle('front', tab.front);
        drawn.name.setAttribute('aria-selected', String(tab.front));
        drawn.front = tab.front;
        if (tab.front) fronted.push(drawn);
      }
      if (drawn.closable !== tab.closable) {
        drawn.closable = tab.closable;
        changed = true;
        drawn.chip.querySelector('.chip-x')?.remove();
        if (tab.closable) {
          const close = make('button', 'chip-x', { type: 'button', 'aria-label': `Close ${label}`, 'data-close': String(tab.id) });
          close.innerHTML = CLOSE;
          drawn.chip.append(close);
        }
      }
      if (inPane.chips.children[index] !== drawn.chip) inPane.chips.insertBefore(drawn.chip, inPane.chips.children[index] ?? null);
    });
    crowd.drawCount(inPane, view.tabs.length);
    if (changed) crowd.check(inPane);
    // the front tab's chip is in view whenever it comes to the front
    if (fronted.length) crowd.reveal(inPane, fronted[0].chip);
  };

  const drawCameFrom = (inPane: PaneEls, view: PaneView, labels: Map<TabId, string>) => {
    const cameFrom = frontOf(view)?.cameFrom ?? null;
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
    const tab = frontOf(view);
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
    const size = sizeOfGrid();
    const views = workspace.where(size);
    const fullTab = workspace.fullScreen();
    const fullPane = fullTab === null ? null : views.find((view) => view.tabs.some((tab) => tab.id === fullTab))?.id ?? null;
    // the spots are read before the pane changes size, since a bigger pane can clamp a tab scrolled near its end
    if (fullPane !== null && fullDrawn === null) {
      keptSpots = (views.find((view) => view.id === fullPane)?.tabs ?? []).flatMap((tab) => {
        const drawn = contentEls.get(tab.id);
        return drawn ? [{ tab: tab.id, place: drawn.place, spot: drawn.content.scrollTop }] : [];
      });
    }
    const labels = new Map<TabId, string>();
    for (const view of views) for (const tab of view.tabs) labels.set(tab.id, labelOf(tab));
    const livePanes = new Set(views.map((view) => view.id));

    for (const [id, drawn] of contentEls) if (!labels.has(id)) { drawn.content.remove(); contentEls.delete(id); }
    for (const [id, drawn] of paneEls) {
      if (livePanes.has(id)) continue;
      crowd.unwatch(drawn);
      drawn.thumbs.dispose();
      drawn.pane.remove();
      paneEls.delete(id);
    }

    for (const view of views) {
      let drawn = paneEls.get(view.id);
      if (!drawn) { drawn = makePane(view); paneEls.set(view.id, drawn); }

      const isFull = view.id === fullPane;
      placePane(drawn, isFull ? { x: 0, y: 0, ...size } : view.rect);
      if (drawn.full !== isFull) { drawn.pane.classList.toggle('full', isFull); drawn.full = isFull; }
      if (drawn.focused !== view.focused) { drawn.pane.classList.toggle('focus', view.focused); drawn.focused = view.focused; }

      drawChips(drawn, view, labels);
      drawCameFrom(drawn, view, labels);
      drawSteps(drawn, view);
      // Send to and full screen show only while there is another pane (Q40: no pixel to chrome that does nothing), and, in a row too
      // narrow for them, give way to the grip, the count, ← → ↖ and ✕ (rowplan.ts)
      const canSend = views.length > 1;
      const fullKey = `${canSend}|${isFull}`;
      if (drawn.fullKey !== fullKey) {
        const name = isFull ? 'Back from full screen (Esc)' : 'Full screen';
        drawn.fullKey = fullKey;
        drawn.fullButton.innerHTML = isFull ? BACK_FROM_FULL : FULL_SCREEN;
        drawn.fullButton.title = name;
        drawn.fullButton.setAttribute('aria-label', name);
      }
      if (drawn.closeShown !== view.closable) { drawn.closeButton.hidden = !view.closable; drawn.closeShown = view.closable; }
      // in full screen the row is as wide as the grid, so rowplan's narrow-pane answer would be wrong for it
      const plan = isFull
        ? { sendTo: canSend, fullScreen: canSend, tight: false }
        : planRow({
          width: view.rect.width, count: view.tabs.length > 1, closable: view.closable, sendTo: canSend, fullScreen: canSend,
          steps: [drawn.backButton, drawn.forwardButton, drawn.cameFromButton].filter((button) => !button.hidden).length,
        });
      if (drawn.sendShown !== plan.sendTo) { drawn.sendButton.hidden = !plan.sendTo; drawn.sendShown = plan.sendTo; }
      if (drawn.fullShown !== plan.fullScreen) { drawn.fullButton.hidden = !plan.fullScreen; drawn.fullShown = plan.fullScreen; }
      if (drawn.tight !== plan.tight) { drawn.pane.classList.toggle('tight', plan.tight); drawn.tight = plan.tight; }

      for (const tab of view.tabs) {
        let content = contentEls.get(tab.id);
        // a new place is a fresh element, so the app's listeners on the old one never pile up
        if (content && content.place !== tab.place) { content.content.remove(); contentEls.delete(tab.id); content = undefined; }
        if (!content) { content = makeContent(tab, drawn); contentEls.set(tab.id, content); }
        else if (content.content.parentElement !== drawn.stage) {
          // a moved tab keeps its element, so its text is never redrawn; moving a node can reset its scroll, so the spot is set again
          drawn.stage.append(content.content);
          content.content.scrollTop = tab.spot;
        }
        if (content.front !== tab.front) { content.content.classList.toggle('front', tab.front); content.front = tab.front; }
      }
      drawn.thumbs.refresh();
    }
    drawLines();
    if ((fullPane !== null) !== (fullDrawn !== null)) grid.classList.toggle('full', fullPane !== null);
    if (fullPane === null && fullDrawn !== null) {
      for (const kept of keptSpots) {
        const drawn = contentEls.get(kept.tab);
        if (!drawn || drawn.place !== kept.place) continue;
        drawn.content.scrollTop = kept.spot;
        workspace.setSpot(kept.tab, kept.spot);
      }
      keptSpots = [];
    }
    fullDrawn = fullPane;
    tabList.follow(views.map((view) => view.id), arrangementKey(views));
    question.follow(views.map((view) => view.id), arrangementKey(views));
    // a pane's Send-to icon needs another pane to send to; an entry's picture needs only its entry still being there
    const sending = openSendIcon();
    if (sending && (!sending.isConnected || (sending.dataset.send !== undefined && views.length < 2))) closeSend();
    trail.refresh();
  };

  /** The grab strips over the hairlines: a strip is made once and follows its line. */
  const drawLines = () => {
    const lines = workspace.hairlines(sizeOfGrid());
    const live = new Set(lines.map((line) => line.id));
    for (const [id, drawn] of lineEls) if (!live.has(id)) { drawn.strip.remove(); lineEls.delete(id); }
    for (const line of lines) {
      let drawn = lineEls.get(line.id);
      if (!drawn) {
        const strip = make('div', 'hairline', { 'data-hairline': line.id });
        grid.append(strip);
        drawn = { strip, key: '' };
        lineEls.set(line.id, drawn);
      }
      const across = line.axis === 'x';
      const key = `${line.axis}|${line.rect.x}|${line.rect.y}|${line.rect.width}|${line.rect.height}`;
      if (drawn.key === key) continue;
      drawn.key = key;
      drawn.strip.dataset.axis = line.axis;
      drawn.strip.style.cssText = across
        ? `left:${line.rect.x - STRIP_REACH}px;top:${line.rect.y}px;width:${line.rect.width + 2 * STRIP_REACH}px;height:${line.rect.height}px`
        : `left:${line.rect.x}px;top:${line.rect.y - STRIP_REACH}px;width:${line.rect.width}px;height:${line.rect.height + 2 * STRIP_REACH}px`;
    }
  };

  /** The strip on an edge (a drag shows it on one before it is kept), or hidden: shell.css does the rest. */
  function placeStrip(side: Side): void {
    root.dataset.strip = side;
    strip.hidden = settings.stripHidden;
  }

  // ---- dragging: what is drawn while a pane or a tab is moved (the pointer's side is drag.ts) ----

  const landing = make('div', 'landing');
  landing.hidden = true;
  grid.append(landing);
  /** What the last `show` changed, so the next one puts it back first. */
  let lifted: HTMLElement[] = [];
  let gap: HTMLElement | null = null;
  let fronts: ContentEls[] = [];

  /** A pane's element at a rect, written only when the rect is not already what was last written. */
  function placePane(drawn: PaneEls, r: Rect): void {
    const css = rectCss(r);
    if (drawn.rect !== css) { drawn.pane.style.cssText = css; drawn.rect = css; }
  }

  const paneOfTab = (tab: TabId): PaneId | null => {
    const pane = contentEls.get(tab)?.content.closest<HTMLElement>('[data-pane]');
    return pane ? Number(pane.dataset.pane) : null;
  };

  const show = (preview: Preview | null, moving: Moving | null) => {
    for (const el of lifted) el.classList.remove('lifted');
    lifted = [];
    gap?.remove();
    gap = null;
    landing.hidden = true;
    for (const drawn of fronts) drawn.content.classList.toggle('front', drawn.front);
    fronts = [];
    let liftedPane: PaneEls | undefined;
    if (moving?.kind === 'pane') {
      liftedPane = paneEls.get(moving.pane);
      if (liftedPane) lifted.push(liftedPane.pane);
    } else if (moving?.kind === 'tab') {
      const chip = [...paneEls.values()].map((drawn) => drawn.chipEls.get(moving.tab)).find((drawn) => drawn);
      const content = contentEls.get(moving.tab);
      if (chip) lifted.push(chip.chip);
      if (content) lifted.push(content.content);
    }
    for (const el of lifted) el.classList.add('lifted');
    if (!preview) {
      // no drop: every pane goes back where it really is, as a drop shown a moment ago moved them
      for (const view of workspace.where(sizeOfGrid())) {
        const drawn = paneEls.get(view.id);
        if (drawn) placePane(drawn, view.rect);
      }
      return;
    }

    for (const view of preview.panes) {
      const drawn = paneEls.get(view.id);
      if (drawn && drawn !== liftedPane) placePane(drawn, view.rect);
    }
    const there = preview.landing;
    const landed = preview.panes.find((view) => view.id === there.pane);
    if (there.kind === 'pane' && landed) {
      landing.hidden = false;
      landing.style.cssText = rectCss(landed.rect);
    } else if (there.kind === 'row') {
      const chips = paneEls.get(there.pane)?.chips;
      if (chips) {
        gap = make('span', 'chip-gap');
        // the index counts the other chips: the one being moved is hidden but still in its own row
        const others = [...chips.children].filter((chip) => !chip.classList.contains('lifted'));
        chips.insertBefore(gap, others[there.index] ?? null);
      }
    }
    // the pane a tab leaves shows the tab that will be in front once it is gone
    const leaving = moving?.kind === 'tab' ? paneOfTab(moving.tab) : null;
    const left = preview.panes.find((view) => view.id === leaving);
    if (moving?.kind === 'tab' && left) {
      for (const tab of left.tabs) {
        const drawn = contentEls.get(tab.id);
        if (drawn && tab.id !== moving.tab && drawn.front !== tab.front) { drawn.content.classList.toggle('front', tab.front); fronts.push(drawn); }
      }
    }
  };

  /** The layouts' picture over the top panes: made when it opens, gone when it closes; only the lit box changes while it shows. */
  let layoutsEl: HTMLElement | null = null;
  let lit: LayoutDrop | null = null;
  const drawLayouts = (state: LayoutsView | null) => {
    if (!state) { layoutsEl?.remove(); layoutsEl = null; lit = null; return; }
    if (!layoutsEl) {
      const picture = state.picture;
      const el = make('div', 'layouts', { 'aria-hidden': 'true' });
      el.style.cssText = rectCss(picture.rect);
      for (const layout of picture.layouts) {
        const group = make('div', state.offered.includes(layout.name) ? 'lo' : 'lo dim', { 'data-layout': layout.name });
        group.style.cssText = rectCss({ x: layout.rect.x - picture.rect.x, y: layout.rect.y - picture.rect.y, width: layout.rect.width, height: layout.rect.height });
        layout.boxes.forEach((box, index) => {
          const drawn = make('i', '', { 'data-layout': layout.name, 'data-box': String(index) });
          drawn.style.cssText = rectCss({ x: box.x - layout.rect.x, y: box.y - layout.rect.y, width: box.width, height: box.height });
          group.append(drawn);
        });
        el.append(group);
      }
      grid.append(el);
      layoutsEl = el;
      lit = null;
    }
    if (sameDrop(lit, state.lit)) return;
    lit = state.lit;
    layoutsEl.querySelector('.lit')?.classList.remove('lit');
    if (state.lit) layoutsEl.querySelector(`i[data-layout="${state.lit.layout}"][data-box="${state.lit.box}"]`)?.classList.add('lit');
  };

  const boxes = (): PaneBox[] => {
    const origin = grid.getBoundingClientRect();
    const relative = (box: DOMRect): Rect => ({ x: box.left - origin.left, y: box.top - origin.top, width: box.width, height: box.height });
    return workspace.where(sizeOfGrid()).flatMap((view) => {
      const drawn = paneEls.get(view.id);
      if (!drawn) return [];
      return [{
        id: view.id, rect: view.rect, tabCount: view.tabs.length, tabs: view.tabs.map((tab) => tab.id),
        row: relative(drawn.row.getBoundingClientRect()),
        chips: [...drawn.chips.children].map((chip) => relative(chip.getBoundingClientRect())),
      }];
    });
  };

  /** Every tab's text keeps the size it has, so nothing reflows while panes move; freeing it reflows once. */
  const freeze = (on: boolean) => {
    const els = [...contentEls.values()].map((drawn) => drawn.content);
    if (!on) {
      for (const el of els) for (const property of ['width', 'height', 'right', 'bottom']) el.style.removeProperty(property);
      return;
    }
    const sizes = els.map((el) => [el, el.offsetWidth, el.offsetHeight] as const);
    for (const [el, width, height] of sizes) {
      el.style.right = 'auto';
      el.style.bottom = 'auto';
      el.style.width = `${width}px`;
      el.style.height = `${height}px`;
    }
  };

  // ---- holding a chip or a list item to reorder it (F11, F12): what is drawn while it follows the pointer ----

  /** What is being reordered, as the row and the list each describe it: the items, their axis and their boxes. */
  interface HoldTarget {
    host: HTMLElement;
    container: HTMLElement;
    axis: 'x' | 'y';
    els: HTMLElement[];
    itemOf(tab: TabId): HTMLElement | undefined;
  }
  const holdTarget = (kind: HoldKind, pane: PaneId): HoldTarget | null => {
    if (kind === 'row') {
      const drawn = paneEls.get(pane);
      if (!drawn) return null;
      const els = [...drawn.chips.children] as HTMLElement[];
      return { host: drawn.chips, container: drawn.row, axis: 'x', els, itemOf: (tab) => drawn.chipEls.get(tab)?.chip };
    }
    const open = tabList.open();
    if (!open || open.paneId !== pane) return null;
    const els = [...open.element.querySelectorAll<HTMLElement>('.tab-item')];
    const itemOf = (tab: TabId) => els.find((el) => el.dataset.item === String(tab));
    return { host: open.element, container: open.element, axis: 'y', els, itemOf };
  };

  /** The held item and the others being reordered, the element they sit in, and the slides last written to them. */
  let holding: { els: HTMLElement[]; host: HTMLElement; axis: 'x' | 'y'; index: number; slid: number[] } | null = null;

  const hold = (kind: HoldKind, pane: PaneId, tab: TabId): HoldSetup | null => {
    const target = holdTarget(kind, pane);
    const heldEl = target?.itemOf(tab);
    if (!target || !heldEl || target.els.length < 2) return null;
    const { host, container, axis, els } = target;
    const extent = (box: DOMRect): Extent =>
      (axis === 'x' ? { start: box.left, size: box.width } : { start: box.top, size: box.height });
    const items = els.map((el) => extent(el.getBoundingClientRect()));
    // the held item stays among the items in view: between the first item's start and the last item's end, inside its box
    const view = extent(host.getBoundingClientRect());
    const last = items[items.length - 1];
    const bounds = {
      min: Math.max(items[0].start, view.start),
      max: Math.min(last.start + last.size, view.start + view.size),
    };
    const at = els.indexOf(heldEl);
    holding = { els, host, axis, index: at, slid: els.map(() => 0) };
    return { container, axis, items, at, bounds };
  };

  const drawHold = (state: Pick<Placing, 'offset' | 'slides'> | null) => {
    if (!holding) return;
    const now = holding;
    const side = now.axis === 'x' ? 'X' : 'Y';
    const move = (el: HTMLElement, by: number) => { el.style.transform = by ? `translate${side}(${by}px)` : ''; };
    if (!state) {
      // everything goes back at once, with no slide: the class that gives the others their slide goes with it
      holding = null;
      now.host.classList.remove('sliding');
      for (const el of now.els) { el.style.transform = ''; el.classList.remove('held'); }
      return;
    }
    now.host.classList.add('sliding');
    now.els[now.index].classList.add('held');
    move(now.els[now.index], state.offset);
    now.els.forEach((el, i) => {
      if (i === now.index || now.slid[i] === state.slides[i]) return;
      now.slid[i] = state.slides[i];
      move(el, state.slides[i]);
    });
  };

  const reorder = (kind: HoldKind, tab: TabId, index: number) => {
    if (kind === 'row') {
      workspace.reorder(tab, index);
      for (const drawn of paneEls.values()) drawn.chipEls.get(tab)?.name.focus({ preventScroll: true });
      return;
    }
    // the list stays open, in the new order: a reorder in it is not a change that closes it
    const open = tabList.open();
    tabList.keepOpen(() => workspace.reorder(tab, index));
    const views = workspace.where(sizeOfGrid());
    const view = views.find((candidate) => candidate.id === open?.paneId);
    if (view) tabList.refresh(itemsOf(view), arrangementKey(views));
  };

  const drags = mountDrag(grid, workspace, {
    hold,
    drawHold,
    reorder,
    closeList: () => tabList.close(),
    began: (moving) => { if (moving.kind === 'closed') trail.fade(true); },
    ended: (moving, landed) => {
      if (moving.kind !== 'closed') return;
      trail.fade(false);
      if (!landed) return;
      trail.close();
      focusTab(moving.tab);
    },
    size: sizeOfGrid,
    boxes,
    nameOf: (moving) => {
      if (moving.kind === 'closed') return trail.entries().find((entry) => entry.tab === moving.tab)?.label ?? '';
      if (moving.kind === 'new') return labelOf(moving.spec);
      const views = workspace.where(sizeOfGrid());
      const tab = moving.kind === 'tab'
        ? views.flatMap((view) => view.tabs).find((candidate) => candidate.id === moving.tab)
        : frontOf(views.find((view) => view.id === moving.pane));
      return tab ? labelOf(tab) : '';
    },
    show,
    layouts: drawLayouts,
    freeze,
    settle: (moving) => {
      if (moving.kind === 'tab') { flushSpot(moving.tab); return; }
      if (moving.kind !== 'pane') return;
      flushPane(flushSpot, workspace.where(sizeOfGrid()).find((view) => view.id === moving.pane));
    },
    redraw: () => render(),
    strip: {
      element: strip,
      side: () => settings.stripSide,
      show: (side) => placeStrip(side),
      keep: (side) => { settings.stripSide = side; keepSettings(); },
    },
  });

  // the list listens after the drag, so an Esc that takes a drag back is seen by the drag first
  tabList.mount();
  trail.mount();
  question.mount();
  // ---- the keys and the command lines (F25, F27): one code path, lines.ts ----

  const showTheme = () => {
    const attr = themeAttr(settings.theme);
    if (attr) document.documentElement.dataset.theme = attr;
    else delete document.documentElement.dataset.theme;
  };
  showTheme();
  placeStrip(settings.stripSide);
  const host: LineHost = {
    workspace,
    size: sizeOfGrid,
    label: labelOf,
    flush: flushSpot,
    theme: () => settings.theme,
    setTheme: (theme) => { settings.theme = theme; showTheme(); keepSettings(); },
    strip: () => ({ side: settings.stripSide, hidden: settings.stripHidden }),
    setStrip: ({ side, hidden }) => {
      settings.stripSide = side;
      settings.stripHidden = hidden;
      placeStrip(side);
      keepSettings();
    },
  };
  /** Keyboard focus goes with the tint: to the front tab of the focused pane. */
  const focusFront = () => {
    const front = frontIn((view) => view.focused);
    const content = front && contentEls.get(front.id)?.content;
    if (!content) return;
    // marked, because a browser draws no ring of its own for a key held with Ctrl or Alt after a click, and it must be seen (F25)
    content.dataset.keyed = '';
    content.focus({ preventScroll: true });
  };
  // a click is the pointer's again: a tab clicked back into later has no ring
  document.addEventListener('pointerdown', () => {
    for (const marked of grid.querySelectorAll('[data-keyed]')) marked.removeAttribute('data-keyed');
  }, true);
  /** Whatever is open over the panes, as a key closes it before it acts: it would show the arrangement as it was. */
  const closeLayers = () => {
    closeMenu();
    closeStripMenu();
    closeSend();
    tabList.close();
    question.close();
    trail.close();
  };
  // `wb do <line>`, from the desktop app (api.ts): a line can arrive with the pointer still down, so a drag is taken back first
  onDo(async (line) => {
    drags.cancel();
    const reply = runLine(host, line);
    if (!reply.ok) return reply;
    if (reply.moved) {
      closeLayers();
      focusFront();
    }
    return { ok: true, said: reply.said };
  });

  // last, so an Esc that a drag, a menu, the list, the picture or the question took (they say so with preventDefault) is not also an end to full screen
  document.addEventListener('keydown', (e) => {
    const line = keyLine(e);
    if (line) {
      // several of these are the browser's own keys too (close the tab, go back a page)
      e.preventDefault();
      runLine(host, line);
      focusFront();
    } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') toggleFull(frontIn((view) => view.focused));
    else if (e.key === 'Escape' && !e.defaultPrevented) leaveFull();
  });

  workspace.subscribe(render);
  new ResizeObserver(render).observe(grid);
  render();
}
