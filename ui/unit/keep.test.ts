// Keeping the arrangement (design/features/frame, F23; S8 build calls), through the in-memory store: save, make a new
// workspace from what was saved, and every query answers the same; and each thing a read drops or mends. No window.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorkspace, READER, TRAIL } from '../src/shell/workspace.ts';
import type { Arrangement, Workspace } from '../src/shell/workspace.ts';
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
  assert.equal(comeBack(ws, { askBeforeClosingPane: false }).kept.settings.askBeforeClosingPane, false);
  assert.equal(comeBack(ws, { askBeforeClosingPane: true }).kept.settings.askBeforeClosingPane, true);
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

test('a grid that does not hold together is set aside whole (F23)', () => {
  const broken = (change: (a: any) => void) => {
    const doc = saved();
    change(doc.arrangement);
    return read(doc);
  };
  assert.equal(broken((a) => { a.root.children[1].id = 9; }), null, 'a pane the grid names that is not there');
  assert.equal(broken((a) => { a.root.children[1].id = 1; }), null, 'a pane twice in the grid');
  assert.equal(broken((a) => { a.panes.push({ id: 7, tabs: [], front: 0 }); }), null, 'a pane with no tabs, and not in the grid');
  assert.equal(broken((a) => { a.panes.push({ id: 7, tabs: [4], front: 4 }); }), null, 'a pane the grid does not hold');
  assert.equal(broken((a) => { a.root.weights = [1]; }), null, 'a share missing');
  assert.equal(broken((a) => { a.root.weights = [1, 0]; }), null, 'a share of nothing');
  assert.equal(broken((a) => { a.root.weights = [1, -1]; }), null, 'a negative share');
  assert.equal(broken((a) => { a.root.weights = [1, null]; }), null, 'a share that is not a number');
  assert.equal(broken((a) => { a.root.dir = 'diagonal'; }), null, 'a direction that is not one');
  assert.equal(broken((a) => { a.root.children = []; a.root.weights = []; }), null, 'a split of none');
  assert.equal(broken((a) => { a.root.children = 'x'; }), null, 'children that are not a list');
  assert.equal(broken((a) => { a.root = { kind: 'pane', id: 1 }; }), null, 'a grid with one pane of two');
  assert.equal(broken((a) => { a.root = null; }), null, 'no grid');
  assert.equal(broken((a) => { a.root.kind = 'grid'; }), null, 'a node of no kind');
  assert.equal(broken((a) => { a.focused = 9; }), null, 'a focus on no pane');
  assert.equal(broken((a) => { a.panes[1].front = 1; }), null, 'a front tab that is not in its pane');
  assert.equal(broken((a) => { a.panes[1].tabs.push(1); }), null, 'a tab in two panes');
  assert.equal(broken((a) => { a.panes[1].tabs.push(99); }), null, 'a tab that is not there');
  assert.equal(broken((a) => { a.tabs.pop(); }), null, 'a tab in no pane');
  assert.equal(broken((a) => { a.tabs[1].id = 1; }), null, 'two tabs with one number');
  assert.equal(broken((a) => { a.tabs[0].spot = 'top'; }), null, 'a spot that is not a number');
  assert.equal(broken((a) => { a.tabs[0].place = 5; }), null, 'a place that is not text');
  assert.equal(broken((a) => { a.tabs[0].before = [{ place: 'x' }]; }), null, 'a step with no spot');
  assert.equal(broken((a) => { a.tabs[0].after = 'x'; }), null, 'steps that are not a list');
  assert.equal(broken((a) => { a.tabs[0].cameFrom = 'x'; }), null, 'a ↖ that is not a tab number');
  assert.equal(broken((a) => { a.beside = [[1]]; }), null, 'a beside pair of one');
  assert.equal(broken((a) => { a.beside = 'x'; }), null, 'beside that is not a list');
  assert.equal(broken((a) => { a.nextTab = -1; }), null, 'a counter that is not a count');
  assert.equal(broken((a) => { a.closed = [{ tab: null, pane: 1, index: 0, gone: null }]; }), null, 'a closed entry with no tab');
  assert.equal(broken((a) => { a.closed = [{ tab: a.tabs[0], pane: 1, index: 0, gone: null }]; }), null, 'a closed tab that is also open');
  assert.equal(broken((a) => { a.closed = [{ tab: { ...a.tabs[0], id: 9 }, pane: 1, index: 0, gone: { neighbour: 1, side: 'up' } }]; }), null, 'a closed entry\'s place on a side that is not one');
  assert.equal(broken((a) => { a.closed = [{ tab: { ...a.tabs[0], id: 9 }, pane: 'x', index: 0, gone: null }]; }), null, 'a closed entry from no pane');
});

test('a pane with no tabs in what was kept sets it aside whole, not mended (F23)', () => {
  const doc = saved();
  doc.arrangement.panes[1].tabs = [];
  assert.equal(read(doc), null);
});
