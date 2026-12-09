// Keeping the arrangement (design/features/frame, F23; S8 build calls): what is written, and reading it back, dropping what
// cannot be kept. No page: plain TypeScript with erasable syntax, so the unit tests run it with `node --experimental-strip-types`.
import { READER, TRAIL, tidy } from './workspace.ts';
import type { Arrangement, Closed, Node, Pane, Side, Spec, Step, Tab } from './workspace';
import { defaultSettings } from './closeplan.ts';
import type { ShellSettings } from './closeplan';
import { THEMES } from './theme.ts';
import { STRIP_SIDES } from './stripplan.ts';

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

/** The text a store keeps: the arrangement and the shell's settings, with the version of the form. */
export const writeKept = (arrangement: Arrangement, settings: ShellSettings): string =>
  JSON.stringify({
    version: KEPT_VERSION,
    arrangement,
    settings: {
      askBeforeClosingPane: settings.askBeforeClosingPane,
      theme: settings.theme,
      stripSide: settings.stripSide,
      stripHidden: settings.stripHidden,
    },
  });

/** Keeps the arrangement; a store that refuses leaves what it already held, and nothing else changes. True when it was kept. */
export function saveKept(store: Store, arrangement: Arrangement, settings: ShellSettings): boolean {
  try {
    store.save(writeKept(arrangement, settings));
    return true;
  } catch {
    return false;
  }
}

type UnknownRecord = Record<string, unknown>;
const isRecord = (v: unknown): v is UnknownRecord => typeof v === 'object' && v !== null && !Array.isArray(v);
const isWholeNumber = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;
const isNumber = (v: unknown): v is number => Number.isFinite(v);
const SIDES: readonly unknown[] = ['left', 'right', 'top', 'bottom'];

/** The largest of the numbers, or -1 for none, so that "one above it" is 0. A loop, not `Math.max(...)`: a long list must not overflow the call. */
const highest = (numbers: readonly number[]): number => numbers.reduce((top, n) => Math.max(top, n), -1);
/** Every tab the arrangement holds a number for: the open ones and the closed ones. */
const everyTab = (tabs: readonly Tab[], closed: readonly Closed[]): Tab[] => [...tabs, ...closed.map((c) => c.tab)];

function readStep(v: unknown): Step | null {
  return isRecord(v) && typeof v.place === 'string' && isNumber(v.spot) ? { place: v.place, spot: v.spot } : null;
}

function readSteps(v: unknown): Step[] | null {
  if (!Array.isArray(v)) return null;
  const steps = v.map(readStep);
  return steps.every((s): s is Step => s !== null) ? steps : null;
}

function readTab(v: unknown): Tab | null {
  if (!isRecord(v) || !isWholeNumber(v.id) || typeof v.app !== 'string' || typeof v.place !== 'string' || !isNumber(v.spot) || !isNumber(v.touched)) return null;
  if (v.cameFrom !== null && !isWholeNumber(v.cameFrom)) return null;
  const before = readSteps(v.before);
  const after = readSteps(v.after);
  return before && after ? { id: v.id, app: v.app as Tab['app'], place: v.place, spot: v.spot, cameFrom: v.cameFrom, touched: v.touched, before, after } : null;
}

/** A grid that holds together: splits with a positive share each child (a split of one is tidied away when read); null when it does not. */
function readGrid(v: unknown): Node | null {
  if (!isRecord(v)) return null;
  if (v.kind === 'pane') return isWholeNumber(v.id) ? { kind: 'pane', id: v.id } : null;
  if (v.kind !== 'split' || (v.dir !== 'row' && v.dir !== 'column') || !Array.isArray(v.children) || !Array.isArray(v.weights)) return null;
  if (!v.children.length || v.weights.length !== v.children.length) return null;
  if (!v.weights.every((w) => isNumber(w) && w > 0)) return null;
  const children = v.children.map(readGrid);
  return children.every((c): c is Node => c !== null) ? { kind: 'split', dir: v.dir, children, weights: [...v.weights] as number[] } : null;
}

const leaves = (n: Node): number[] => (n.kind === 'pane' ? [n.id] : n.children.flatMap(leaves));

function readPane(v: unknown): Pane | null {
  if (!isRecord(v) || !isWholeNumber(v.id) || !isWholeNumber(v.front) || !Array.isArray(v.tabs) || !v.tabs.every(isWholeNumber) || !v.tabs.includes(v.front)) return null;
  return { id: v.id, tabs: [...(v.tabs as number[])], front: v.front };
}

function readClosed(v: unknown): Closed | null {
  if (!isRecord(v) || !isWholeNumber(v.pane) || !isWholeNumber(v.index)) return null;
  const tab = readTab(v.tab);
  if (!tab) return null;
  if (v.gone === null) return { tab, pane: v.pane, index: v.index, gone: null };
  const where = v.gone;
  if (!isRecord(where) || !isWholeNumber(where.neighbour) || !SIDES.includes(where.side)) return null;
  return { tab, pane: v.pane, index: v.index, gone: { neighbour: where.neighbour, side: where.side as Side } };
}

/** Reads every item of a list with `read`; null when any one of them cannot be read. */
function readAll<T>(list: readonly unknown[], read: (v: unknown) => T | null): T[] | null {
  const items = list.map(read);
  return items.every((item): item is T => item !== null) ? items : null;
}

/** What is in the text before anything is dropped; null when any of it does not hold together. */
function readWhole(v: unknown): Arrangement | null {
  if (!isRecord(v) || !Array.isArray(v.panes) || !Array.isArray(v.tabs) || !Array.isArray(v.closed) || !Array.isArray(v.beside)) return null;
  if (!isWholeNumber(v.focused) || !isWholeNumber(v.nextTab) || !isWholeNumber(v.nextPane) || !isWholeNumber(v.clock)) return null;
  const root = readGrid(v.root);
  const tabs = readAll(v.tabs, readTab);
  const panes = readAll(v.panes, readPane);
  const closed = readAll(v.closed, readClosed);
  if (!root || !tabs || !panes || !closed) return null;
  const beside: [number, number][] = [];
  for (const pair of v.beside) {
    if (!Array.isArray(pair) || pair.length !== 2 || !isWholeNumber(pair[0]) || !isWholeNumber(pair[1])) return null;
    beside.push([pair[0], pair[1]]);
  }
  // The checks below are what let a later step trust the numbers: the grid and the panes name each other, a tab is open
  // in exactly one pane or closed, and no number a new tab or pane would be given is already in use.
  const inGrid = leaves(root);
  const paneIds = panes.map((p) => p.id);
  if (new Set(inGrid).size !== inGrid.length || new Set(paneIds).size !== paneIds.length) return null;
  if (inGrid.length !== paneIds.length || !inGrid.every((id) => paneIds.includes(id)) || !paneIds.includes(v.focused)) return null;
  if (!beside.every((pair) => pair.every((id) => inGrid.includes(id)))) return null;
  const inPanes = panes.flatMap((p) => p.tabs);
  const openAndClosed = everyTab(tabs, closed);
  const everyTabId = openAndClosed.map((t) => t.id);
  if (new Set(everyTabId).size !== everyTabId.length || new Set(inPanes).size !== inPanes.length) return null;
  if (inPanes.length !== tabs.length || !inPanes.every((id) => tabs.some((t) => t.id === id))) return null;
  if (v.nextTab <= highest(everyTabId) || v.nextPane <= highest([...paneIds, ...closed.map((c) => c.pane)])) return null;
  if (v.clock < highest(openAndClosed.map((t) => t.touched))) return null;
  return { root, panes, tabs, focused: v.focused, beside, closed, nextTab: v.nextTab, nextPane: v.nextPane, clock: v.clock };
}

/** The grid without the panes that are gone: the neighbour takes each one's share (the previous one; the next when it was first). */
function gridWithout(n: Node, removed: ReadonlySet<number>): Node | null {
  if (n.kind === 'pane') return removed.has(n.id) ? null : n;
  const children: Node[] = [];
  const weights: number[] = [];
  let owed = 0;
  n.children.forEach((child, i) => {
    const staying = gridWithout(child, removed);
    if (staying) { children.push(staying); weights.push(n.weights[i] + owed); owed = 0; }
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
    const surviving = p.tabs.filter((id) => tabs.some((t) => t.id === id));
    if (surviving.length) panes.push({ id: p.id, tabs: surviving, front: surviving.includes(p.front) ? p.front : surviving[0] });
  }
  const removedPanes = new Set(whole.panes.filter((p) => !panes.some((k) => k.id === p.id)).map((p) => p.id));
  const root = gridWithout(whole.root, removedPanes);
  const remaining = everyTab(tabs, closed);
  for (const t of remaining) if (t.cameFrom !== null && !remaining.some((other) => other.id === t.cameFrom)) t.cameFrom = null;
  const beside = whole.beside.filter(([source, target]) => !removedPanes.has(source) && !removedPanes.has(target));
  if (!root) return { ...whole, root: { kind: 'pane', id: 0 }, panes, tabs, closed, beside, focused: 0 };
  return { ...whole, root, panes, tabs, closed, beside, focused: removedPanes.has(whole.focused) ? leaves(root)[0] : whole.focused };
}

/**
 * The window always keeps its reader (F17): when none is left, one opens at its home as a new pane at the grid's left, in
 * front and focused. The counters are used as they are: what was read has already been checked to be above every number.
 */
function withReader(a: Arrangement, home: Spec): Arrangement {
  if (a.tabs.some((t) => t.app === READER)) return a;
  const clock = a.clock + 1;
  const tab: Tab = { id: a.nextTab, app: READER, place: home.place, spot: home.spot ?? 0, cameFrom: null, touched: clock, before: [], after: [] };
  const pane: Pane = { id: a.nextPane, tabs: [tab.id], front: tab.id };
  const leaf: Node = { kind: 'pane', id: pane.id };
  let root: Node = leaf;
  if (a.panes.length) {
    if (a.root.kind === 'split' && a.root.dir === 'row') {
      // one more column at the average share, as the workspace adds a column at the window's edge
      const share = a.root.weights.reduce((x, y) => x + y, 0) / a.root.children.length;
      root = { ...a.root, children: [leaf, ...a.root.children], weights: [share, ...a.root.weights] };
    } else root = { kind: 'split', dir: 'row', children: [leaf, a.root], weights: [1, 1] };
  }
  return { ...a, root, panes: [pane, ...a.panes], tabs: [tab, ...a.tabs], focused: pane.id, nextTab: a.nextTab + 1, nextPane: a.nextPane + 1, clock };
}

/**
 * Reads what a store gave back. `apps` are the ids of the apps the shell is given (the trail is always one); `home` is where
 * a reader opens when none is left. Null when there is nothing to open from: nothing was kept, or what was kept cannot be
 * read (not JSON, another version, a grid that does not hold together, a pane with no tabs, or anything that throws while
 * it is read), so the window opens as on a first run and the next save replaces it.
 */
export function readKept(text: string | null, apps: readonly string[], home: Spec): Kept | null {
  if (text === null) return null;
  try {
    const doc: unknown = JSON.parse(text);
    if (!isRecord(doc) || doc.version !== KEPT_VERSION) return null;
    const whole = readWhole(doc.arrangement);
    if (!whole) return null;
    const was: UnknownRecord = isRecord(doc.settings) ? doc.settings : {};
    const settings = defaultSettings();
    if (typeof was.askBeforeClosingPane === 'boolean') settings.askBeforeClosingPane = was.askBeforeClosingPane;
    // a copy kept before there were themes, or naming one there is not, follows the system
    settings.theme = THEMES.find((theme) => theme === was.theme) ?? settings.theme;
    // a copy saved before the strip could move has neither: it reads as left and shown
    settings.stripSide = STRIP_SIDES.find((side) => side === was.stripSide) ?? settings.stripSide;
    if (typeof was.stripHidden === 'boolean') settings.stripHidden = was.stripHidden;
    return { arrangement: withReader(dropWhatIsGone(whole, new Set([...apps, TRAIL])), home), settings };
  } catch {
    // a copy so odd that reading it overflows the stack, say: it is set aside like any other that cannot be read, never a window that will not open
    return null;
  }
}
