// The shell's window: draws the workspace and redraws only what changed. One element per pane and one per tab, each made
// once; a tab that is not in front stays alive and hidden, so switching is instant and every tab keeps its own spot.
// Every write to the page is guarded by the value last written: setting a class or a style to what it already is still
// counts as a change to anything watching, and a pane the person did not touch must see none.
import type { App, OpenRequest } from './content';
import type { PaneId, PaneView, TabId, TabView, Workspace } from './workspace';

interface ChipEls { el: HTMLElement; name: HTMLButtonElement; label: string; front: boolean; closable: boolean }
interface PaneEls {
  el: HTMLElement;
  chips: HTMLElement;
  back: HTMLButtonElement;
  stage: HTMLElement;
  chipEls: Map<TabId, ChipEls>;
  rect: string;
  focused: boolean;
  backKey: string;
}
interface ContentEls { el: HTMLElement; front: boolean }

const GRIP = '<svg viewBox="0 0 12 16" aria-hidden="true"><circle cx="3.5" cy="3" r="1.4"/><circle cx="8.5" cy="3" r="1.4"/><circle cx="3.5" cy="8" r="1.4"/><circle cx="8.5" cy="8" r="1.4"/><circle cx="3.5" cy="13" r="1.4"/><circle cx="8.5" cy="13" r="1.4"/></svg>';
const icon = (inner: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`;
const CAME_FROM = icon('<path d="M17 17 7 7M7 15V7h8"/>');
const CLOSE = icon('<path d="M7 7l10 10M17 7 7 17"/>');
const PLUS = icon('<path d="M12 5v14M5 12h14"/>');

function make<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, attrs: Record<string, string> = {}): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = className;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}

export function mountWindow(root: HTMLElement, apps: App[], ws: Workspace): void {
  const byId = new Map(apps.map((a) => [a.id, a]));
  const panes = new Map<PaneId, PaneEls>();
  const contents = new Map<TabId, ContentEls>();

  const strip = make('nav', 'strip', { 'aria-label': 'Apps' });
  const grid = make('div', 'grid');
  root.append(strip, grid);

  const labelOf = (t: { app: string; place: string }) => byId.get(t.app)?.label(t.place) ?? t.place;

  const open = (from: TabId, r: OpenRequest) => {
    const spec = { app: r.app, place: r.place };
    if (r.where === 'beside') ws.openBeside(from, spec);
    else ws.openAfter(from, spec);
  };

  // The strip

  let menu: HTMLElement | null = null;
  const closeMenu = () => { menu?.remove(); menu = null; };
  const showMenu = (app: App, x: number, y: number) => {
    closeMenu();
    const m = make('div', 'menu', { role: 'menu' });
    const item = make('button', 'menu-item', { role: 'menuitem', type: 'button' });
    item.innerHTML = `${PLUS}<span>New one</span>`;
    item.addEventListener('click', () => { closeMenu(); ws.openNewFromStrip({ app: app.id, place: app.home }); });
    m.append(item);
    root.append(m);
    m.style.left = `${Math.max(0, Math.min(x, root.clientWidth - m.offsetWidth))}px`;
    m.style.top = `${Math.max(0, Math.min(y, root.clientHeight - m.offsetHeight))}px`;
    menu = m;
    item.focus();
  };
  for (const app of apps.filter((a) => a.inStrip)) {
    const b = make('button', 'app', { type: 'button', 'aria-label': app.name, title: app.name, 'data-app': app.id });
    b.innerHTML = icon(app.icon);
    b.addEventListener('click', () => ws.openFromStrip({ app: app.id, place: app.home }));
    b.addEventListener('contextmenu', (e) => { e.preventDefault(); showMenu(app, e.clientX, e.clientY); });
    strip.append(b);
  }
  document.addEventListener('pointerdown', (e) => { if (menu && !(e.target instanceof Node && menu.contains(e.target))) closeMenu(); }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu) { closeMenu(); return; }
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 't') { e.preventDefault(); ws.reopen(); }
  });

  // The grid

  grid.addEventListener('pointerdown', (e) => {
    const pane = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-pane]') : null;
    if (pane) ws.focus(Number(pane.dataset.pane));
  }, true);
  grid.addEventListener('click', (e) => {
    const hit = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-front],[data-close],[data-back]') : null;
    if (!hit) return;
    if (hit.dataset.front) ws.front(Number(hit.dataset.front));
    else if (hit.dataset.back) ws.front(Number(hit.dataset.back));
    else if (hit.dataset.close) {
      const id = Number(hit.dataset.close);
      // the scroll event for the last movement may not have arrived yet
      const c = contents.get(id);
      if (c) ws.setSpot(id, c.el.scrollTop);
      ws.close(id);
    }
  });

  const makePane = (v: PaneView): PaneEls => {
    const el = make('section', 'pane', { 'data-pane': String(v.id) });
    const row = make('div', 'row');
    const grip = make('span', 'grip');
    grip.innerHTML = GRIP;
    const chips = make('div', 'chips', { role: 'tablist' });
    const back = make('button', 'ib', { type: 'button' });
    back.innerHTML = CAME_FROM;
    back.hidden = true;
    row.append(grip, chips, back);
    const stage = make('div', 'stage');
    el.append(row, stage);
    grid.append(el);
    return { el, chips, back, stage, chipEls: new Map(), rect: '', focused: false, backKey: '' };
  };

  const makeChip = (t: TabView): ChipEls => {
    const el = make('span', 'chip');
    const name = make('button', 'chip-name', { type: 'button', role: 'tab', 'data-front': String(t.id) });
    el.append(name);
    return { el, name, label: '', front: false, closable: false };
  };

  const makeContent = (t: TabView, pane: PaneEls): ContentEls => {
    const el = make('div', 'tab-content', { 'data-tab': String(t.id), 'data-app': t.app, 'data-place': t.place });
    const app = byId.get(t.app);
    if (app) app.draw(t.place, el, { open: (r) => open(t.id, r) });
    el.addEventListener('scroll', () => ws.setSpot(t.id, el.scrollTop), { passive: true });
    pane.stage.append(el);
    if (t.spot) el.scrollTop = t.spot;
    return { el, front: false };
  };

  const render = () => {
    const views = ws.where({ width: grid.clientWidth, height: grid.clientHeight });
    const labels = new Map<TabId, string>();
    const liveTabs = new Set<TabId>();
    for (const v of views) for (const t of v.tabs) { labels.set(t.id, labelOf(t)); liveTabs.add(t.id); }

    for (const [id, c] of contents) if (!liveTabs.has(id)) { c.el.remove(); contents.delete(id); }
    const livePanes = new Set(views.map((v) => v.id));
    for (const [id, p] of panes) if (!livePanes.has(id)) { p.el.remove(); panes.delete(id); }

    for (const v of views) {
      let p = panes.get(v.id);
      if (!p) { p = makePane(v); panes.set(v.id, p); }

      const rect = `left:${v.rect.x}px;top:${v.rect.y}px;width:${v.rect.width}px;height:${v.rect.height}px`;
      if (p.rect !== rect) { p.el.style.cssText = rect; p.rect = rect; }
      if (p.focused !== v.focused) { p.el.classList.toggle('focus', v.focused); p.focused = v.focused; }

      // Chips show only when the pane holds more than one tab.
      const wanted = v.tabs.length > 1 ? v.tabs : [];
      const wantedIds = new Set(wanted.map((t) => t.id));
      for (const [id, c] of p.chipEls) if (!wantedIds.has(id)) { c.el.remove(); p.chipEls.delete(id); }
      wanted.forEach((t, i) => {
        let c = p.chipEls.get(t.id);
        if (!c) { c = makeChip(t); p.chipEls.set(t.id, c); }
        const label = labels.get(t.id) ?? '';
        if (c.label !== label) { c.name.textContent = label; c.label = label; }
        if (c.front !== t.front) { c.el.classList.toggle('front', t.front); c.name.setAttribute('aria-selected', String(t.front)); c.front = t.front; }
        if (c.closable !== t.closable) {
          c.closable = t.closable;
          c.el.querySelector('.chip-x')?.remove();
          if (t.closable) {
            const x = make('button', 'chip-x', { type: 'button', 'aria-label': `Close ${label}`, 'data-close': String(t.id) });
            x.innerHTML = CLOSE;
            c.el.append(x);
          }
        }
        if (p.chips.children[i] !== c.el) p.chips.insertBefore(c.el, p.chips.children[i] ?? null);
      });

      // ↖ goes back to the tab the one in front came from.
      const front = v.tabs.find((t) => t.front);
      const from = front?.cameFrom ?? null;
      const backKey = from === null ? '' : `${from}:${labels.get(from) ?? ''}`;
      if (p.backKey !== backKey) {
        p.backKey = backKey;
        p.back.hidden = from === null;
        if (from === null) { p.back.removeAttribute('data-back'); p.back.removeAttribute('aria-label'); p.back.removeAttribute('title'); }
        else {
          const name = `Came from ${labels.get(from) ?? ''}`;
          p.back.dataset.back = String(from);
          p.back.setAttribute('aria-label', name);
          p.back.title = name;
        }
      }

      for (const t of v.tabs) {
        let c = contents.get(t.id);
        if (!c) { c = makeContent(t, p); contents.set(t.id, c); }
        if (c.front !== t.front) { c.el.classList.toggle('front', t.front); c.front = t.front; }
      }
    }
  };

  ws.subscribe(render);
  new ResizeObserver(render).observe(grid);
  render();
}
