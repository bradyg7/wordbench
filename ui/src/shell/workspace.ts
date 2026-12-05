// The workspace: where every pane and tab is, and nothing about drawing it (design/features/frame, seam "The workspace").
// Plain TypeScript with erasable syntax only, so the unit tests run it with `node --experimental-strip-types`.

export type PaneId = number;
export type TabId = number;
export type Side = 'left' | 'right' | 'top' | 'bottom';

export const APP_IDS = ['reader', 'notes', 'entry'] as const;
export type AppId = (typeof APP_IDS)[number];

/** The app that must always have one tab open: the last reader cannot be closed (the frame's "The answer"). */
export const READER: AppId = 'reader';

/** What to open: an app and a place the app understands; the workspace never looks inside a place. */
export interface Spec {
  app: AppId;
  place: string;
  /** Where the new tab starts scrolled to, when it opens a step of another tab; the top when absent. */
  spot?: number;
}
/** One step of a tab: a place and the scroll spot it was left at. */
export interface Step { place: string; spot: number }
export interface Size { width: number; height: number }
export interface Rect { x: number; y: number; width: number; height: number }

export interface TabView {
  id: TabId;
  app: AppId;
  place: string;
  /** The scroll spot the tab was last left at. */
  spot: number;
  /** The tab it came from, only while that tab is still open (the row's ↖). */
  cameFrom: TabId | null;
  /** The step ← goes to, null when there is none (the row shows ← only then). */
  back: Step | null;
  /** The step → goes to, null when there is none. */
  forward: Step | null;
  front: boolean;
  closable: boolean;
}

export interface PaneView {
  id: PaneId;
  rect: Rect;
  tabs: TabView[];
  focused: boolean;
}

export interface Workspace {
  /** A new tab in the pane beside the one holding `origin`: made once, then reused (F1, F2). */
  openBeside(origin: TabId, spec: Spec): TabId;
  /** A new tab in the same pane, just after `origin`, in front (F3). */
  openAfter(origin: TabId, spec: Spec): TabId;
  /** A new tab in a new pane right of the one holding `origin`, always a new pane (F5's "New pane"). */
  openInNewPane(origin: TabId, spec: Spec): TabId;
  /** The app's most recently fronted tab to the front where it is, or a new pane beside the focused one (F6). */
  openFromStrip(spec: Spec): TabId;
  /** Always another one, in a new pane beside the focused one (F6's "New one"). */
  openNewFromStrip(spec: Spec): TabId;
  /** Brings a tab to the front of its pane and focuses the pane (F22). */
  front(tab: TabId): void;
  focus(pane: PaneId): void;
  /**
   * Goes to another place of the tab's own app, in place (F4): the spot the tab is at becomes a step to come back to,
   * the steps ahead are dropped, and the new place starts at the top. False when the tab is not open or is already
   * there.
   */
  go(tab: TabId, place: string): boolean;
  /** ← to the step before, at its exact spot; false when there is none. */
  back(tab: TabId): boolean;
  /** → to the step after, at its exact spot; false when there is none. */
  forward(tab: TabId): boolean;
  /** Remembers where a tab is scrolled to. Changes nothing the person sees, so it tells nobody. */
  setSpot(tab: TabId, spot: number): void;
  /** False when the tab is the last reader. */
  close(tab: TabId): boolean;
  /** The most recently closed tab, back where it was and in front; null when none was closed (F16). */
  reopen(): TabId | null;
  /** Where each pane is, for a window of this size, with its tabs. */
  where(size: Size): PaneView[];
  /** Called after any command that changes what `where` answers. */
  subscribe(listener: () => void): () => void;
}

interface Leaf { kind: 'pane'; id: PaneId }
interface Split { kind: 'split'; dir: 'row' | 'column'; children: Node[]; weights: number[] }
type Node = Leaf | Split;

interface Tab {
  id: TabId;
  app: AppId;
  place: string;
  spot: number;
  cameFrom: TabId | null;
  touched: number;
  /** Steps before this place, nearest last, and steps after it, nearest last; they stay with the tab through close and reopen. */
  before: Step[];
  after: Step[];
}
interface Pane { id: PaneId; tabs: TabId[]; front: TabId }
interface Closed {
  tab: Tab;
  pane: PaneId;
  index: number;
  /** Set when closing this tab removed its pane: who its neighbour was and on which side of it the pane sat. */
  gone: { neighbour: PaneId; side: Side } | null;
}

const HAIRLINE = 1;

const firstLeaf = (n: Node): PaneId => (n.kind === 'pane' ? n.id : firstLeaf(n.children[0]));
const lastLeaf = (n: Node): PaneId => (n.kind === 'pane' ? n.id : lastLeaf(n.children[n.children.length - 1]));

/** One child in a split with the same direction as its parent is the parent's own child; a split of one is its child. */
function tidy(n: Node): Node {
  if (n.kind === 'pane') return n;
  const children: Node[] = [];
  const weights: number[] = [];
  n.children.forEach((c, i) => {
    const t = tidy(c);
    if (t.kind === 'split' && t.dir === n.dir) {
      const total = t.weights.reduce((a, b) => a + b, 0);
      t.children.forEach((g, k) => { children.push(g); weights.push((n.weights[i] * t.weights[k]) / total); });
    } else {
      children.push(t);
      weights.push(n.weights[i]);
    }
  });
  return children.length === 1 ? children[0] : { kind: 'split', dir: n.dir, children, weights };
}

function layout(n: Node, rect: Rect, out: Map<PaneId, Rect>): void {
  if (n.kind === 'pane') { out.set(n.id, rect); return; }
  const row = n.dir === 'row';
  const total = n.weights.reduce((a, b) => a + b, 0);
  const room = (row ? rect.width : rect.height) - HAIRLINE * (n.children.length - 1);
  let used = 0;
  let acc = 0;
  n.children.forEach((c, i) => {
    acc += n.weights[i];
    const end = i === n.children.length - 1 ? room : Math.round((room * acc) / total);
    const size = end - used;
    layout(c, row
      ? { x: rect.x + used + HAIRLINE * i, y: rect.y, width: size, height: rect.height }
      : { x: rect.x, y: rect.y + used + HAIRLINE * i, width: rect.width, height: size }, out);
    used = end;
  });
}

export function createWorkspace(first: Spec): Workspace {
  let nextTab = 1;
  let nextPane = 1;
  let clock = 0;
  const tabs = new Map<TabId, Tab>();
  const panes = new Map<PaneId, Pane>();
  /** The pane made beside a source pane, so every later word from that source goes to the same one. */
  const beside = new Map<PaneId, PaneId>();
  const closed: Closed[] = [];
  const listeners = new Set<() => void>();
  let root: Node;
  let focused: PaneId;

  const emit = () => { for (const l of [...listeners]) l(); };

  const makeTab = (spec: Spec, cameFrom: TabId | null): Tab => {
    const t: Tab = { id: nextTab++, app: spec.app, place: spec.place, spot: spec.spot ?? 0, cameFrom, touched: ++clock, before: [], after: [] };
    tabs.set(t.id, t);
    return t;
  };
  const paneOf = (tab: TabId): Pane | undefined => {
    for (const p of panes.values()) if (p.tabs.includes(tab)) return p;
    return undefined;
  };
  const parentOf = (id: PaneId): { parent: Split; index: number } | null => {
    const walk = (n: Node): { parent: Split; index: number } | null => {
      if (n.kind === 'pane') return null;
      for (let i = 0; i < n.children.length; i++) {
        const c = n.children[i];
        if (c.kind === 'pane' && c.id === id) return { parent: n, index: i };
        const deeper = walk(c);
        if (deeper) return deeper;
      }
      return null;
    };
    return walk(root);
  };
  const readers = () => [...tabs.values()].filter((t) => t.app === READER && paneOf(t.id)).length;

  /** A new pane next to `target`, holding `tab`, with `id` when a closed pane is being brought back. */
  const split = (target: PaneId, side: Side, tab: TabId, id?: PaneId): Pane => {
    const pane: Pane = { id: id ?? nextPane++, tabs: [tab], front: tab };
    panes.set(pane.id, pane);
    const dir = side === 'left' || side === 'right' ? 'row' : 'column';
    const before = side === 'left' || side === 'top';
    const leaf: Leaf = { kind: 'pane', id: pane.id };
    const at = parentOf(target);
    if (at && at.parent.dir === dir) {
      const w = at.parent.weights[at.index] / 2;
      at.parent.weights[at.index] = w;
      at.parent.children.splice(at.index + (before ? 0 : 1), 0, leaf);
      at.parent.weights.splice(at.index + (before ? 0 : 1), 0, w);
    } else {
      const old: Leaf = { kind: 'pane', id: target };
      const node: Split = { kind: 'split', dir, children: before ? [leaf, old] : [old, leaf], weights: [1, 1] };
      if (at) at.parent.children[at.index] = node;
      else root = node;
    }
    return pane;
  };

  const removePane = (id: PaneId): { neighbour: PaneId; side: Side } => {
    const at = parentOf(id);
    if (!at) throw new Error('the only pane cannot be removed');
    const { parent, index } = at;
    const row = parent.dir === 'row';
    const takes = index > 0 ? index - 1 : 1;
    const out = index > 0
      ? { neighbour: lastLeaf(parent.children[index - 1]), side: (row ? 'right' : 'bottom') as Side }
      : { neighbour: firstLeaf(parent.children[1]), side: (row ? 'left' : 'top') as Side };
    parent.weights[takes] += parent.weights[index];
    parent.children.splice(index, 1);
    parent.weights.splice(index, 1);
    root = tidy(root);
    panes.delete(id);
    for (const [source, target] of [...beside]) if (source === id || target === id) beside.delete(source);
    return out;
  };

  const add = (pane: Pane, tab: Tab, index: number) => {
    pane.tabs.splice(index, 0, tab.id);
    pane.front = tab.id;
    tab.touched = ++clock;
    focused = pane.id;
  };

  /** ← and → are one move in two directions: the nearest step on one side becomes the place, and the place becomes the nearest step on the other. */
  const step = (tab: TabId, from: 'before' | 'after', to: 'before' | 'after'): boolean => {
    const t = tabs.get(tab);
    const next = t && paneOf(tab) ? t[from].pop() : undefined;
    if (!t || !next) return false;
    t[to].push({ place: t.place, spot: t.spot });
    t.place = next.place;
    t.spot = next.spot;
    emit();
    return true;
  };

  const first0 = makeTab(first, null);
  const pane0: Pane = { id: nextPane++, tabs: [first0.id], front: first0.id };
  panes.set(pane0.id, pane0);
  root = { kind: 'pane', id: pane0.id };
  focused = pane0.id;

  const api: Workspace = {
    openBeside(origin, spec) {
      const src = paneOf(origin);
      if (!src) throw new Error(`tab ${origin} is not open`);
      const tab = makeTab(spec, origin);
      const known = beside.get(src.id);
      const target = known === undefined ? undefined : panes.get(known);
      if (target) add(target, tab, target.tabs.length);
      else {
        const made = split(src.id, 'right', tab.id);
        beside.set(src.id, made.id);
        focused = made.id;
      }
      emit();
      return tab.id;
    },
    openAfter(origin, spec) {
      const src = paneOf(origin);
      if (!src) throw new Error(`tab ${origin} is not open`);
      const tab = makeTab(spec, origin);
      add(src, tab, src.tabs.indexOf(origin) + 1);
      emit();
      return tab.id;
    },
    openInNewPane(origin, spec) {
      const src = paneOf(origin);
      if (!src) throw new Error(`tab ${origin} is not open`);
      const tab = makeTab(spec, origin);
      focused = split(src.id, 'right', tab.id).id;
      emit();
      return tab.id;
    },
    openFromStrip(spec) {
      let best: Tab | undefined;
      for (const t of tabs.values()) if (t.app === spec.app && paneOf(t.id) && (!best || t.touched > best.touched)) best = t;
      if (best) { api.front(best.id); return best.id; }
      return api.openNewFromStrip(spec);
    },
    openNewFromStrip(spec) {
      const tab = makeTab(spec, null);
      focused = split(focused, 'right', tab.id).id;
      emit();
      return tab.id;
    },
    front(tab) {
      const pane = paneOf(tab);
      if (!pane) return;
      const changed = pane.front !== tab || focused !== pane.id;
      pane.front = tab;
      focused = pane.id;
      tabs.get(tab)!.touched = ++clock;
      if (changed) emit();
    },
    focus(id) {
      if (!panes.has(id) || focused === id) return;
      focused = id;
      emit();
    },
    go(tab, place) {
      const t = tabs.get(tab);
      if (!t || !paneOf(tab) || t.place === place) return false;
      t.before.push({ place: t.place, spot: t.spot });
      t.after = [];
      t.place = place;
      t.spot = 0;
      emit();
      return true;
    },
    back: (tab) => step(tab, 'before', 'after'),
    forward: (tab) => step(tab, 'after', 'before'),
    setSpot(tab, spot) {
      const t = tabs.get(tab);
      if (t) t.spot = spot;
    },
    close(tab) {
      const t = tabs.get(tab);
      const pane = paneOf(tab);
      if (!t || !pane) return false;
      if (t.app === READER && readers() === 1) return false;
      const index = pane.tabs.indexOf(tab);
      pane.tabs.splice(index, 1);
      let gone: Closed['gone'] = null;
      if (pane.tabs.length === 0) {
        gone = removePane(pane.id);
        if (focused === pane.id) focused = gone.neighbour;
      } else if (pane.front === tab) {
        pane.front = pane.tabs[Math.min(index, pane.tabs.length - 1)];
      }
      closed.push({ tab: t, pane: pane.id, index, gone });
      emit();
      return true;
    },
    reopen() {
      const c = closed.pop();
      if (!c) return null;
      const live = panes.get(c.pane);
      if (live) add(live, c.tab, Math.min(c.index, live.tabs.length));
      else {
        const next = c.gone && panes.has(c.gone.neighbour) ? c.gone : { neighbour: focused, side: 'right' as Side };
        focused = split(next.neighbour, next.side, c.tab.id, c.pane).id;
        c.tab.touched = ++clock;
      }
      emit();
      return c.tab.id;
    },
    where(size) {
      const rects = new Map<PaneId, Rect>();
      layout(root, { x: 0, y: 0, width: size.width, height: size.height }, rects);
      const lastReader = readers() === 1;
      const out: PaneView[] = [];
      const walk = (n: Node) => {
        if (n.kind === 'split') { n.children.forEach(walk); return; }
        const pane = panes.get(n.id)!;
        out.push({
          id: pane.id,
          rect: rects.get(pane.id)!,
          focused: pane.id === focused,
          tabs: pane.tabs.map((id) => {
            const t = tabs.get(id)!;
            return {
              id, app: t.app, place: t.place, spot: t.spot,
              cameFrom: t.cameFrom !== null && paneOf(t.cameFrom) ? t.cameFrom : null,
              back: t.before.length ? { ...t.before[t.before.length - 1] } : null,
              forward: t.after.length ? { ...t.after[t.after.length - 1] } : null,
              front: id === pane.front,
              closable: !(t.app === READER && lastReader),
            };
          }),
        });
      };
      walk(root);
      return out;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
  return api;
}
