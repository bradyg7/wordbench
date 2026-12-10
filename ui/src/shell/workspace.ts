// The workspace: where every pane and tab is, and nothing about drawing it (design/features/frame, seam "The workspace").
// Plain TypeScript with erasable syntax only, so the unit tests run it with `node --experimental-strip-types`.

export type PaneId = number;
export type TabId = number;
export type Side = 'left' | 'right' | 'top' | 'bottom';

/** The apps: what the strip opens, what a link or a dragged list item may ask for. The trail is not one (see `TRAIL`). */
export const APP_IDS = ['reader', 'notes', 'entry', 'legend', 'settings'] as const;
/** The shell's own tab: the trail of closed tabs (F19). It has no places, is not in the strip, and no link or drag may open one. */
export const TRAIL = 'trail';
export type AppId = (typeof APP_IDS)[number] | typeof TRAIL;

/** The app that must always have one tab open: the last reader cannot be closed (the frame's "The answer"). */
export const READER: AppId = 'reader';
/** The pane of a move that comes from outside the grid (a closed entry, a list item): no pane is its own. */
export const NO_PANE: PaneId = -1;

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

/** The smallest a pane may be made by a drop or by resizing (F8, F13, Q34): its row and its text stay usable. */
export const MIN_PANE: Size = { width: 170, height: 120 };

/** The layouts a drag to the window's top edge offers (F9), in the order they are shown and by the words `layout` takes (Q55). */
export const LAYOUT_NAMES = ['halves', 'thirds', 'wide', 'stack', 'quarters'] as const;
export type LayoutName = (typeof LAYOUT_NAMES)[number];
/** A layout's columns: each one's share of the width, and how many boxes it holds one above the other. */
export interface LayoutShape { cols: number[]; rows: number[] }
export const LAYOUTS: Record<LayoutName, LayoutShape> = {
  halves: { cols: [1, 1], rows: [1, 1] },
  thirds: { cols: [1, 1, 1], rows: [1, 1, 1] },
  wide: { cols: [2, 1], rows: [1, 1] },
  stack: { cols: [1, 1], rows: [1, 2] },
  quarters: { cols: [1, 1], rows: [2, 2] },
};
/** How many boxes a layout has, counted column by column, top to bottom within a column. */
export const boxCount = (name: LayoutName): number => LAYOUTS[name].rows.reduce((a, b) => a + b, 0);

/**
 * What is being moved: a whole pane (with all its tabs), or one tab out of its pane; or something that is not in the grid
 * yet: a closed tab, dragged out of the trail (F18), or a new tab for an item of a list, opened where it lands with `from`
 * as its origin (F20).
 */
export type Moving =
  | { kind: 'pane'; pane: PaneId }
  | { kind: 'tab'; tab: TabId }
  | { kind: 'closed'; tab: TabId }
  | { kind: 'new'; spec: Spec; from: TabId };
/** One entry of the trail: a closed tab, by the app and place it was at. */
export interface ClosedEntry { tab: TabId; app: AppId; place: string }
/**
 * Where a move lands: between the chips of a pane's row, at the end of a pane's tabs (its body), as a new pane on one
 * side of a pane (its edge), or as a new column or row across the whole window.
 */
export type Drop =
  | { kind: 'row'; pane: PaneId; index: number }
  | { kind: 'body'; pane: PaneId }
  | { kind: 'edge'; pane: PaneId; side: Side }
  | { kind: 'window'; side: Side }
  | LayoutDrop;
/** One box of one layout (F9): the moved thing takes it and the other panes fill the rest. */
export interface LayoutDrop { kind: 'layout'; layout: LayoutName; box: number }
/** A drop that is a place beside or among panes (everything but a layout box, which rebuilds the arrangement). */
type Placed = Exclude<Drop, LayoutDrop>;
/** The space a move will land in: a pane of its own, or a spot among a pane's chips. */
export type Landing = { kind: 'pane'; pane: PaneId } | { kind: 'row'; pane: PaneId; index: number };
/** The arrangement as it would be after a drop, and where the moved thing lands in it. */
export interface Preview { panes: PaneView[]; landing: Landing }
/** The line between two neighbours: `axis` is the way it moves ('x' for a line between left and right). */
export interface Hairline { id: string; axis: 'x' | 'y'; rect: Rect }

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
  /** False for the pane that holds the last reader: it cannot be closed whole (F17), so its ✕ is not shown. */
  closable: boolean;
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
  /** The tab's app moved on by itself (content.ts, `moved`): the place changes and no step is added. */
  moved(tab: TabId, place: string): boolean;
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
  /** Every closed tab, newest first (the trail reads from the top); each by its app and place, which the window turns into the label. */
  closedList(): ClosedEntry[];
  /** A given closed tab back where it was, by the rules of `reopen`; null when that tab is not in the closed list (F18). */
  reopenTab(tab: TabId): TabId | null;
  /**
   * The trail as a tab (F19): just after the focused pane's front tab, in front; an open trail tab is brought to the front
   * where it is instead. Ends full screen.
   */
  openTrail(): TabId;
  /**
   * Closes a whole pane (F17), told once: every tab goes to the closed list, last to first, so `reopen` brings them back
   * first tab first, the first into a new pane where this one was. False when the pane is not open or holds the last
   * reader.
   */
  closePane(pane: PaneId): boolean;
  /**
   * Makes a tab fill the window (F15): it must be the front tab of its pane and there must be two panes or more. It is
   * a state of the workspace only; `where` answers the same during it as before and after. False when it did not start.
   */
  full(tab: TabId): boolean;
  /** Ends full screen, changing nothing else; false when there was none. */
  leaveFull(): boolean;
  /** The tab that fills the window, or null. Anything that opens a tab or changes the arrangement ends it first. */
  fullScreen(): TabId | null;
  /** Where each pane is, for a window of this size, with its tabs. */
  where(size: Size): PaneView[];
  /**
   * Moves a pane or a tab to a drop (F7, F10), or brings a closed tab or a new tab in at it (F18, F20). A split that would leave either part under the smallest pane joins the
   * pane's tabs at the end instead (F8); a window edge that would squeeze a pane below it does nothing. The moved tab is
   * in front and its pane focused; a pane left with no tabs is removed. False when nothing changed.
   */
  drop(moving: Moving, drop: Drop, size: Size): boolean;
  /**
   * Puts a tab at `index` among the other tabs of its pane (F11, F12), in front, its pane focused; nothing else changes.
   * Told once, and not at all when the order, the front tab and the focus are all as they were. False when the tab is not
   * open or is the only one in its pane.
   */
  reorder(tab: TabId, index: number): boolean;
  /** What `drop` would make, by the same code, changing nothing and telling nobody; null when it would change nothing. */
  preview(moving: Moving, drop: Drop, size: Size): Preview | null;
  /**
   * The layouts that may be offered for this move at this window size: those where, wherever the moved thing goes, no
   * pane is left under the smallest (F9). A dimmed layout offers no box, and dropping on it changes nothing.
   */
  layouts(moving: Moving, size: Size): LayoutName[];
  /** The window edges a move may be dropped on: those whose new row or column squeezes no pane below the smallest. */
  windowSides(moving: Moving, size: Size): Side[];
  /** The lines between panes, for a window of this size (F13). */
  hairlines(size: Size): Hairline[];
  /**
   * Moves a hairline so it sits at `to` (along its axis), never taking either side below the smallest pane, nor
   * smaller than it already is. False when it did not move.
   */
  resize(hairline: string, to: number, size: Size): boolean;
  /** Called after any command that changes what `where` answers. */
  subscribe(listener: () => void): () => void;
  /**
   * Everything the arrangement is made of, as plain data, copied: what a store keeps (F23). `createWorkspace(first, kept)`
   * made from it answers every query the same. Full screen is not in it: it is a moment (S6).
   */
  snapshot(): Arrangement;
}

export interface Leaf { kind: 'pane'; id: PaneId }
export interface Split { kind: 'split'; dir: 'row' | 'column'; children: Node[]; weights: number[] }
export type Node = Leaf | Split;

export interface Tab {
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
export interface Pane { id: PaneId; tabs: TabId[]; front: TabId }
export interface Closed {
  tab: Tab;
  pane: PaneId;
  index: number;
  /** Set when closing this tab removed its pane: who its neighbour was and on which side of it the pane sat. */
  gone: { neighbour: PaneId; side: Side } | null;
}

/**
 * The whole of the workspace's state as plain data. A store keeps it and `createWorkspace` is made again from it, so the two
 * must name the same things: anything the workspace holds that is missing here is lost on a restart (S8, F23).
 */
export interface Arrangement {
  root: Node;
  panes: Pane[];
  tabs: Tab[];
  focused: PaneId;
  beside: [PaneId, PaneId][];
  /** Oldest first, because reopening takes the last one. */
  closed: Closed[];
  nextTab: number;
  nextPane: number;
  clock: number;
}

const HAIRLINE = 1;

/** Every pane of an arrangement, in reading order: left to right, and top to bottom within a column. */
const leavesOf = (n: Node): PaneId[] => (n.kind === 'pane' ? [n.id] : n.children.flatMap(leavesOf));
const firstLeaf = (n: Node): PaneId => (n.kind === 'pane' ? n.id : firstLeaf(n.children[0]));
const lastLeaf = (n: Node): PaneId => (n.kind === 'pane' ? n.id : lastLeaf(n.children[n.children.length - 1]));

/** One child in a split with the same direction as its parent is the parent's own child; a split of one is its child. */
export function tidy(n: Node): Node {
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

/** Where each child of a split sits in the split's own rect, a hairline between each two. */
function childRects(n: Split, rect: Rect): Rect[] {
  const row = n.dir === 'row';
  const total = n.weights.reduce((a, b) => a + b, 0);
  const room = (row ? rect.width : rect.height) - HAIRLINE * (n.children.length - 1);
  let used = 0;
  let acc = 0;
  return n.children.map((_, i) => {
    acc += n.weights[i];
    const end = i === n.children.length - 1 ? room : Math.round((room * acc) / total);
    const size = end - used;
    const at = used + HAIRLINE * i;
    used = end;
    return row
      ? { x: rect.x + at, y: rect.y, width: size, height: rect.height }
      : { x: rect.x, y: rect.y + at, width: rect.width, height: size };
  });
}

function layout(n: Node, rect: Rect, out: Map<PaneId, Rect>): void {
  if (n.kind === 'pane') { out.set(n.id, rect); return; }
  childRects(n, rect).forEach((r, i) => layout(n.children[i], r, out));
}

/** The least width ('x') or height ('y') a node needs so none of its panes is under the smallest pane. */
function minAlong(n: Node, axis: 'x' | 'y'): number {
  if (n.kind === 'pane') return axis === 'x' ? MIN_PANE.width : MIN_PANE.height;
  const mins = n.children.map((c) => minAlong(c, axis));
  return (n.dir === 'row') === (axis === 'x') ? mins.reduce((a, b) => a + b, 0) + HAIRLINE * (mins.length - 1) : Math.max(...mins);
}

/** A hairline's id is the path to its split and the index of the child before it, so it stays the same until the arrangement changes. */
function hairlinesOf(n: Node, rect: Rect, path: number[], out: Hairline[]): void {
  if (n.kind === 'pane') return;
  const rects = childRects(n, rect);
  const row = n.dir === 'row';
  for (let i = 0; i < rects.length - 1; i++) {
    const r = rects[i];
    out.push({
      id: `${path.join('.')}/${i}`,
      axis: row ? 'x' : 'y',
      rect: row ? { x: r.x + r.width, y: rect.y, width: HAIRLINE, height: rect.height } : { x: rect.x, y: r.y + r.height, width: rect.width, height: HAIRLINE },
    });
  }
  n.children.forEach((c, i) => hairlinesOf(c, rects[i], [...path, i], out));
}

/** Whether a layout box names a layout that exists and a box it has. */
const validBox = (drop: LayoutDrop): boolean => !!LAYOUTS[drop.layout] && Number.isInteger(drop.box) && drop.box >= 0 && drop.box < boxCount(drop.layout);

/**
 * Which panes go in which box (Q33): the moved one in the box picked, the others in the remaining boxes in their reading
 * order, one each; any left over share the last box that is not the moved one's.
 */
function fillBoxes(layout: LayoutName, box: number, moved: PaneId, others: PaneId[]): PaneId[][] {
  const count = boxCount(layout);
  const boxes: PaneId[][] = Array.from({ length: count }, () => []);
  boxes[box].push(moved);
  let next = 0;
  for (let b = 0; b < count && next < others.length; b++) if (b !== box) boxes[b].push(others[next++]);
  boxes[box === count - 1 ? count - 2 : count - 1].push(...others.slice(next));
  return boxes;
}

/** The arrangement for panes in a layout's boxes: boxes left empty close up, a column's boxes share its height equally, the columns have the layout's shares. */
function boxesToTree(layout: LayoutName, boxes: PaneId[][]): Node {
  const shape = LAYOUTS[layout];
  const columns: Node[] = [];
  const shares: number[] = [];
  let at = 0;
  shape.cols.forEach((share, c) => {
    const mine = boxes.slice(at, at + shape.rows[c]).filter((box) => box.length);
    at += shape.rows[c];
    if (!mine.length) return;
    const stacked: Node[] = mine.map((box) => (box.length === 1
      ? { kind: 'pane', id: box[0] }
      : { kind: 'split', dir: 'column', children: box.map((id): Node => ({ kind: 'pane', id })), weights: box.map(() => 1) }));
    columns.push(stacked.length === 1 ? stacked[0] : { kind: 'split', dir: 'column', children: stacked, weights: stacked.map(() => 1) });
    shares.push(share);
  });
  return tidy(columns.length === 1 ? columns[0] : { kind: 'split', dir: 'row', children: columns, weights: shares });
}

const SIDES: Side[] = ['left', 'right', 'top', 'bottom'];

export function createWorkspace(first: Spec, kept?: Arrangement): Workspace {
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
  /** Whether a reader is open in some other pane, so closing this pane whole leaves the window its reader (F17). */
  const readerElsewhere = (id: PaneId) => [...tabs.values()].some((t) => {
    const at = paneOf(t.id);
    return t.app === READER && at !== undefined && at.id !== id;
  });
  /** The tab that fills the window; ended, without telling anybody, by whatever then tells them itself. */
  let fullTab: TabId | null = null;
  const endFull = (): boolean => {
    const was = fullTab !== null;
    fullTab = null;
    return was;
  };

  /** `pane` as a new pane next to `target`, taking half of it. */
  const insertPane = (target: PaneId, side: Side, pane: Pane): Pane => {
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

  /** A new pane next to `target`, holding `tab`, with `id` when a closed pane is being brought back. */
  const split = (target: PaneId, side: Side, tab: TabId, id?: PaneId): Pane => insertPane(target, side, { id: id ?? nextPane++, tabs: [tab], front: tab });

  /** `pane` as a new column or row across the whole window, taking an equal share with what is there. */
  const insertAtWindow = (side: Side, pane: Pane): void => {
    panes.set(pane.id, pane);
    const dir = side === 'left' || side === 'right' ? 'row' : 'column';
    const before = side === 'left' || side === 'top';
    const leaf: Leaf = { kind: 'pane', id: pane.id };
    if (root.kind === 'split' && root.dir === dir) {
      const share = root.weights.reduce((a, b) => a + b, 0) / root.children.length;
      const at = before ? 0 : root.children.length;
      root.children.splice(at, 0, leaf);
      root.weights.splice(at, 0, share);
    } else {
      root = { kind: 'split', dir, children: before ? [leaf, root] : [root, leaf], weights: [1, 1] };
    }
  };

  /** Takes a pane out of the arrangement, its neighbour taking the space, and keeps the pane itself. */
  const detach = (id: PaneId): { neighbour: PaneId; side: Side } => {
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
    return out;
  };

  /** A pane that is gone: the pane beside it, or that it was beside, is forgotten too. */
  const removePane = (id: PaneId): { neighbour: PaneId; side: Side } => {
    const out = detach(id);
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

  const rectsOf = (size: Size): Map<PaneId, Rect> => {
    const rects = new Map<PaneId, Rect>();
    layout(root, { x: 0, y: 0, width: size.width, height: size.height }, rects);
    return rects;
  };

  /** Saves everything a move can change; the returned function puts it all back (a preview, and trying a split, change nothing). */
  const snapshot = (): (() => void) => {
    const saved = {
      root: structuredClone(root),
      panes: [...panes.values()].map((p) => ({ ...p, tabs: [...p.tabs] })),
      beside: [...beside],
      focused, nextPane, nextTab, clock,
      closed: [...closed],
      touched: [...tabs.values()].map((t) => [t, t.touched] as const),
    };
    return () => {
      root = saved.root;
      panes.clear();
      for (const p of saved.panes) panes.set(p.id, p);
      beside.clear();
      for (const [source, target] of saved.beside) beside.set(source, target);
      focused = saved.focused;
      nextPane = saved.nextPane;
      // a tried drop's new tab gives its number back: the tab, in no pane, is overwritten by the next one made; a closed entry taken in is back in the list
      nextTab = saved.nextTab;
      closed.splice(0, closed.length, ...saved.closed);
      clock = saved.clock;
      for (const [t, touched] of saved.touched) t.touched = touched;
    };
  };

  /** Where in `target`'s tabs a join lands: the row's index, else the end. */
  const joinAt = (drop: Placed, target: Pane) => Math.max(0, Math.min(drop.kind === 'row' ? drop.index : target.tabs.length, target.tabs.length));

  /** A whole pane moved: to a side of a pane or of the window it keeps its id; onto a row or body its tabs join and it is gone. */
  const placePane = (from: Pane, drop: Placed, onto: Pane | undefined): Landing => {
    const front = tabs.get(from.front)!;
    let landing: Landing;
    if (drop.kind === 'edge' || drop.kind === 'window') {
      detach(from.id);
      if (drop.kind === 'edge') insertPane(drop.pane, drop.side, from);
      else insertAtWindow(drop.side, from);
      focused = from.id;
      landing = { kind: 'pane', pane: from.id };
    } else {
      const target = onto!;
      const at = joinAt(drop, target);
      const moved = from.tabs;
      removePane(from.id);
      target.tabs.splice(at, 0, ...moved);
      target.front = front.id;
      focused = target.id;
      landing = { kind: 'row', pane: target.id, index: at };
    }
    front.touched = ++clock;
    return landing;
  };

  /** One tab moved out of its pane, which is removed when it was the last. */
  const placeTab = (moved: Tab, from: Pane, drop: Placed, onto: Pane | undefined): Landing => {
    const index = from.tabs.indexOf(moved.id);
    from.tabs.splice(index, 1);
    if (from.tabs.length === 0) removePane(from.id);
    else if (from.front === moved.id) from.front = from.tabs[Math.min(index, from.tabs.length - 1)];
    if (drop.kind === 'row' || drop.kind === 'body') {
      const target = onto!;
      const at = joinAt(drop, target);
      add(target, moved, at);
      return { kind: 'row', pane: target.id, index: at };
    }
    let made: Pane;
    if (drop.kind === 'edge') made = split(drop.pane, drop.side, moved.id);
    else {
      made = { id: nextPane++, tabs: [moved.id], front: moved.id };
      insertAtWindow(drop.side, made);
    }
    focused = made.id;
    moved.touched = ++clock;
    return { kind: 'pane', pane: made.id };
  };

  /**
   * A layout box (F9): the moved pane, or the moved tab as a pane of its own, takes the box picked; the other panes fill
   * the remaining boxes in their reading order, one each; boxes left empty close up; panes beyond the boxes share the
   * last box that is not the moved one's. The arrangement is rebuilt, so the sizes from before are forgotten.
   */
  const placeLayout = (moving: Moving, drop: LayoutDrop): Landing | null => {
    if (!validBox(drop)) return null;
    const tab = moving.kind === 'tab' ? tabs.get(moving.tab) : undefined;
    const from = moving.kind === 'pane' ? panes.get(moving.pane) : tab && paneOf(tab.id);
    if (!from || (moving.kind === 'tab' && !tab)) return null;
    if (panes.size === 1 && (moving.kind === 'pane' || from.tabs.length === 1)) return null;
    let moved: Pane;
    if (tab) {
      const index = from.tabs.indexOf(tab.id);
      from.tabs.splice(index, 1);
      if (from.tabs.length === 0) removePane(from.id);
      else if (from.front === tab.id) from.front = from.tabs[Math.min(index, from.tabs.length - 1)];
      moved = { id: nextPane++, tabs: [tab.id], front: tab.id };
      panes.set(moved.id, moved);
    } else moved = from;
    const others = leavesOf(root).filter((id) => id !== moved.id);
    root = boxesToTree(drop.layout, fillBoxes(drop.layout, drop.box, moved.id, others));
    focused = moved.id;
    tabs.get(moved.front)!.touched = ++clock;
    return { kind: 'pane', pane: moved.id };
  };

  /**
   * A tab that is not in the grid comes in at a drop: a closed entry (it leaves the list) or a new tab for an item of a list.
   * Checked before anything is taken, so a drop that cannot land leaves the list and the tabs as they were.
   */
  const bringIntoGrid = (moving: Extract<Moving, { kind: 'closed' | 'new' }>, drop: Drop): Landing | null => {
    if (drop.kind === 'layout' ? !validBox(drop) : drop.kind !== 'window' && !panes.has(drop.pane)) return null;
    let tab: Tab | undefined;
    if (moving.kind === 'closed') {
      const at = closed.findIndex((c) => c.tab.id === moving.tab);
      if (at < 0) return null;
      tab = closed.splice(at, 1)[0].tab;
    } else if (paneOf(moving.from)) tab = makeTab(moving.spec, moving.from);
    if (!tab) return null;
    if (drop.kind === 'row' || drop.kind === 'body') {
      const target = panes.get(drop.pane)!;
      const at = joinAt(drop, target);
      add(target, tab, at);
      return { kind: 'row', pane: target.id, index: at };
    }
    let made: Pane;
    if (drop.kind === 'layout') {
      made = { id: nextPane++, tabs: [tab.id], front: tab.id };
      panes.set(made.id, made);
      root = boxesToTree(drop.layout, fillBoxes(drop.layout, drop.box, made.id, leavesOf(root)));
    } else if (drop.kind === 'edge') made = split(drop.pane, drop.side, tab.id);
    else {
      made = { id: nextPane++, tabs: [tab.id], front: tab.id };
      insertAtWindow(drop.side, made);
    }
    focused = made.id;
    tab.touched = ++clock;
    return { kind: 'pane', pane: made.id };
  };

  /** Makes the move, as the drop says, and tells where the moved thing landed; null when it would change nothing. */
  const place = (moving: Moving, drop: Drop): Landing | null => {
    if (moving.kind === 'closed' || moving.kind === 'new') return bringIntoGrid(moving, drop);
    if (drop.kind === 'layout') return placeLayout(moving, drop);
    const tab = moving.kind === 'tab' ? tabs.get(moving.tab) : undefined;
    const from = moving.kind === 'pane' ? panes.get(moving.pane) : tab && paneOf(tab.id);
    if (!from || (moving.kind === 'tab' && !tab)) return null;
    if (panes.size === 1 && from.tabs.length === 1) return null;
    const onto = drop.kind === 'window' ? undefined : panes.get(drop.pane);
    if (drop.kind !== 'window' && !onto) return null;
    // a tab's own row is a row like any other (S5: it reorders); its own body means no change, and a pane cannot land on itself
    if (onto === from && (drop.kind === 'body' || moving.kind === 'pane')) return null;
    if (onto === from && from.tabs.length === 1) return null;
    return moving.kind === 'pane' ? placePane(from, drop, onto) : placeTab(tab!, from, drop, onto);
  };

  const tooSmall = (r: Rect, before?: Rect): boolean =>
    (r.width < MIN_PANE.width && (!before || r.width < before.width)) || (r.height < MIN_PANE.height && (!before || r.height < before.height));

  /** Whether a layout leaves every pane at least the smallest, wherever the moved thing goes in it. */
  const layoutFits = (moving: Moving, layout: LayoutName, size: Size): boolean => {
    for (let box = 0; box < boxCount(layout); box++) {
      const restore = snapshot();
      const landing = place(moving, { kind: 'layout', layout, box });
      const fits = landing !== null && [...rectsOf(size).values()].every((r) => !tooSmall(r));
      restore();
      if (!fits) return false;
    }
    return true;
  };

  /** What a drop really is: a split that would leave a part under the smallest pane joins the pane's tabs instead (F8); a window edge that would squeeze a pane is not offered (null). */
  const resolve = (moving: Moving, drop: Drop, size: Size): Drop | null => {
    if (drop.kind === 'row' || drop.kind === 'body') return drop;
    if (drop.kind === 'layout') return validBox(drop) && layoutFits(moving, drop.layout, size) ? drop : null;
    const before = rectsOf(size);
    const restore = snapshot();
    const landing = place(moving, drop);
    const after = landing ? rectsOf(size) : null;
    restore();
    if (!landing || !after) return null;
    if (drop.kind === 'window') {
      for (const [id, r] of after) if (tooSmall(r, before.get(id))) return null;
      return drop;
    }
    const parts = [after.get(landing.pane), after.get(drop.pane)];
    if (parts.every((r) => r && !tooSmall(r))) return drop;
    return { kind: 'row', pane: drop.pane, index: panes.get(drop.pane)?.tabs.length ?? 0 };
  };

  /** The one code path for showing a drop and making it. */
  const attempt = (moving: Moving, drop: Drop, size: Size): Landing | null => {
    const resolved = resolve(moving, drop, size);
    return resolved ? place(moving, resolved) : null;
  };

  if (kept) {
    // a copy, so what the caller handed in is never changed by the workspace, nor changes it
    const own = structuredClone(kept);
    root = own.root;
    for (const t of own.tabs) tabs.set(t.id, t);
    for (const p of own.panes) panes.set(p.id, p);
    for (const [source, target] of own.beside) beside.set(source, target);
    for (const c of own.closed) { tabs.set(c.tab.id, c.tab); closed.push(c); }
    focused = own.focused;
    nextTab = own.nextTab;
    nextPane = own.nextPane;
    clock = own.clock;
  } else {
    const first0 = makeTab(first, null);
    const pane0: Pane = { id: nextPane++, tabs: [first0.id], front: first0.id };
    panes.set(pane0.id, pane0);
    root = { kind: 'pane', id: pane0.id };
    focused = pane0.id;
  }

  /** A tab to the front of its pane, its pane focused; told when something changed, or when `ended` (full screen was ended for it). */
  const bringFront = (tab: TabId, ended: boolean) => {
    const pane = paneOf(tab)!;
    const changed = pane.front !== tab || focused !== pane.id;
    pane.front = tab;
    focused = pane.id;
    tabs.get(tab)!.touched = ++clock;
    if (changed || ended) emit();
  };

  /** A closed tab, already taken out of the list, back in its pane at its old place; else a new pane beside its old neighbour; else beside the focused pane (F16, F18). */
  const putBackWhereItWas = (c: Closed): TabId => {
    endFull();
    const live = panes.get(c.pane);
    if (live) add(live, c.tab, Math.min(c.index, live.tabs.length));
    else {
      const next = c.gone && panes.has(c.gone.neighbour) ? c.gone : { neighbour: focused, side: 'right' as Side };
      focused = split(next.neighbour, next.side, c.tab.id, c.pane).id;
      c.tab.touched = ++clock;
    }
    emit();
    return c.tab.id;
  };

  const api: Workspace = {
    openBeside(origin, spec) {
      const src = paneOf(origin);
      if (!src) throw new Error(`tab ${origin} is not open`);
      endFull();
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
      endFull();
      const tab = makeTab(spec, origin);
      add(src, tab, src.tabs.indexOf(origin) + 1);
      emit();
      return tab.id;
    },
    openInNewPane(origin, spec) {
      const src = paneOf(origin);
      if (!src) throw new Error(`tab ${origin} is not open`);
      endFull();
      const tab = makeTab(spec, origin);
      focused = split(src.id, 'right', tab.id).id;
      emit();
      return tab.id;
    },
    openFromStrip(spec) {
      let best: Tab | undefined;
      for (const t of tabs.values()) if (t.app === spec.app && paneOf(t.id) && (!best || t.touched > best.touched)) best = t;
      if (best) { bringFront(best.id, endFull()); return best.id; }
      return api.openNewFromStrip(spec);
    },
    openNewFromStrip(spec) {
      endFull();
      const tab = makeTab(spec, null);
      focused = split(focused, 'right', tab.id).id;
      emit();
      return tab.id;
    },
    front(tab) {
      if (!paneOf(tab)) return;
      // the tab already filling the window stays full; any other tab fronted is another tab, so full screen ends
      bringFront(tab, tab !== fullTab && endFull());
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
    moved(tab, place) {
      const t = tabs.get(tab);
      if (!t || !paneOf(tab) || t.place === place) return false;
      t.place = place;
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
      endFull();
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
      return c ? putBackWhereItWas(c) : null;
    },
    closedList: () => closed.map((c) => ({ tab: c.tab.id, app: c.tab.app, place: c.tab.place })).reverse(),
    reopenTab(tab) {
      const at = closed.findIndex((c) => c.tab.id === tab);
      return at < 0 ? null : putBackWhereItWas(closed.splice(at, 1)[0]);
    },
    openTrail() {
      let open: Tab | undefined;
      for (const t of tabs.values()) if (t.app === TRAIL && paneOf(t.id) && (!open || t.touched > open.touched)) open = t;
      if (open) { bringFront(open.id, endFull()); return open.id; }
      endFull();
      const pane = panes.get(focused)!;
      const tab = makeTab({ app: TRAIL, place: '' }, null);
      add(pane, tab, pane.tabs.indexOf(pane.front) + 1);
      emit();
      return tab.id;
    },
    closePane(id) {
      const pane = panes.get(id);
      if (!pane || !readerElsewhere(id)) return false;
      endFull();
      const was = [...pane.tabs];
      const gone = removePane(id);
      if (focused === id) focused = gone.neighbour;
      // last to first, so that reopening brings the first tab back first, into the pane's place, and the rest after it
      for (let i = was.length - 1; i >= 0; i--) closed.push({ tab: tabs.get(was[i])!, pane: id, index: i, gone: i === 0 ? gone : null });
      emit();
      return true;
    },
    full(tab) {
      const pane = paneOf(tab);
      if (fullTab !== null || !pane || pane.front !== tab || panes.size < 2) return false;
      fullTab = tab;
      emit();
      return true;
    },
    leaveFull() {
      if (!endFull()) return false;
      emit();
      return true;
    },
    fullScreen: () => fullTab,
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
          closable: readerElsewhere(pane.id),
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
    drop(moving, drop, size) {
      if (!attempt(moving, drop, size)) return false;
      endFull();
      emit();
      return true;
    },
    reorder(tab, index) {
      const pane = paneOf(tab);
      if (!pane || pane.tabs.length < 2) return false;
      const was = `${pane.tabs.join()}|${pane.front}|${focused}`;
      const at = Math.max(0, Math.trunc(index));
      pane.tabs.splice(pane.tabs.indexOf(tab), 1);
      pane.tabs.splice(at, 0, tab);
      pane.front = tab;
      focused = pane.id;
      tabs.get(tab)!.touched = ++clock;
      if (`${pane.tabs.join()}|${pane.front}|${focused}` !== was) { endFull(); emit(); }
      return true;
    },
    preview(moving, drop, size) {
      const restore = snapshot();
      const landing = attempt(moving, drop, size);
      const views = landing ? api.where(size) : null;
      restore();
      return landing && views ? { panes: views, landing } : null;
    },
    layouts: (moving, size) => LAYOUT_NAMES.filter((name) => layoutFits(moving, name, size)),
    windowSides: (moving, size) => SIDES.filter((side) => resolve(moving, { kind: 'window', side }, size) !== null),
    hairlines(size) {
      const out: Hairline[] = [];
      hairlinesOf(root, { x: 0, y: 0, width: size.width, height: size.height }, [], out);
      return out;
    },
    resize(hairline, to, size) {
      const [path, at] = hairline.split('/');
      let node = root;
      let rect: Rect = { x: 0, y: 0, width: size.width, height: size.height };
      for (const step of path ? path.split('.').map(Number) : []) {
        if (node.kind !== 'split' || !node.children[step]) return false;
        const rects = childRects(node, rect);
        rect = rects[step];
        node = node.children[step];
      }
      const i = Number(at);
      if (node.kind !== 'split' || !Number.isInteger(i) || i < 0 || i + 1 >= node.children.length) return false;
      const row = node.dir === 'row';
      const [a, b] = childRects(node, rect).slice(i, i + 2);
      const axis = row ? 'x' : 'y';
      const start = row ? a.x : a.y;
      const end = row ? b.x + b.width : b.y + b.height;
      const was = (row ? a.width : a.height);
      const minA = Math.min(minAlong(node.children[i], axis), was);
      const minB = Math.min(minAlong(node.children[i + 1], axis), row ? b.width : b.height);
      const line = Math.max(start + minA, Math.min(end - HAIRLINE - minB, Math.round(to)));
      const sizeA = line - start;
      if (sizeA === was) return false;
      const sizeB = end - HAIRLINE - line;
      const together = node.weights[i] + node.weights[i + 1];
      node.weights[i] = (together * sizeA) / (sizeA + sizeB);
      node.weights[i + 1] = together - node.weights[i];
      endFull();
      emit();
      return true;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    snapshot() {
      return structuredClone({
        root,
        panes: [...panes.values()],
        tabs: [...tabs.values()].filter((t) => paneOf(t.id)),
        focused,
        beside: [...beside],
        closed,
        nextTab, nextPane, clock,
      });
    },
  };
  return api;
}
