// Keeping the arrangement (design/features/frame, F23; S8 build calls): what is written, and reading it back, dropping what
// cannot be kept. No page: plain TypeScript with erasable syntax, so the unit tests run it with `node --experimental-strip-types`.
import { READER, TRAIL, tidy } from './workspace.ts';
import type { Arrangement, Closed, Node, Pane, Side, Spec, Step, Tab } from './workspace.ts';
import { defaultSettings } from './closeplan.ts';
import type { ShellSettings } from './closeplan.ts';

/** The one key in the window's own storage (Q47). */
export const KEPT_KEY = 'wb.shell.arrangement';
/** The form written; a later change of form reads this one too. */
export const KEPT_VERSION = 1;

/** The seam (Seams, "Keeping the arrangement"): what was kept, or nothing; and keeping it. */
export interface Store {
  load(): string | null;
  /** May throw when the storage refuses (full, or switched off). */
  save(text: string): void;
}

export interface Kept { arrangement: Arrangement; settings: ShellSettings }

/** The text a store keeps: the arrangement and the shell's setting, with the version of the form. */
export const writeKept = (arrangement: Arrangement, settings: ShellSettings): string =>
  JSON.stringify({ version: KEPT_VERSION, arrangement, settings: { askBeforeClosingPane: settings.askBeforeClosingPane } });

/** Keeps the arrangement; a store that refuses leaves what it already held, and nothing else changes. True when it was kept. */
export function saveKept(store: Store, arrangement: Arrangement, settings: ShellSettings): boolean {
  try {
    store.save(writeKept(arrangement, settings));
    return true;
  } catch {
    return false;
  }
}

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec | null => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Rec) : null);
const int = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const SIDES: readonly unknown[] = ['left', 'right', 'top', 'bottom'];

function readStep(v: unknown): Step | null {
  const r = rec(v);
  return r && typeof r.place === 'string' && num(r.spot) ? { place: r.place, spot: r.spot } : null;
}

function readSteps(v: unknown): Step[] | null {
  if (!Array.isArray(v)) return null;
  const out = v.map(readStep);
  return out.every((s): s is Step => s !== null) ? out : null;
}

function readTab(v: unknown): Tab | null {
  const r = rec(v);
  if (!r || !int(r.id) || typeof r.app !== 'string' || typeof r.place !== 'string' || !num(r.spot) || !num(r.touched)) return null;
  if (r.cameFrom !== null && !int(r.cameFrom)) return null;
  const before = readSteps(r.before);
  const after = readSteps(r.after);
  return before && after ? { id: r.id, app: r.app as Tab['app'], place: r.place, spot: r.spot, cameFrom: r.cameFrom, touched: r.touched, before, after } : null;
}

/** A grid that holds together: splits with a positive share each child (a split of one is tidied away when read); null when it does not. */
function readGrid(v: unknown): Node | null {
  const r = rec(v);
  if (!r) return null;
  if (r.kind === 'pane') return int(r.id) ? { kind: 'pane', id: r.id } : null;
  if (r.kind !== 'split' || (r.dir !== 'row' && r.dir !== 'column') || !Array.isArray(r.children) || !Array.isArray(r.weights)) return null;
  if (!r.children.length || r.weights.length !== r.children.length) return null;
  if (!r.weights.every((w) => num(w) && w > 0)) return null;
  const children = r.children.map(readGrid);
  return children.every((c): c is Node => c !== null) ? { kind: 'split', dir: r.dir, children, weights: [...r.weights] as number[] } : null;
}

const leaves = (n: Node): number[] => (n.kind === 'pane' ? [n.id] : n.children.flatMap(leaves));

/** What is in the text before anything is dropped; null when any of it does not hold together. */
function readWhole(v: unknown): Arrangement | null {
  const r = rec(v);
  if (!r || !Array.isArray(r.panes) || !Array.isArray(r.tabs) || !Array.isArray(r.closed) || !Array.isArray(r.beside)) return null;
  if (!int(r.focused) || !int(r.nextTab) || !int(r.nextPane) || !int(r.clock)) return null;
  const root = readGrid(r.root);
  const tabs = r.tabs.map(readTab);
  if (!root || !tabs.every((t): t is Tab => t !== null)) return null;
  const panes: Pane[] = [];
  for (const raw of r.panes) {
    const p = rec(raw);
    if (!p || !int(p.id) || !int(p.front) || !Array.isArray(p.tabs) || !p.tabs.every(int) || !p.tabs.includes(p.front)) return null;
    panes.push({ id: p.id, tabs: [...(p.tabs as number[])], front: p.front });
  }
  const closed: Closed[] = [];
  for (const raw of r.closed) {
    const c = rec(raw);
    const tab = c ? readTab(c.tab) : null;
    const g = c ? c.gone : null;
    const gone = g === null ? null : rec(g);
    if (!c || !tab || !int(c.pane) || !int(c.index) || (g !== null && (!gone || !int(gone.neighbour) || !SIDES.includes(gone.side)))) return null;
    closed.push({ tab, pane: c.pane, index: c.index, gone: gone ? { neighbour: gone.neighbour as number, side: gone.side as Side } : null });
  }
  const beside: [number, number][] = [];
  for (const raw of r.beside) {
    if (!Array.isArray(raw) || raw.length !== 2 || !int(raw[0]) || !int(raw[1])) return null;
    beside.push([raw[0], raw[1]]);
  }
  // every pane once in the grid, every open tab once in one pane, no number used twice, the focus a pane
  const inGrid = leaves(root);
  const paneIds = panes.map((p) => p.id);
  if (new Set(inGrid).size !== inGrid.length || new Set(paneIds).size !== paneIds.length) return null;
  if (inGrid.length !== paneIds.length || !inGrid.every((id) => paneIds.includes(id)) || !paneIds.includes(r.focused)) return null;
  const inPanes = panes.flatMap((p) => p.tabs);
  const everyTab = [...tabs.map((t) => t.id), ...closed.map((c) => c.tab.id)];
  if (new Set(everyTab).size !== everyTab.length || new Set(inPanes).size !== inPanes.length) return null;
  if (inPanes.length !== tabs.length || !inPanes.every((id) => tabs.some((t) => t.id === id))) return null;
  return { root, panes, tabs, focused: r.focused, beside, closed, nextTab: r.nextTab, nextPane: r.nextPane, clock: r.clock };
}

/** The grid without the panes that are gone: the neighbour takes each one's share (the previous one; the next when it was first). */
function without(n: Node, gone: ReadonlySet<number>): Node | null {
  if (n.kind === 'pane') return gone.has(n.id) ? null : n;
  const children: Node[] = [];
  const weights: number[] = [];
  let owed = 0;
  n.children.forEach((child, i) => {
    const kept = without(child, gone);
    if (kept) { children.push(kept); weights.push(n.weights[i] + owed); owed = 0; }
    else if (weights.length) weights[weights.length - 1] += n.weights[i];
    else owed += n.weights[i];
  });
  if (!children.length) return null;
  return tidy({ kind: 'split', dir: n.dir, children, weights });
}

/** What cannot be kept is dropped, and what pointed at it is mended (S8 build calls, "A kept tab whose app no longer exists"). */
function dropWhatIsGone(whole: Arrangement, known: ReadonlySet<string>): Arrangement {
  const alive = (t: Tab) => known.has(t.app);
  const tabs = whole.tabs.filter(alive);
  const closed = whole.closed.filter((c) => alive(c.tab));
  const panes: Pane[] = [];
  for (const p of whole.panes) {
    const mine = p.tabs.filter((id) => tabs.some((t) => t.id === id));
    if (mine.length) panes.push({ id: p.id, tabs: mine, front: mine.includes(p.front) ? p.front : mine[0] });
  }
  const gone = new Set(whole.panes.filter((p) => !panes.some((k) => k.id === p.id)).map((p) => p.id));
  const root = without(whole.root, gone);
  const everyTab = [...tabs.map((t) => t.id), ...closed.map((c) => c.tab.id)];
  for (const t of [...tabs, ...closed.map((c) => c.tab)]) if (t.cameFrom !== null && !everyTab.includes(t.cameFrom)) t.cameFrom = null;
  const beside = whole.beside.filter(([source, target]) => !gone.has(source) && !gone.has(target));
  if (!root) return { ...whole, root: { kind: 'pane', id: 0 }, panes, tabs, closed, beside, focused: 0 };
  return { ...whole, root, panes, tabs, closed, beside, focused: gone.has(whole.focused) ? leaves(root)[0] : whole.focused };
}

/** The window always keeps its reader (F17): when none is left, one opens at its home as a new pane at the grid's left, in front and focused. */
function withReader(a: Arrangement, home: Spec): Arrangement {
  if (a.tabs.some((t) => t.app === READER)) return a;
  const nextTab = Math.max(a.nextTab, ...a.tabs.map((t) => t.id + 1), ...a.closed.map((c) => c.tab.id + 1));
  const nextPane = Math.max(a.nextPane, ...a.panes.map((p) => p.id + 1), ...a.closed.map((c) => c.pane + 1));
  const clock = Math.max(a.clock, ...a.tabs.map((t) => t.touched), ...a.closed.map((c) => c.tab.touched)) + 1;
  const tab: Tab = { id: nextTab, app: READER, place: home.place, spot: home.spot ?? 0, cameFrom: null, touched: clock, before: [], after: [] };
  const pane: Pane = { id: nextPane, tabs: [tab.id], front: tab.id };
  const leaf: Node = { kind: 'pane', id: pane.id };
  let root: Node = leaf;
  if (a.panes.length) {
    if (a.root.kind === 'split' && a.root.dir === 'row') {
      const share = a.root.weights.reduce((x, y) => x + y, 0) / a.root.children.length;
      root = { ...a.root, children: [leaf, ...a.root.children], weights: [share, ...a.root.weights] };
    } else root = { kind: 'split', dir: 'row', children: [leaf, a.root], weights: [1, 1] };
  }
  return { ...a, root, panes: [pane, ...a.panes], tabs: [tab, ...a.tabs], focused: pane.id, nextTab: nextTab + 1, nextPane: nextPane + 1, clock };
}

/**
 * Reads what a store gave back. `apps` are the ids of the apps the shell is given (the trail is always one); `home` is where
 * a reader opens when none is left. Null when there is nothing to open from: nothing was kept, or what was kept cannot be
 * read (not JSON, another version, a grid that does not hold together, a pane with no tabs), so the window opens as on a
 * first run and the next save replaces it.
 */
export function readKept(text: string | null, apps: readonly string[], home: Spec): Kept | null {
  if (text === null) return null;
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  const doc = rec(data);
  if (!doc || doc.version !== KEPT_VERSION) return null;
  const whole = readWhole(doc.arrangement);
  if (!whole) return null;
  const asking = rec(doc.settings)?.askBeforeClosingPane;
  const settings = defaultSettings();
  if (typeof asking === 'boolean') settings.askBeforeClosingPane = asking;
  return { arrangement: withReader(dropWhatIsGone(whole, new Set([...apps, TRAIL])), home), settings };
}
