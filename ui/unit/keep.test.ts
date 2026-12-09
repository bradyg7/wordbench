// Keeping the arrangement (design/features/frame, F23; S8 build calls), through the in-memory store: save, make a new
// workspace from what was saved, and every query answers the same; and each thing a read drops or mends. No window.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorkspace, READER, TRAIL } from '../src/shell/workspace.ts';
import type { Arrangement, Closed, Leaf, Split, Workspace } from '../src/shell/workspace.ts';
import { KEPT_KEY, KEPT_VERSION, readKept, saveKept, writeKept } from '../src/shell/keep.ts';
import { memoryStore } from '../src/shell/store.ts';
import { defaultSettings } from '../src/shell/closeplan.ts';
import type { ShellSettings } from '../src/shell/closeplan.ts';

const SIZE = { width: 1001, height: 600 };
const APPS = ['reader', 'notes', 'entry'];
const HOME = { app: READER, place: 'Orrin 1:1' };
const reader = (place = 'r1') => ({ app: READER, place });
const entry = (place: string) => ({ app: 'entry', place });
const notes = (place: string) => ({ app: 'notes', place });

/** Saves, reads back through the store and makes a new workspace from what was read, as the shell does at start. */
function comeBack(ws: Workspace, settings: ShellSettings = defaultSettings(), apps: string[] = APPS) {
  const store = memoryStore();
  assert.equal(saveKept(store, ws.snapshot(), settings), true);
  const kept = readKept(store.load(), apps, HOME);
  assert.ok(kept, 'what was saved reads back');
  return { store, kept, again: createWorkspace(HOME, kept.arrangement) };
}

/** A window with a reader (tab 1, pane 1), a word and a page beside it (tabs 2 and 3, pane 2), and another word (tab 4). */
function arranged() {
  const ws = createWorkspace(reader());
  ws.openBeside(1, entry('baro'));
  ws.openAfter(2, notes('Moss'));
  ws.openAfter(3, entry('lumi'));
  return ws;
}

/** The saved form, as an object to break in a test. */
function saved(ws: Workspace = arranged()): { version: number; arrangement: Arrangement; settings: ShellSettings } {
  return JSON.parse(writeKept(ws.snapshot(), defaultSettings()));
}
const read = (doc: unknown, apps: string[] = APPS) => readKept(JSON.stringify(doc), apps, HOME);

test('a workspace made from what was saved answers where() the same: panes, rects, tabs, front, focus, spots and steps (F23)', () => {
  const ws = arranged();
  ws.setSpot(1, 240);
  ws.go(2, 'tavi');
  ws.setSpot(2, 55);
  ws.go(2, 'mero');
  ws.back(2);
  ws.reorder(4, 0);
  ws.front(1);
  const { again } = comeBack(ws);
  assert.deepEqual(again.where(SIZE), ws.where(SIZE));
  const [left, right] = again.where(SIZE);
  assert.equal(left.tabs[0].spot, 240);
  assert.deepEqual(right.tabs.map((t) => t.place), ['lumi', 'tavi', 'Moss']);
  const tavi = right.tabs[1];
  assert.deepEqual(tavi.back, { place: 'baro', spot: 0 }, 'the ← step with its spot');
  assert.deepEqual(tavi.forward, { place: 'mero', spot: 0 }, 'the → step');
  assert.equal(left.focused, true);
});

test('the grid keeps each split\'s share, so a window of another size keeps the proportions (F23)', () => {
  const ws = arranged();
  ws.resize('/0', 700, SIZE);
  const { again } = comeBack(ws);
  assert.equal(again.where(SIZE)[0].rect.width, 700);
  assert.deepEqual(again.where({ width: 2001, height: 600 }), ws.where({ width: 2001, height: 600 }));
  assert.deepEqual(again.hairlines(SIZE), ws.hairlines(SIZE));
});

test('a column split into rows, three deep, comes back the same (F23)', () => {
  const ws = arranged();
  ws.drop({ kind: 'tab', tab: 3 }, { kind: 'edge', pane: 2, side: 'bottom' }, SIZE);
  ws.drop({ kind: 'tab', tab: 4 }, { kind: 'edge', pane: 1, side: 'top' }, SIZE);
  assert.equal(ws.where(SIZE).length, 4);
  const { again } = comeBack(ws);
  assert.deepEqual(again.where(SIZE), ws.where(SIZE));
  assert.deepEqual(again.hairlines(SIZE), ws.hairlines(SIZE));
});

test('the ↖ of a tab, and the pane beside the reader, come back: the next word goes to the same pane (F2, F23)', () => {
  const ws = arranged();
  const { again } = comeBack(ws);
  assert.equal(again.where(SIZE)[1].tabs[0].cameFrom, 1);
  again.openBeside(1, entry('zinn'));
  const [left, right] = again.where(SIZE);
  assert.equal(again.where(SIZE).length, 2, 'no third pane');
  assert.deepEqual(left.tabs.map((t) => t.place), ['r1']);
  assert.deepEqual(right.tabs.map((t) => t.place), ['baro', 'Moss', 'lumi', 'zinn']);
});

test('which tab of each app was fronted last comes back: the strip brings that one forward (F6, F23)', () => {
  const ws = arranged();
  ws.front(2);
  ws.front(4);
  ws.front(3);
  ws.front(2);
  const { again } = comeBack(ws);
  assert.equal(again.openFromStrip(entry('baro')), 2, 'the word fronted last, not the newest');
});

test('new tabs after coming back get numbers no kept tab or closed tab has, and new panes too (F23)', () => {
  const ws = arranged();
  ws.close(4);
  const { again } = comeBack(ws);
  const made = again.openInNewPane(1, entry('zinn'));
  assert.equal(made, 5, 'tabs 1 to 4 were made before');
  assert.deepEqual(again.where(SIZE).map((p) => p.id), [1, 3, 2], 'the new pane 3 is right of the reader, and pane 2 keeps its number');
  assert.equal(again.closedList()[0].tab, 4);
});

test('the closed list comes back whole and in its order, each entry reopening where it was (F16, F18, F23)', () => {
  const ws = arranged();
  ws.close(3);
  ws.close(4);
  ws.close(2);
  assert.equal(ws.where(SIZE).length, 1, 'the pane went with its last tab');
  const { again } = comeBack(ws);
  assert.deepEqual(again.closedList(), [
    { tab: 2, app: 'entry', place: 'baro' },
    { tab: 4, app: 'entry', place: 'lumi' },
    { tab: 3, app: 'notes', place: 'Moss' },
  ]);
  assert.equal(again.reopen(), 2);
  assert.deepEqual(again.where(SIZE).map((p) => p.tabs.map((t) => t.place)), [['r1'], ['baro']], 'a new pane, right of the reader where it was');
  assert.equal(again.reopenTab(3), 3);
  assert.deepEqual(again.where(SIZE)[1].tabs.map((t) => t.place), ['baro', 'Moss'], 'reopened tab by tab into the pane it left');
  assert.deepEqual(again.closedList().map((c) => c.tab), [4]);
});

test('a closed tab keeps its steps and its ↖, and a tab closed with its pane comes back to that pane\'s place (F4, F17)', () => {
  const ws = arranged();
  ws.go(4, 'ulm');
  ws.setSpot(4, 17);
  ws.close(4);
  ws.closePane(2);
  const { again, kept } = comeBack(ws);
  assert.deepEqual(again.closedList().map((c) => c.place), ['baro', 'Moss', 'ulm']);
  assert.equal(kept.arrangement.closed.find((c) => c.tab.id === 4)?.tab.cameFrom, 3, 'the ↖ of a closed tab comes back too');
  again.reopenTab(4);
  const back = again.where(SIZE)[1].tabs[0];
  assert.equal(back.place, 'ulm');
  assert.deepEqual(back.back, { place: 'lumi', spot: 0 });
  assert.equal(back.cameFrom, null, 'its ↖ names a tab that is still closed');
  again.reopenTab(3);
  assert.equal(again.where(SIZE)[1].tabs.find((t) => t.id === 4)?.cameFrom, 3);
});

test('the trail tab is kept as any tab, and the trail is not dropped when the shell is given no trail app (F19, F23)', () => {
  const ws = arranged();
  const trail = ws.openTrail();
  const { again } = comeBack(ws);
  const places = again.where(SIZE).flatMap((p) => p.tabs);
  assert.ok(places.some((t) => t.id === trail && t.app === TRAIL));
  assert.deepEqual(again.where(SIZE), ws.where(SIZE));
});

test('full screen is not kept: the window comes back without it, the tab back in its pane (S6, F23)', () => {
  const ws = arranged();
  assert.equal(ws.full(1), true);
  const { again } = comeBack(ws);
  assert.equal(again.fullScreen(), null);
  assert.deepEqual(again.where(SIZE), ws.where(SIZE));
});

test('the shell\'s setting comes back as it was left, on or off (F17, F23)', () => {
  const ws = arranged();
  assert.equal(comeBack(ws, { ...defaultSettings(), askBeforeClosingPane: false }).kept.settings.askBeforeClosingPane, false);
  assert.equal(comeBack(ws, { ...defaultSettings(), askBeforeClosingPane: true }).kept.settings.askBeforeClosingPane, true);
});

test('the theme comes back as it was chosen (F23, F27)', () => {
  const ws = arranged();
  for (const theme of ['system', 'light', 'dark', 'e-ink'] as const) {
    assert.equal(comeBack(ws, { ...defaultSettings(), theme }).kept.settings.theme, theme);
  }
});

test('a copy with no theme, or one there is not, reads as system (S9 build calls)', () => {
  const doc = saved();
  assert.equal(read({ ...doc, settings: { askBeforeClosingPane: false } })?.settings.theme, 'system');
  assert.equal(read({ ...doc, settings: { askBeforeClosingPane: false, theme: 'sepia' } })?.settings.theme, 'system');
  assert.equal(read({ ...doc, settings: { askBeforeClosingPane: false, theme: 'sepia' } })?.settings.askBeforeClosingPane, false);
});

test('the strip\'s edge and whether it is hidden come back as they were left (F23, F26)', () => {
  const ws = arranged();
  for (const stripSide of ['left', 'right', 'top', 'bottom'] as const) {
    for (const stripHidden of [false, true]) {
      const { settings } = comeBack(ws, { ...defaultSettings(), stripSide, stripHidden }).kept;
      assert.deepEqual([settings.stripSide, settings.stripHidden], [stripSide, stripHidden]);
    }
  }
});

test('a copy saved before the strip could move, or with an edge there is not, reads as left and shown (S10 build calls)', () => {
  const doc = saved();
  for (const was of [{ askBeforeClosingPane: false }, { askBeforeClosingPane: false, stripSide: 'middle', stripHidden: 'yes' }]) {
    const settings = read({ ...doc, settings: was })!.settings;
    assert.deepEqual([settings.stripSide, settings.stripHidden, settings.askBeforeClosingPane], ['left', false, false]);
  }
});

test('a setting missing, or not a yes or no, reads as the default: asking on (F23)', () => {
  const doc = saved();
  delete (doc as { settings?: unknown }).settings;
  assert.equal(read(doc)?.settings.askBeforeClosingPane, true);
  assert.equal(read({ ...doc, settings: { askBeforeClosingPane: 'no' } })?.settings.askBeforeClosingPane, true);
});

test('what is written is JSON with version 1, under the key wb.shell.arrangement (Q47)', () => {
  assert.equal(KEPT_KEY, 'wb.shell.arrangement');
  assert.equal(KEPT_VERSION, 1);
  const doc = saved();
  assert.equal(doc.version, 1);
  assert.equal(doc.settings.askBeforeClosingPane, true);
  assert.deepEqual(Object.keys(doc.arrangement).sort(), ['beside', 'clock', 'closed', 'focused', 'nextPane', 'nextTab', 'panes', 'root', 'tabs']);
});

test('nothing kept reads as nothing: the first run opens one reader at its home (F23)', () => {
  assert.equal(readKept(null, APPS, HOME), null);
});

test('a store that refuses leaves the last good copy, and the window as it is (F23)', () => {
  const ws = arranged();
  const store = memoryStore();
  assert.equal(saveKept(store, ws.snapshot(), defaultSettings()), true);
  const good = store.text;
  store.refusing = true;
  ws.close(4);
  assert.equal(saveKept(store, ws.snapshot(), defaultSettings()), false);
  assert.equal(store.text, good);
  assert.equal(ws.where(SIZE)[1].tabs.length, 2, 'the workspace is untouched');
});

test('a tab whose app no longer exists is dropped with its steps, from the grid and from the closed list (F23)', () => {
  const ws = arranged();
  ws.go(3, 'Kettle');
  ws.close(4);
  ws.openAfter(1, { app: 'notes', place: 'Index' });
  ws.close(5);
  const { kept } = comeBack(ws, defaultSettings(), ['reader', 'entry']);
  const again = createWorkspace(HOME, kept.arrangement);
  assert.deepEqual(again.where(SIZE).map((p) => p.tabs.map((t) => t.place)), [['r1'], ['baro']]);
  assert.deepEqual(again.closedList().map((c) => c.place), ['lumi'], 'the closed page is gone, the closed word stays');
  assert.equal(kept.arrangement.tabs.some((t) => t.app === 'notes'), false);
});

test('a pane left with no tabs is removed and its neighbour takes the space (F23)', () => {
  const ws = createWorkspace(reader());
  ws.openBeside(1, notes('Moss'));
  ws.openInNewPane(2, entry('baro'));
  assert.equal(ws.where(SIZE).length, 3);
  const { again } = comeBack(ws, defaultSettings(), ['reader', 'entry']);
  const [left, right, ...rest] = again.where(SIZE);
  assert.equal(rest.length, 0);
  assert.deepEqual(left.tabs.map((t) => t.place), ['r1']);
  assert.deepEqual(right.tabs.map((t) => t.place), ['baro']);
  assert.deepEqual([left.rect.width, right.rect.width], [750, 250], 'the reader had 1 of 2 and the page beside it 0.5 of its own, which the reader takes');
});

test('a pane left with no tabs that was first in its split gives its share to the next one (F23)', () => {
  const ws = createWorkspace(reader());
  ws.openBeside(1, entry('baro'));
  ws.openInNewPane(2, entry('lumi'));
  const doc = saved(ws);
  doc.arrangement.root = { kind: 'split', dir: 'row', children: [{ kind: 'pane', id: 1 }, { kind: 'pane', id: 2 }, { kind: 'pane', id: 3 }], weights: [1, 2, 3] };
  doc.arrangement.tabs[0].app = 'notes';
  doc.arrangement.tabs[1].app = READER;
  const panes = read(doc, ['reader', 'entry']);
  assert.ok(panes);
  const again = createWorkspace(HOME, panes.arrangement);
  assert.deepEqual(again.where(SIZE).map((p) => p.rect.width), [500, 500], 'the 1 goes to the next, which then has 3 of 6');
});

test('a front tab that was dropped moves to the pane\'s first tab; a pane\'s front tab that stays stays (F23)', () => {
  const ws = createWorkspace(reader());
  ws.openBeside(1, entry('baro'));
  ws.openAfter(2, notes('Moss'));
  ws.openAfter(3, entry('lumi'));
  ws.front(3);
  const { again } = comeBack(ws, defaultSettings(), ['reader', 'entry']);
  const right = again.where(SIZE)[1];
  assert.deepEqual(right.tabs.map((t) => [t.place, t.front]), [['baro', true], ['lumi', false]]);
  ws.front(4);
  const stays = comeBack(ws, defaultSettings(), ['reader', 'entry']).again.where(SIZE)[1];
  assert.deepEqual(stays.tabs.map((t) => [t.place, t.front]), [['baro', false], ['lumi', true]]);
});

test('a focus that pointed at a removed pane moves to the first pane (F23)', () => {
  const ws = createWorkspace(reader());
  ws.openBeside(1, notes('Moss'));
  ws.openInNewPane(2, entry('baro'));
  ws.focus(2);
  const { again } = comeBack(ws, defaultSettings(), ['reader', 'entry']);
  assert.deepEqual(again.where(SIZE).map((p) => p.focused), [true, false]);
  ws.focus(3);
  const kept = comeBack(ws, defaultSettings(), ['reader', 'entry']).again.where(SIZE);
  assert.deepEqual(kept.map((p) => p.focused), [false, true], 'a focus that stays stays');
});

test('a ↖ that pointed at a dropped tab is dropped, and one that pointed at a tab that stays stays (F23)', () => {
  const ws = createWorkspace(reader());
  const page = ws.openBeside(1, notes('Moss'));
  ws.openAfter(page, entry('baro'));
  ws.openAfter(1, entry('lumi'));
  const { again, kept } = comeBack(ws, defaultSettings(), ['reader', 'entry']);
  const [left, right] = again.where(SIZE);
  assert.deepEqual(left.tabs.map((t) => [t.place, t.cameFrom]), [['r1', null], ['lumi', 1]]);
  assert.deepEqual(right.tabs.map((t) => [t.place, t.cameFrom]), [['baro', null]]);
  assert.deepEqual(kept.arrangement.tabs.map((t) => [t.id, t.cameFrom]), [[1, null], [3, null], [4, 1]], 'what is kept names no tab that is gone');
});

test('the pane beside a reader that is gone is forgotten: the next word makes a new pane (F2, F23)', () => {
  const ws = createWorkspace(reader());
  ws.openBeside(1, notes('Moss'));
  const { again, kept } = comeBack(ws, defaultSettings(), ['reader', 'entry']);
  assert.deepEqual(kept.arrangement.beside, [], 'nothing is kept of a pane beside a reader that is gone');
  again.openBeside(1, entry('baro'));
  const panes = again.where(SIZE);
  assert.equal(panes.length, 2);
  assert.deepEqual(panes[1].tabs.map((t) => t.place), ['baro']);
});

test('with no reader left, one opens at its home as a new pane at the grid\'s left, in front and focused (F17, F23)', () => {
  const ws = createWorkspace(reader());
  ws.openBeside(1, entry('baro'));
  ws.openNewFromStrip(notes('Moss'));
  const { again } = comeBack(ws, defaultSettings(), ['entry', 'notes']);
  const panes = again.where(SIZE);
  assert.equal(panes.length, 3);
  assert.deepEqual(panes[0].tabs.map((t) => [t.app, t.place, t.front, t.spot]), [['reader', 'Orrin 1:1', true, 0]]);
  assert.equal(panes[0].focused, true);
  assert.equal(panes[1].focused, false);
  assert.ok(panes[0].rect.x < panes[1].rect.x);
});

test('with no reader left the new pane joins a row of columns as one more column, at the average share (F23)', () => {
  const ws = createWorkspace(reader());
  ws.openBeside(1, entry('baro'));
  ws.openInNewPane(2, entry('lumi'));
  const { again } = comeBack(ws, defaultSettings(), ['entry']);
  const panes = again.where(SIZE);
  assert.deepEqual(panes.map((p) => p.tabs[0].place), ['Orrin 1:1', 'baro', 'lumi']);
  assert.deepEqual(panes.map((p) => p.rect.width), [333, 500, 166], 'the reader takes the average share, 1 of 3');
});

test('with nothing left at all, the window opens one reader at its home (F23)', () => {
  const ws = arranged();
  const { again } = comeBack(ws, defaultSettings(), []);
  assert.deepEqual(again.where(SIZE).map((p) => p.tabs.map((t) => [t.app, t.place])), [[['reader', 'Orrin 1:1']]]);
  assert.equal(again.closedList().length, 0);
});

test('what is not JSON, has another version, or does not hold together is set aside whole: the window opens as on a first run (F23)', () => {
  assert.equal(readKept('{not json', APPS, HOME), null);
  assert.equal(readKept('', APPS, HOME), null);
  assert.equal(readKept('[]', APPS, HOME), null);
  assert.equal(readKept('null', APPS, HOME), null);
  assert.equal(read({ ...saved(), version: 2 }), null);
  assert.equal(read({ ...saved(), version: '1' }), null);
  const noVersion = saved() as Partial<ReturnType<typeof saved>>;
  delete noVersion.version;
  assert.equal(read(noVersion), null);
  assert.equal(read({ version: 1 }), null);
  assert.ok(read(saved()), 'the form unbroken reads');
});

/** What a test puts where the form does not allow it: the type is set aside for that one value. */
const wrong = (value: unknown): never => value as never;
/** The root of the arranged window, which is a split of two panes. */
const rootSplit = (a: Arrangement): Split => a.root as Split;
/** The saved arrangement with one change made to it, read back. */
function brokenBy(change: (a: Arrangement) => void, apps: string[] = APPS) {
  const doc = saved();
  change(doc.arrangement);
  return read(doc, apps);
}
/** A closed entry of the arranged window's tab 4, as it is saved, with `change` made to it; the entry is the only one closed. */
function closedBy(change: (entry: Closed) => void, apps: string[] = APPS) {
  return brokenBy((a) => {
    const [tab] = a.tabs.splice(3, 1);
    a.panes[1].tabs = a.panes[1].tabs.filter((id) => id !== 4);
    a.panes[1].front = 2;
    const entry: Closed = { tab, pane: 2, index: 2, gone: null };
    change(entry);
    a.closed = [entry];
  }, apps);
}

test('a grid that does not hold together is set aside whole (F23)', () => {
  const broken = (change: (a: Arrangement) => void) => brokenBy(change);
  assert.equal(broken((a) => { (rootSplit(a).children[1] as Leaf).id = 9; }), null, 'a pane the grid names that is not there');
  assert.equal(broken((a) => { (rootSplit(a).children[1] as Leaf).id = 1; }), null, 'a pane twice in the grid');
  assert.equal(broken((a) => { a.panes.push({ id: 7, tabs: [], front: 0 }); }), null, 'a pane with no tabs, and not in the grid');
  assert.equal(broken((a) => { a.panes.push({ id: 7, tabs: [4], front: 4 }); }), null, 'a pane the grid does not hold');
  assert.equal(broken((a) => { rootSplit(a).weights = [1]; }), null, 'a share missing');
  assert.equal(broken((a) => { rootSplit(a).weights = [1, 0]; }), null, 'a share of nothing');
  assert.equal(broken((a) => { rootSplit(a).weights = [1, -1]; }), null, 'a negative share');
  assert.equal(broken((a) => { rootSplit(a).weights = wrong([1, null]); }), null, 'a share that is not a number');
  assert.equal(broken((a) => { rootSplit(a).dir = wrong('diagonal'); }), null, 'a direction that is not one');
  assert.equal(broken((a) => { rootSplit(a).children = []; rootSplit(a).weights = []; }), null, 'a split of none');
  assert.equal(broken((a) => { rootSplit(a).children = wrong('x'); }), null, 'children that are not a list');
  assert.equal(broken((a) => { a.root = { kind: 'pane', id: 1 }; }), null, 'a grid with one pane of two');
  assert.equal(broken((a) => { a.root = wrong(null); }), null, 'no grid');
  assert.equal(broken((a) => { (a.root as { kind: string }).kind = 'grid'; }), null, 'a node of no kind');
  assert.equal(broken((a) => { a.focused = 9; }), null, 'a focus on no pane');
  assert.equal(broken((a) => { a.panes[1].front = 1; }), null, 'a front tab that is not in its pane');
  assert.equal(broken((a) => { a.panes[1].tabs.push(1); }), null, 'a tab in two panes');
  assert.equal(broken((a) => { a.panes[1].tabs.push(99); }), null, 'a tab that is not there');
  assert.equal(broken((a) => { a.tabs.pop(); }), null, 'a tab in no pane');
  assert.equal(broken((a) => { a.tabs[1].id = 1; }), null, 'two tabs with one number');
  assert.equal(broken((a) => { a.tabs[0].spot = wrong('top'); }), null, 'a spot that is not a number');
  assert.equal(broken((a) => { a.tabs[0].place = wrong(5); }), null, 'a place that is not text');
  assert.equal(broken((a) => { a.tabs[0].before = wrong([{ place: 'x' }]); }), null, 'a step with no spot');
  assert.equal(broken((a) => { a.tabs[0].after = wrong('x'); }), null, 'steps that are not a list');
  assert.equal(broken((a) => { a.tabs[0].cameFrom = wrong('x'); }), null, 'a ↖ that is not a tab number');
  assert.equal(broken((a) => { a.beside = wrong([[1]]); }), null, 'a beside pair of one');
  assert.equal(broken((a) => { a.beside = wrong('x'); }), null, 'beside that is not a list');
  assert.equal(broken((a) => { a.nextTab = -1; }), null, 'a counter that is not a count');
  assert.equal(broken((a) => { a.closed = wrong([{ tab: null, pane: 1, index: 0, gone: null }]); }), null, 'a closed entry with no tab');
  assert.equal(broken((a) => { a.closed = [{ tab: a.tabs[0], pane: 1, index: 0, gone: null }]; }), null, 'a closed tab that is also open');
  assert.equal(broken((a) => { a.closed = [{ tab: { ...a.tabs[0], id: 9 }, pane: 1, index: 0, gone: { neighbour: 1, side: wrong('up') } }]; }), null, 'a closed entry\'s place on a side that is not one');
  assert.equal(broken((a) => { a.closed = [{ tab: { ...a.tabs[0], id: 9 }, pane: wrong('x'), index: 0, gone: null }]; }), null, 'a closed entry from no pane');
});

test('a number that is a string, negative or a fraction, or a record that is null or a list, is not read, wherever one belongs (F23)', () => {
  for (const bad of ['1', -1, 1.5, null, [], {}]) {
    assert.equal(brokenBy((a) => { a.focused = wrong(bad); }), null, `a focus of ${JSON.stringify(bad)}`);
    assert.equal(brokenBy((a) => { a.nextTab = wrong(bad); }), null, `a nextTab of ${JSON.stringify(bad)}`);
    assert.equal(brokenBy((a) => { a.nextPane = wrong(bad); }), null, `a nextPane of ${JSON.stringify(bad)}`);
    assert.equal(brokenBy((a) => { a.clock = wrong(bad); }), null, `a clock of ${JSON.stringify(bad)}`);
    assert.equal(brokenBy((a) => { a.tabs[0].id = wrong(bad); }), null, `a tab number of ${JSON.stringify(bad)}`);
    assert.equal(brokenBy((a) => { a.panes[0].id = wrong(bad); }), null, `a pane number of ${JSON.stringify(bad)}`);
    assert.equal(brokenBy((a) => { (a.root as Split).children[0] = wrong({ kind: 'pane', id: bad }); }), null, `a pane in the grid numbered ${JSON.stringify(bad)}`);
    assert.equal(closedBy((entry) => { entry.index = wrong(bad); }), null, `a closed entry's index of ${JSON.stringify(bad)}`);
    assert.equal(closedBy((entry) => { entry.pane = wrong(bad); }), null, `a closed entry's pane of ${JSON.stringify(bad)}`);
  }
  for (const bad of ['1', null, [], {}]) {
    assert.equal(brokenBy((a) => { a.tabs[0].touched = wrong(bad); }), null, `a touch of ${JSON.stringify(bad)}`);
    assert.equal(brokenBy((a) => { a.tabs[1].spot = wrong(bad); }), null, `a spot of ${JSON.stringify(bad)}`);
    assert.equal(brokenBy((a) => { a.tabs[2].before = wrong([{ place: 'x', spot: bad }]); }), null, `a step's spot of ${JSON.stringify(bad)}`);
  }
  for (const bad of [null, 5, 'x', []]) {
    assert.equal(brokenBy((a) => { a.tabs = wrong([bad, ...a.tabs.slice(1)]); }), null, `a tab that is ${JSON.stringify(bad)}`);
    assert.equal(brokenBy((a) => { a.panes[0] = wrong(bad); }), null, `a pane that is ${JSON.stringify(bad)}`);
    assert.equal(brokenBy((a) => { a.closed = wrong([bad]); }), null, `a closed entry that is ${JSON.stringify(bad)}`);
  }
  assert.equal(read(wrong([])), null, 'a whole copy that is a list');
  assert.equal(brokenBy((a) => { a.panes = wrong({}); }), null, 'panes that are not a list');
  assert.equal(brokenBy((a) => { a.tabs = wrong({}); }), null, 'tabs that are not a list');
  assert.equal(brokenBy((a) => { a.closed = wrong({}); }), null, 'a closed list that is not a list');
});

test('a spot may be negative or a fraction (a scroll that overshoots), and a place is any text; a place or an app that is not text is not read (F23)', () => {
  const doc = saved();
  doc.arrangement.tabs[1].spot = -12.5;
  doc.arrangement.tabs[2].before = [{ place: 'x', spot: 0.5 }];
  const kept = read(doc);
  assert.equal(kept?.arrangement.tabs.find((t) => t.id === 2)?.spot, -12.5);
  assert.deepEqual(kept?.arrangement.tabs.find((t) => t.id === 3)?.before, [{ place: 'x', spot: 0.5 }]);
  assert.equal(brokenBy((a) => { a.tabs[0].app = wrong(5); }), null, 'an app that is not text');
  assert.equal(brokenBy((a) => { a.tabs[2].before = wrong([{ place: 5, spot: 0 }]); }), null, 'a step\'s place that is not text');
  assert.equal(brokenBy((a) => { a.tabs[2].after = wrong([null]); }), null, 'a step that is nothing');
});

test('a pane whose tabs are not all whole numbers, or whose front is not one, is not read (F23)', () => {
  assert.equal(brokenBy((a) => { a.panes[1].tabs = wrong([2, 'x', 4]); }), null);
  assert.equal(brokenBy((a) => { a.panes[1].tabs = wrong([2, 1.5, 4]); }), null);
  assert.equal(brokenBy((a) => { a.panes[1].tabs = wrong([2, 3, -1]); }), null);
  assert.equal(brokenBy((a) => { a.panes[1].tabs = wrong('2,3,4'); }), null);
  assert.equal(brokenBy((a) => { a.panes[1].front = wrong('2'); }), null);
  assert.equal(brokenBy((a) => { a.panes[1].front = wrong(null); }), null);
});

test('a tab in no pane, or a pane that is not in the grid, is not read, though nothing else is wrong (F23)', () => {
  assert.equal(brokenBy((a) => { a.panes[1].tabs = [2, 3]; a.panes[1].front = 2; }), null, 'tab 4 is open and in no pane');
  assert.equal(brokenBy((a) => {
    a.panes[1].tabs = [2, 3];
    a.panes[1].front = 2;
    a.panes.push({ id: 5, tabs: [4], front: 4 });
    a.nextPane = 6;
  }), null, 'a pane that holds tab 4 and is not in the grid');
});

test('a number that is too large to be one (1e999 reads as infinity) is not read as a spot, a touch, a share or a clock (F23)', () => {
  const text = JSON.stringify(saved());
  const infinite = (from: string, to: string) => {
    assert.ok(text.includes(from), `${from} is in the copy`);
    return readKept(text.replace(from, to), APPS, HOME);
  };
  assert.ok(infinite('"spot":0', '"spot":5'), 'a spot that is finite reads');
  assert.equal(infinite('"spot":0', '"spot":1e999'), null, 'a spot of infinity');
  assert.equal(infinite('"touched":1', '"touched":1e999'), null, 'a touch of infinity');
  assert.equal(infinite('"weights":[1,1]', '"weights":[1,1e999]'), null, 'a share of infinity');
  assert.equal(infinite('"clock":6', '"clock":1e999'), null, 'a clock of infinity');
});

test('a pane\'s tab that is not a tab of the arrangement is not read, though the counts agree (F23)', () => {
  assert.equal(brokenBy((a) => { a.panes[1].tabs = [2, 3, 99]; }), null, 'tab 4 is in no pane and 99 is no tab');
  assert.equal(brokenBy((a) => { a.panes[1].tabs = [2, 3, 5]; a.panes[1].front = 2; }), null, 'a number that only a closed tab has is no open tab');
});

test('two panes with one number, or two tabs with one number, open or closed, are not read (F23)', () => {
  assert.equal(brokenBy((a) => { a.panes[1].id = 1; }), null, 'two panes numbered 1, the grid naming 1 and 2');
  assert.equal(brokenBy((a) => {
    a.panes = [{ id: 1, tabs: [1], front: 1 }, { id: 1, tabs: [2, 3, 4], front: 2 }];
    a.root = { kind: 'split', dir: 'row', children: [{ kind: 'pane', id: 1 }, { kind: 'pane', id: 1 }], weights: [1, 1] };
  }), null, 'two panes numbered 1 that the grid names twice');
  assert.equal(brokenBy((a) => { a.tabs[3].id = 3; a.panes[1].tabs = [2, 3, 3]; a.panes[1].front = 2; }), null, 'two open tabs numbered 3');
  assert.equal(brokenBy((a) => { a.panes[1].tabs = [2, 3, 3]; a.panes[1].front = 2; }), null, 'a pane naming one tab twice, tab 4 in no pane');
  assert.equal(brokenBy((a) => { (rootSplit(a).children[1] as Leaf).id = 1; a.beside = []; }), null, 'a pane twice in the grid, pane 2 held by no grid');
  assert.equal(brokenBy((a) => {
    const [tab] = a.tabs.splice(3, 1);
    a.panes[1].tabs = [2, 3];
    a.closed = [{ tab, pane: 2, index: 2, gone: null }, { tab: { ...tab }, pane: 2, index: 2, gone: null }];
  }), null, 'two closed tabs numbered 4');
});

test('a closed entry that is whole reads, whatever side it names of the four; one that is not whole does not (F23)', () => {
  for (const side of ['left', 'right', 'top', 'bottom'] as const) {
    const kept = closedBy((entry) => { entry.gone = { neighbour: 1, side }; });
    assert.deepEqual(kept?.arrangement.closed.map((c) => c.gone), [{ neighbour: 1, side }], side);
  }
  assert.equal(closedBy((entry) => { entry.gone = null; })?.arrangement.closed[0].gone, null, 'a closed tab that left no pane behind');
  for (const side of ['up', 'Left', '', 'middle', 5, null]) {
    assert.equal(closedBy((entry) => { entry.gone = wrong({ neighbour: 1, side }); }), null, `a side of ${JSON.stringify(side)}`);
  }
  assert.equal(closedBy((entry) => { entry.gone = wrong({ neighbour: 1 }); }), null, 'a gone with no side');
  assert.equal(closedBy((entry) => { entry.gone = wrong({ side: 'left' }); }), null, 'a gone with no neighbour');
  assert.equal(closedBy((entry) => { entry.gone = wrong({ neighbour: -1, side: 'left' }); }), null, 'a neighbour that is negative');
  assert.equal(closedBy((entry) => { entry.gone = wrong({ neighbour: '1', side: 'left' }); }), null, 'a neighbour that is text');
  assert.equal(closedBy((entry) => { entry.gone = wrong({ neighbour: 1.5, side: 'left' }); }), null, 'a neighbour that is a fraction');
  for (const gone of [5, 'left', [], [1, 'left'], true]) {
    assert.equal(closedBy((entry) => { entry.gone = wrong(gone); }), null, `a gone that is ${JSON.stringify(gone)}`);
  }
  const noGone = JSON.parse(JSON.stringify(saved()));
  noGone.arrangement.closed = [{ tab: { ...noGone.arrangement.tabs[3], id: 9 }, pane: 2, index: 0 }];
  noGone.arrangement.nextTab = 10;
  assert.equal(read(noGone), null, 'a closed entry with no gone at all');
});

test('a beside pair that is not two panes of the grid is not read (F2, F23)', () => {
  assert.ok(brokenBy((a) => { a.beside = [[1, 2]]; }), 'two panes of the grid reads');
  assert.equal(brokenBy((a) => { a.beside = wrong([[1, 2, 2]]); }), null, 'a pair of three');
  assert.equal(brokenBy((a) => { a.beside = wrong([[1, 2, 1]]); }), null, 'a pair of three, the first two good');
  assert.equal(brokenBy((a) => { a.beside = wrong([[]]); }), null, 'a pair of none');
  assert.equal(brokenBy((a) => { a.beside = wrong(['12']); }), null, 'a pair that is text');
  assert.equal(brokenBy((a) => { a.beside = wrong([{ 0: 1, 1: 2, length: 2 }]); }), null, 'a pair that is not a list');
  assert.equal(brokenBy((a) => { a.beside = wrong([[1, '2']]); }), null, 'a target that is text');
  assert.equal(brokenBy((a) => { a.beside = wrong([['1', 2]]); }), null, 'a source that is text');
  assert.equal(brokenBy((a) => { a.beside = [[1, -2]]; }), null, 'a target below nothing');
  assert.equal(brokenBy((a) => { a.beside = [[-1, 2]]; }), null, 'a source below nothing');
  assert.equal(brokenBy((a) => { a.beside = [[1, 9]]; }), null, 'a pane beside that is not in the grid');
  assert.equal(brokenBy((a) => { a.beside = [[9, 2]]; }), null, 'a reader\'s pane that is not in the grid');
});

test('a split with a child that cannot be read is not read, however deep (F23)', () => {
  assert.equal(brokenBy((a) => { rootSplit(a).children[1] = wrong({ kind: 'pane', id: 'x' }); }), null, 'a second child that is a pane with a bad number');
  assert.equal(brokenBy((a) => { rootSplit(a).children[0] = wrong(null); }), null, 'a first child that is nothing');
  assert.equal(brokenBy((a) => { rootSplit(a).children[1] = wrong('pane'); }), null, 'a child that is text');
  assert.equal(brokenBy((a) => {
    rootSplit(a).children[1] = { kind: 'split', dir: 'column', children: [{ kind: 'pane', id: 2 }, wrong({ kind: 'split', dir: 'row', children: [], weights: [] })], weights: [1, 1] };
  }), null, 'a child of a child that is an empty split');
  assert.ok(brokenBy((a) => {
    rootSplit(a).children[1] = { kind: 'split', dir: 'column', children: [{ kind: 'pane', id: 2 }], weights: [1] };
  }), 'a split of one child reads, and is tidied away');
});

test('a copy whose counters are not above every tab and pane number in it is not read, closed entries included (F23)', () => {
  assert.ok(brokenBy((a) => { a.nextTab = 5; a.nextPane = 3; }), 'one above every number reads');
  assert.equal(brokenBy((a) => { a.nextTab = 4; }), null, 'a nextTab that an open tab has');
  assert.equal(brokenBy((a) => { a.nextTab = 2; }), null, 'a nextTab below open tabs');
  assert.equal(brokenBy((a) => { a.nextPane = 2; }), null, 'a nextPane that an open pane has');
  assert.equal(brokenBy((a) => { a.nextPane = 1; }), null, 'a nextPane below open panes');
  assert.ok(closedBy((entry) => { entry.pane = 2; }), 'a closed tab from pane 2 reads');
  assert.equal(closedBy((entry) => { entry.tab.id = 7; }), null, 'a closed tab numbered 7, the counter 5');
  assert.equal(closedBy((entry) => { entry.pane = 3; }), null, 'a closed tab from pane 3, the counter 3');
  assert.equal(closedBy((entry) => { entry.pane = 5; }), null, 'a closed tab from pane 5, the counter 3');
  assert.equal(brokenBy((a) => { a.clock = 0; }), null, 'a clock below what a tab was touched at');
});

test('a copy that cannot be read because reading it throws is set aside whole, as a first run, not an error in the window (F23)', () => {
  const depth = 200_000;
  const deep = '{"kind":"split","dir":"row","weights":[1],"children":['.repeat(depth) + '{"kind":"pane","id":1}' + ']}'.repeat(depth);
  const doc = saved();
  doc.arrangement.root = wrong('DEEP');
  const text = JSON.stringify(doc).replace('"DEEP"', deep);
  assert.ok(text.includes('"children":[{"kind":"split"'), 'the deep grid is in the copy');
  const store = memoryStore(text);
  assert.equal(readKept(store.load(), APPS, HOME), null);
  assert.equal(store.text, text, 'the copy is left as it was until the next save replaces it');
});

test('createWorkspace(first, kept) never changes the arrangement it is given, nor does the workspace change it later (F23)', () => {
  const given = arranged().snapshot();
  const before = structuredClone(given);
  const ws = createWorkspace(HOME, given);
  assert.deepEqual(given, before, 'making the workspace changes nothing');
  ws.go(2, 'tavi');
  ws.setSpot(1, 90);
  ws.close(4);
  ws.drop({ kind: 'tab', tab: 3 }, { kind: 'edge', pane: 1, side: 'bottom' }, SIZE);
  ws.resize('/0', 300, SIZE);
  ws.openInNewPane(1, entry('zinn'));
  assert.deepEqual(given, before, 'working in it changes nothing');
  given.tabs[0].place = 'changed';
  given.panes[0].tabs.push(9);
  assert.equal(ws.snapshot().tabs[0].place, 'r1', 'changing what was given does not change the workspace');
});

test('a reader added when none is left has no steps, takes the next two numbers, and the touch after the last (F17, F23)', () => {
  const ws = arranged();
  const kept = readKept(JSON.stringify({ version: 1, arrangement: ws.snapshot(), settings: defaultSettings() }), ['entry', 'notes'], HOME);
  assert.ok(kept);
  const [reader] = kept.arrangement.tabs;
  assert.deepEqual(reader, { id: 5, app: 'reader', place: 'Orrin 1:1', spot: 0, cameFrom: null, touched: 7, before: [], after: [] });
  assert.deepEqual(kept.arrangement.panes[0], { id: 3, tabs: [5], front: 5 });
  assert.equal(kept.arrangement.nextTab, 6);
  assert.equal(kept.arrangement.nextPane, 4);
  assert.equal(kept.arrangement.clock, 7);
  assert.equal(kept.arrangement.focused, 3);
  const again = createWorkspace(HOME, kept.arrangement);
  assert.equal(again.openInNewPane(5, entry('zinn')), 6, 'the next tab is 6');
  assert.equal(again.where(SIZE).map((p) => p.id).includes(4), true, 'and the next pane is 4');
});

test('a reader added to a window of one pane, or to a column, goes in a new column at the left; to a row, as one more column (F17, F23)', () => {
  const one = comeBack(createWorkspace(entry('baro')), defaultSettings(), ['entry']).again.where(SIZE);
  assert.deepEqual(one.map((p) => [p.tabs[0].app, p.rect.x, p.rect.width]), [['reader', 0, 500], ['entry', 501, 500]], 'one pane: the reader takes half, at the left');

  const column = createWorkspace(entry('baro'));
  const second = column.openInNewPane(1, entry('lumi'));
  assert.equal(column.drop({ kind: 'tab', tab: second }, { kind: 'edge', pane: 1, side: 'bottom' }, SIZE), true);
  assert.equal(column.where(SIZE)[0].rect.width, 1001, 'a column of two panes fills the window');
  const stacked = comeBack(column, defaultSettings(), ['entry']).again.where(SIZE);
  assert.equal(stacked.length, 3);
  assert.deepEqual(stacked.map((p) => [p.tabs[0].app, p.rect.x, p.rect.width]), [['reader', 0, 500], ['entry', 501, 500], ['entry', 501, 500]], 'a column: the reader at the left, the column to its right');
  assert.equal(stacked[0].rect.height, 600, 'the reader fills the left side');
});

test('a pane with no tabs in what was kept sets it aside whole, not mended (F23)', () => {
  const doc = saved();
  doc.arrangement.panes[1].tabs = [];
  assert.equal(read(doc), null);
});
