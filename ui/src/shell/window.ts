// The shell's window: draws the workspace and redraws only what changed. One element per pane and one per tab, each made
// once; a tab that is not in front stays alive and hidden, so switching is instant and every tab keeps its own spot.
// Every write to the page is guarded by the value last written: setting a class or a style to what it already is still
// counts as a change to anything watching, and a pane the person did not touch must see none.
import type { App, OpenRequest } from './content';
import { make } from './dom';
import { mountDrag } from './drag';
import type { HoldKind, HoldSetup, LayoutsView } from './drag';
import { sameDrop } from './drop';
import type { PaneBox } from './drop';
import { BACK, CAME_FROM, CLOSE, FORWARD, GRIP, SEND_TO } from './icons';
import { showMenu } from './menu';
import { menuItems } from './menuplan';
import type { Choice } from './menuplan';
import { closeSend, openSendIcon, showSend } from './sendto';
import { sendPicture } from './sendplan';
import { mountStrip } from './strip';
import { closeList, listCount, listElement, listPane, refreshList, showList, takeCountSwallow } from './tablist';
import type { ListItem } from './tablist';
import { READER } from './workspace';
import type { AppId, Drop, LayoutDrop, Moving, PaneId, PaneView, Preview, Rect, Spec, TabId, TabView, Workspace } from './workspace';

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
  stage: HTMLElement;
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

export function mountWindow(root: HTMLElement, apps: App[], workspace: Workspace): void {
  const appById = new Map(apps.map((app) => [app.id, app]));
  const paneEls = new Map<PaneId, PaneEls>();
  const contentEls = new Map<TabId, ContentEls>();
  const lineEls = new Map<string, LineEls>();
  /** Each row's chips element back to its pane, for the observer that watches whether the chips fit. */
  const byChips = new WeakMap<Element, PaneEls>();
  // asked a frame later: showing or hiding the count resizes the chips, which a watcher must not do while it is being told
  const crowdWatch = new ResizeObserver((entries) => {
    for (const entry of entries) { const drawn = byChips.get(entry.target); if (drawn) requestAnimationFrame(() => { if (drawn.pane.isConnected) checkCrowded(drawn); }); }
  });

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
    frontOf(workspace.where(sizeOfGrid()).find((view) => view.id === Number(pane.dataset.pane)));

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
    const panes = views.map((view) => ({ id: view.id, rect: view.rect, label: labelOf(frontOf(view)!) }));
    showSend({
      icon, picture: sendPicture(size, panes, id, joins),
      onPick: (drop) => {
        // the spots are read before the window redraws what moves, as a drag does
        for (const tab of views.find((view) => view.id === id)?.tabs ?? []) flushSpot(tab.id);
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
    const hit = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-front],[data-close],[data-back],[data-step],[data-send],[data-count],[data-item]') : null;
    if (!hit) return;
    if (hit.dataset.send) toggleSend(hit as HTMLButtonElement, Number(hit.dataset.send));
    else if (hit.dataset.count) toggleList(hit as HTMLButtonElement, Number(hit.dataset.count));
    else if (hit.dataset.item) pickFromList(Number(hit.dataset.item));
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
  const arrangementKey = (views: PaneView[]) => views.map((view) => `${view.id}@${rectCss(view.rect)}:${view.tabs.map((tab) => tab.id).join()}`).join('|');
  let listKey = '';
  /** A reorder in the list itself is not a change that closes it. */
  let reorderingList = false;

  const itemsOf = (view: PaneView): ListItem[] => view.tabs.map((tab) => ({ id: tab.id, label: labelOf(tab), front: tab.front }));

  const toggleList = (count: HTMLButtonElement, id: PaneId) => {
    // a press on the count closed the list already, and the click that follows it must not open it again
    if (takeCountSwallow()) return;
    if (listCount() === count) { closeList(); return; }
    const views = workspace.where(sizeOfGrid());
    const view = views.find((candidate) => candidate.id === id);
    const drawn = paneEls.get(id);
    if (!view || !drawn || view.tabs.length < 2) return;
    listKey = arrangementKey(views);
    showList({ pane: drawn.pane, row: drawn.row, count, items: itemsOf(view) });
  };

  /** A tab picked in the list comes to the front as a chip click does, its chip in view, the list closed and the focus on the tab. */
  const pickFromList = (tab: TabId) => {
    closeList();
    workspace.front(tab);
    for (const drawn of paneEls.values()) { const chip = drawn.chipEls.get(tab); if (chip) revealChip(drawn, chip); }
    focusTab(tab);
  };

  /** The list follows the arrangement: it closes when a pane goes, moves, resizes, or holds other tabs, except for its own reorder. */
  const syncList = (views: PaneView[]) => {
    const pane = listPane();
    if (!pane) return;
    const id = Number(pane.dataset.pane);
    if (!pane.isConnected || !views.some((view) => view.id === id)) { closeList(); return; }
    if (reorderingList) return;
    if (arrangementKey(views) !== listKey) closeList();
  };

  // ---- the row's count: shown only while the chips do not all fit (Q40) ----

  /** Scrolls the chip sideways into view inside its row, and nothing else. */
  const revealChip = (inPane: PaneEls, chip: ChipEls) => {
    const row = inPane.chips.getBoundingClientRect();
    const box = chip.chip.getBoundingClientRect();
    if (box.width === 0) return;
    // a chip wider than the row (a narrow pane) shows its start rather than its end
    if (box.left < row.left) inPane.chips.scrollLeft += box.left - row.left;
    else if (box.right > row.right) inPane.chips.scrollLeft += Math.min(box.right - row.right, box.left - row.left);
  };
  const frontChip = (inPane: PaneEls) => [...inPane.chipEls.values()].find((chip) => chip.front);

  /**
   * Whether the chips fit is decided as if the count were not there (it takes room itself, and counting it would flip the
   * answer back and forth): they do not fit when they are wider than their box plus the room the count takes now.
   */
  const checkCrowded = (inPane: PaneEls) => {
    const shown = !inPane.count.hidden;
    const gap = parseFloat(getComputedStyle(inPane.row).columnGap) || 0;
    const room = inPane.chips.clientWidth + (shown ? inPane.count.offsetWidth + gap : 0);
    const crowded = inPane.chipEls.size > 0 && inPane.chips.scrollWidth > room;
    if (crowded === shown) return;
    inPane.count.hidden = !crowded;
    if (!crowded && listCount() === inPane.count) closeList();
    const front = frontChip(inPane);
    if (front) revealChip(inPane, front);
  };

  const drawCount = (inPane: PaneEls, view: PaneView) => {
    const key = String(view.tabs.length);
    if (inPane.countKey === key) return;
    inPane.countKey = key;
    inPane.count.textContent = `${view.tabs.length} \u25BE`;
    inPane.count.setAttribute('aria-label', `Every tab in this pane (${view.tabs.length})`);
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
    row.append(grip, chips, count, backButton, forwardButton, cameFromButton, sendButton);
    const stage = make('div', 'stage');
    pane.append(row, stage);
    grid.append(pane);
    const made: PaneEls = { pane, row, chips, count, countKey: '', cameFromButton, backButton, forwardButton, sendButton, sendShown: false, stage, chipEls: new Map(), rect: '', focused: false, cameFromKey: '', stepsKey: '' };
    byChips.set(chips, made);
    crowdWatch.observe(chips);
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
    appById.get(tab.app)?.draw(tab.place, content, { open: (request) => openFrom(tab.id, tab.app, request) });
    content.addEventListener('scroll', () => workspace.setSpot(tab.id, content.scrollTop), { passive: true });
    inPane.stage.append(content);
    if (tab.spot) content.scrollTop = tab.spot;
    return { content, place: tab.place, front: false };
  };

  const drawChips = (inPane: PaneEls, view: PaneView, labels: Map<TabId, string>) => {
    const wanted = view.tabs.length > 1 ? view.tabs : [];
    const wantedIds = new Set(wanted.map((tab) => tab.id));
    let changed = false;
    for (const [id, drawn] of inPane.chipEls) if (!wantedIds.has(id)) { drawn.chip.remove(); inPane.chipEls.delete(id); changed = true; }
    // whether the chips fit is asked again only when they changed (the observer watches the row's own width)
    let fronted: ChipEls | null = null;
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
        if (tab.front) fronted = drawn;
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
    drawCount(inPane, view);
    if (changed) checkCrowded(inPane);
    // the front tab's chip is in view whenever it comes to the front
    if (fronted) revealChip(inPane, fronted);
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
    const views = workspace.where(sizeOfGrid());
    const labels = new Map<TabId, string>();
    for (const view of views) for (const tab of view.tabs) labels.set(tab.id, labelOf(tab));
    const livePanes = new Set(views.map((view) => view.id));

    for (const [id, drawn] of contentEls) if (!labels.has(id)) { drawn.content.remove(); contentEls.delete(id); }
    for (const [id, drawn] of paneEls) if (!livePanes.has(id)) { crowdWatch.unobserve(drawn.chips); drawn.pane.remove(); paneEls.delete(id); }

    for (const view of views) {
      let drawn = paneEls.get(view.id);
      if (!drawn) { drawn = makePane(view); paneEls.set(view.id, drawn); }

      placePane(drawn, view.rect);
      if (drawn.focused !== view.focused) { drawn.pane.classList.toggle('focus', view.focused); drawn.focused = view.focused; }

      drawChips(drawn, view, labels);
      drawCameFrom(drawn, view, labels);
      drawSteps(drawn, view);
      // Send to shows only while there is another pane to send to (Q40: no pixel to chrome that does nothing)
      const canSend = views.length > 1;
      if (drawn.sendShown !== canSend) { drawn.sendButton.hidden = !canSend; drawn.sendShown = canSend; }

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
    }
    drawLines();
    syncList(views);
    if (views.length < 2 || !openSendIcon()?.isConnected) closeSend();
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
    } else if (moving) {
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

  /** The items being reordered, the element they sit in, and the slides last written to them. */
  let held: { els: HTMLElement[]; host: HTMLElement; axis: 'x' | 'y'; at: number; slid: number[] } | null = null;

  const hold = (kind: HoldKind, pane: PaneId, tab: TabId): HoldSetup | null => {
    const drawn = paneEls.get(pane);
    const host = kind === 'row' ? drawn?.chips : listElement();
    if (!drawn || !host) return null;
    const els = kind === 'row' ? [...host.children] as HTMLElement[] : [...host.querySelectorAll<HTMLElement>('.tab-item')];
    const heldEl = kind === 'row' ? drawn.chipEls.get(tab)?.chip : els.find((el) => el.dataset.item === String(tab));
    const at = heldEl ? els.indexOf(heldEl) : -1;
    if (at < 0 || els.length < 2) return null;
    const axis = kind === 'row' ? 'x' : 'y';
    const rects = els.map((el) => el.getBoundingClientRect());
    const items = rects.map((r) => (axis === 'x' ? { start: r.left, size: r.width } : { start: r.top, size: r.height }));
    // the held item stays among the items in view: between the first item's start and the last item's end, inside its box
    const box = host.getBoundingClientRect();
    const last = items[items.length - 1];
    const bounds = axis === 'x'
      ? { min: Math.max(items[0].start, box.left), max: Math.min(last.start + last.size, box.right) }
      : { min: Math.max(items[0].start, box.top), max: Math.min(last.start + last.size, box.bottom) };
    held = { els, host, axis, at, slid: els.map(() => 0) };
    return { container: kind === 'row' ? drawn.row : host, axis, items, held: at, bounds };
  };

  const drawHold = (state: { offset: number; slides: number[] } | null) => {
    if (!held) return;
    const now = held;
    const move = (el: HTMLElement, by: number) => { el.style.transform = by ? `translate${now.axis === 'x' ? 'X' : 'Y'}(${by}px)` : ''; };
    if (!state) {
      // everything goes back at once, with no slide: the class that gives the others their slide goes with it
      held = null;
      now.host.classList.remove('sliding');
      for (const el of now.els) { el.style.transform = ''; el.classList.remove('held'); }
      return;
    }
    now.host.classList.add('sliding');
    now.els[now.at].classList.add('held');
    move(now.els[now.at], state.offset);
    now.els.forEach((el, i) => {
      if (i === now.at || now.slid[i] === state.slides[i]) return;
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
    reorderingList = true;
    workspace.reorder(tab, index);
    reorderingList = false;
    const pane = listPane();
    const views = workspace.where(sizeOfGrid());
    const view = views.find((candidate) => pane && candidate.id === Number(pane.dataset.pane));
    listKey = arrangementKey(views);
    if (view) refreshList(itemsOf(view));
  };

  mountDrag(grid, workspace, {
    hold,
    drawHold,
    reorder,
    closeList: () => closeList(),
    size: sizeOfGrid,
    boxes,
    nameOf: (moving) => {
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
      for (const tab of workspace.where(sizeOfGrid()).find((view) => view.id === moving.pane)?.tabs ?? []) flushSpot(tab.id);
    },
    redraw: () => render(),
  });

  workspace.subscribe(render);
  new ResizeObserver(render).observe(grid);
  render();
}
