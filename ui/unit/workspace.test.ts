// The frame's rules, tested at the workspace (design/features/frame, items F1, F2, F3, F6, F16, F22): no window, only its
// commands and its one query. The apps and places are the test app's made-up names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorkspace, READER } from '../src/shell/workspace.ts';
import { boxCount, LAYOUT_NAMES } from '../src/shell/workspace.ts';
import type { LayoutName, PaneView, Workspace } from '../src/shell/workspace.ts';

const SIZE = { width: 1001, height: 600 };
const reader = (place = 'r1') => ({ app: READER, place });
const entry = (place: string) => ({ app: 'entry', place });
const notes = (place = 'Index') => ({ app: 'notes', place });

/** A workspace with its first reader tab, whose id is 1. */
function start() {
  const ws = createWorkspace(reader());
  return { ws, first: 1 };
}
const panes = (ws: Workspace) => ws.where(SIZE);
const paneOf = (ws: Workspace, tab: number): PaneView => {
  const p = panes(ws).find((v) => v.tabs.some((t) => t.id === tab));
  assert.ok(p, `tab ${tab} is not open`);
  return p;
};
const places = (p: PaneView) => p.tabs.map((t) => t.place);
const frontOf = (p: PaneView) => p.tabs.find((t) => t.front)?.place;

test('the window starts with one pane holding one reader tab, in front', () => {
  const { ws } = start();
  const [only, ...rest] = panes(ws);
  assert.equal(rest.length, 0);
  assert.deepEqual(places(only), ['r1']);
  assert.equal(frontOf(only), 'r1');
  assert.deepEqual(only.rect, { x: 0, y: 0, ...SIZE });
});

test('a word opens its entry in a new pane to the right of the reader, which keeps its tab (F1)', () => {
  const { ws, first } = start();
  const e = ws.openBeside(first, entry('baro'));
  const [left, right, ...rest] = panes(ws);
  assert.equal(rest.length, 0);
  assert.deepEqual(places(left), ['r1']);
  assert.deepEqual(places(right), ['baro']);
  assert.ok(left.rect.x < right.rect.x, 'the entry is to the right');
  assert.equal(paneOf(ws, e).id, right.id);
  assert.equal(right.focused, true);
});

test('the pane beside is made once, then reused for every later word, even after other tabs join it (F2)', () => {
  const { ws, first } = start();
  ws.openBeside(first, entry('baro'));
  ws.openBeside(first, entry('lumi'));
  assert.equal(panes(ws).length, 2);
  const note = ws.openAfter(paneOf(ws, 2).tabs[0].id, notes('Moss'));
  assert.equal(paneOf(ws, note).tabs.length, 3);
  ws.openBeside(first, entry('baro'));
  const [, right] = panes(ws);
  assert.equal(panes(ws).length, 2);
  assert.deepEqual(places(right), ['baro', 'Moss', 'lumi', 'baro']);
  assert.equal(frontOf(right), 'baro', 'the same word again is a new tab, in front');
  assert.equal(right.tabs.filter((t) => t.front).length, 1);
});

test('when the pane beside is closed, the next word makes it again', () => {
  const { ws, first } = start();
  const e = ws.openBeside(first, entry('baro'));
  assert.ok(ws.close(e));
  assert.equal(panes(ws).length, 1);
  ws.openBeside(first, entry('lumi'));
  assert.equal(panes(ws).length, 2);
  assert.deepEqual(places(panes(ws)[1]), ['lumi']);
});

test('readers in one pane share the pane beside it; a reader in its own pane gets a pane of its own beside it', () => {
  const { ws, first } = start();
  ws.openBeside(first, entry('baro'));
  const r2 = ws.openAfter(first, reader('r2'));
  ws.openBeside(r2, entry('lumi'));
  assert.deepEqual(panes(ws).map(places), [['r1', 'r2'], ['baro', 'lumi']]);
  const r3 = ws.openNewFromStrip(reader('r3'));
  ws.openBeside(r3, entry('tesi'));
  assert.deepEqual(panes(ws).map(places), [['r1', 'r2'], ['baro', 'lumi'], ['r3'], ['tesi']]);
});

test('a link opens a new tab in the same pane, just after the one it came from, in front, remembering it (F3)', () => {
  const { ws, first } = start();
  const a = ws.openBeside(first, entry('baro'));
  const b = ws.openAfter(a, entry('lumi'));
  const c = ws.openAfter(a, notes('Moss'));
  const pane = paneOf(ws, a);
  assert.deepEqual(places(pane), ['baro', 'Moss', 'lumi']);
  assert.equal(frontOf(pane), 'Moss');
  assert.equal(pane.tabs.find((t) => t.id === c)?.cameFrom, a);
  assert.equal(pane.tabs.find((t) => t.id === b)?.cameFrom, a);
  assert.equal(panes(ws).length, 2, 'no new pane');
});

test('the tab it came from is not offered once that tab is closed, and is again when it is reopened', () => {
  const { ws, first } = start();
  const a = ws.openBeside(first, entry('baro'));
  const b = ws.openAfter(a, entry('lumi'));
  ws.close(a);
  assert.equal(paneOf(ws, b).tabs.find((t) => t.id === b)?.cameFrom, null);
  ws.reopen();
  assert.equal(paneOf(ws, b).tabs.find((t) => t.id === b)?.cameFrom, a);
});

test('clicking an app in the strip brings its most recently fronted tab forward where it is, and focuses its pane (F6)', () => {
  const { ws, first } = start();
  const n1 = ws.openFromStrip(notes('Index'));
  const n2 = ws.openAfter(n1, notes('Moss'));
  ws.openAfter(n2, notes('Harbor'));
  ws.front(n2);
  ws.front(first);
  assert.equal(ws.openFromStrip(notes()), n2);
  const pane = paneOf(ws, n2);
  assert.equal(frontOf(pane), 'Moss');
  assert.equal(pane.focused, true);
  assert.equal(panes(ws).length, 2);
});

test('an app with no tab open opens as a new pane to the right of the focused pane (F6)', () => {
  const { ws, first } = start();
  const n = ws.openFromStrip(notes());
  const [left, right] = panes(ws);
  assert.equal(paneOf(ws, first).id, left.id);
  assert.equal(paneOf(ws, n).id, right.id);
  assert.equal(right.focused, true);
  const s = ws.openFromStrip(entry('home'));
  const rows = panes(ws);
  assert.equal(rows.length, 3, 'beside the focused pane, which is now the Notes pane');
  assert.equal(rows[2].tabs[0].id, s);
});

test('"New one" always opens another, in a new pane to the right of the focused pane (F6)', () => {
  const { ws, first } = start();
  const n = ws.openFromStrip(notes());
  ws.focus(paneOf(ws, first).id);
  const again = ws.openNewFromStrip(notes());
  assert.notEqual(again, n);
  const rows = panes(ws);
  assert.deepEqual(rows.map((p) => places(p)), [['r1'], ['Index'], ['Index']], 'between the reader and the first Notes');
  assert.equal(rows[1].tabs[0].id, again);
});

test('switching a chip puts that tab in front and focuses its pane, and no other pane changes (F22)', () => {
  const { ws, first } = start();
  const a = ws.openBeside(first, entry('baro'));
  ws.openAfter(a, entry('lumi'));
  ws.focus(paneOf(ws, first).id);
  const before = panes(ws)[0];
  ws.front(a);
  const [left, right] = panes(ws);
  assert.equal(frontOf(right), 'baro');
  assert.equal(right.focused, true);
  assert.equal(left.focused, false);
  assert.deepEqual(left.tabs, before.tabs.map((t) => ({ ...t })));
});

test('a tab keeps its scroll spot while another is in front, and a switch tells the window', () => {
  const { ws, first } = start();
  const a = ws.openBeside(first, entry('baro'));
  const b = ws.openAfter(a, entry('lumi'));
  ws.setSpot(a, 340);
  let told = 0;
  ws.subscribe(() => told++);
  ws.front(a);
  assert.equal(told, 1);
  ws.front(a);
  assert.equal(told, 1, 'nothing changed, nothing to draw');
  ws.setSpot(a, 400);
  assert.equal(told, 1, 'a spot is remembered silently');
  const tabs = paneOf(ws, a).tabs;
  assert.equal(tabs.find((t) => t.id === a)?.spot, 400);
  assert.equal(tabs.find((t) => t.id === b)?.spot, 0);
});

test('closing a front tab brings its neighbour forward; the other tabs are as they were (F16)', () => {
  const { ws, first } = start();
  const a = ws.openBeside(first, entry('baro'));
  const b = ws.openAfter(a, entry('lumi'));
  ws.openAfter(b, entry('tesi'));
  ws.front(b);
  assert.ok(ws.close(b));
  const pane = paneOf(ws, a);
  assert.deepEqual(places(pane), ['baro', 'tesi']);
  assert.equal(frontOf(pane), 'tesi');
});

test('Ctrl+Shift+T brings the last closed tab back in its pane at its old place, in front, at its spot, with its origin (F16)', () => {
  const { ws, first } = start();
  const a = ws.openBeside(first, entry('baro'));
  const b = ws.openAfter(a, entry('lumi'));
  const c = ws.openAfter(b, entry('tesi'));
  ws.setSpot(b, 215);
  ws.close(b);
  assert.equal(ws.reopen(), b);
  const pane = paneOf(ws, a);
  assert.deepEqual(pane.tabs.map((t) => t.id), [a, b, c]);
  const back = pane.tabs[1];
  assert.equal(back.front, true);
  assert.equal(back.spot, 215);
  assert.equal(back.cameFrom, a);
  assert.equal(pane.focused, true);
  assert.equal(ws.reopen(), null, 'nothing more was closed');
});

test('tabs reopen last closed first, each where it was', () => {
  const { ws, first } = start();
  const a = ws.openBeside(first, entry('baro'));
  const b = ws.openAfter(a, entry('lumi'));
  const c = ws.openAfter(b, entry('tesi'));
  ws.close(a);
  ws.close(c);
  assert.equal(ws.reopen(), c);
  assert.equal(ws.reopen(), a);
  assert.deepEqual(paneOf(ws, a).tabs.map((t) => t.id), [a, b, c]);
});

test('a pane whose last tab closes is removed and its neighbour takes the space (F16)', () => {
  const { ws, first } = start();
  const e = ws.openBeside(first, entry('baro'));
  ws.close(e);
  const [only, ...rest] = panes(ws);
  assert.equal(rest.length, 0);
  assert.deepEqual(only.rect, { x: 0, y: 0, ...SIZE });
  assert.equal(only.focused, true);
});

test('a closed pane comes back as a new pane on the same side of the same neighbour (F16)', () => {
  const { ws, first } = start();
  const e = ws.openBeside(first, entry('baro'));
  const n = ws.openFromStrip(notes());
  assert.deepEqual(panes(ws).map(places), [['r1'], ['baro'], ['Index']]);
  ws.close(e);
  assert.deepEqual(panes(ws).map(places), [['r1'], ['Index']]);
  assert.equal(ws.reopen(), e);
  assert.deepEqual(panes(ws).map(places), [['r1'], ['baro'], ['Index']]);
  assert.equal(paneOf(ws, e).focused, true);
  assert.equal(paneOf(ws, n).focused, false);
});

test("a pane that sat on a neighbour's left comes back on its left (F16)", () => {
  const { ws, first } = start();
  const r2 = ws.openNewFromStrip(reader('r2'));
  assert.deepEqual(panes(ws).map(places), [['r1'], ['r2']]);
  assert.equal(ws.close(first), true);
  assert.deepEqual(panes(ws).map(places), [['r2']]);
  assert.equal(ws.reopen(), first);
  assert.deepEqual(panes(ws).map(places), [['r1'], ['r2']]);
  assert.equal(paneOf(ws, r2).focused, false);
});

test('a pane\'s tabs closed one by one come back into one pane, in order', () => {
  const { ws, first } = start();
  const a = ws.openBeside(first, entry('baro'));
  const b = ws.openAfter(a, entry('lumi'));
  ws.close(a);
  ws.close(b);
  assert.equal(panes(ws).length, 1);
  ws.reopen();
  ws.reopen();
  const rows = panes(ws);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[1].tabs.map((t) => t.id), [a, b]);
});

test('the last reader cannot be closed, and says so in its view; another reader can', () => {
  const { ws, first } = start();
  assert.equal(panes(ws)[0].tabs[0].closable, false);
  assert.equal(ws.close(first), false);
  assert.equal(panes(ws).length, 1);
  const r2 = ws.openAfter(first, reader('r2'));
  assert.ok(panes(ws)[0].tabs.every((t) => t.closable));
  assert.equal(ws.close(first), true);
  assert.equal(ws.close(r2), false);
  assert.equal(ws.reopen(), first);
});

test('a tab that is not a reader is always closable, and closing a tab twice does nothing the second time', () => {
  const { ws, first } = start();
  const e = ws.openBeside(first, entry('baro'));
  assert.equal(ws.close(e), true);
  assert.equal(ws.close(e), false);
});

test('panes share the window with a hairline between them and nothing left over', () => {
  const { ws, first } = start();
  ws.openBeside(first, entry('baro'));
  ws.openFromStrip(notes());
  const rows = panes(ws);
  assert.equal(rows.length, 3);
  const widths = rows.map((p) => p.rect.width);
  assert.equal(widths.reduce((a, b) => a + b, 0) + 2, SIZE.width);
  assert.equal(rows[1].rect.x, rows[0].rect.x + rows[0].rect.width + 1);
  assert.equal(rows[2].rect.x + rows[2].rect.width, SIZE.width);
  assert.ok(rows.every((p) => p.rect.height === SIZE.height));
});

test('subscribers hear every change to what is drawn and can stop listening', () => {
  const { ws, first } = start();
  let told = 0;
  const stop = ws.subscribe(() => told++);
  const e = ws.openBeside(first, entry('baro'));
  ws.close(e);
  ws.reopen();
  assert.equal(told, 3);
  stop();
  ws.close(e);
  assert.equal(told, 3);
});

// ---- S2: a tab's steps (F4) and opening at a step's spot (F5) ----

const viewOf = (ws: Workspace, tab: number) => {
  const view = paneOf(ws, tab).tabs.find((t) => t.id === tab);
  assert.ok(view, `tab ${tab} is not open`);
  return view;
};

test('going somewhere in place changes the tab\'s place and nothing else; the new place starts at the top (F4)', () => {
  const { ws, first } = start();
  ws.openBeside(first, entry('baro'));
  ws.setSpot(first, 300);
  assert.equal(ws.go(first, 'r2'), true);
  const view = viewOf(ws, first);
  assert.equal(view.place, 'r2');
  assert.equal(view.app, 'reader');
  assert.equal(view.spot, 0);
  assert.deepEqual(panes(ws).map(places), [['r2'], ['baro']]);
});

test('← returns to the step before at its exact spot, and → goes forward again at its exact spot (F4)', () => {
  const { ws, first } = start();
  ws.setSpot(first, 300);
  ws.go(first, 'r2');
  ws.setSpot(first, 125);
  ws.go(first, 'r3');
  assert.deepEqual(viewOf(ws, first).back, { place: 'r2', spot: 125 });
  assert.equal(viewOf(ws, first).forward, null);

  assert.equal(ws.back(first), true);
  assert.deepEqual([viewOf(ws, first).place, viewOf(ws, first).spot], ['r2', 125]);
  assert.deepEqual(viewOf(ws, first).forward, { place: 'r3', spot: 0 });
  assert.equal(ws.back(first), true);
  assert.deepEqual([viewOf(ws, first).place, viewOf(ws, first).spot], ['r1', 300]);
  assert.equal(viewOf(ws, first).back, null);
  assert.equal(ws.back(first), false, 'nothing before the first step');

  assert.equal(ws.forward(first), true);
  assert.deepEqual([viewOf(ws, first).place, viewOf(ws, first).spot], ['r2', 125]);
  assert.equal(ws.forward(first), true);
  assert.equal(viewOf(ws, first).place, 'r3');
  assert.equal(ws.forward(first), false, 'nothing after the last step');
});

test('a spot left at while going back is the one → returns to', () => {
  const { ws, first } = start();
  ws.go(first, 'r2');
  ws.setSpot(first, 80);
  ws.back(first);
  ws.setSpot(first, 40);
  ws.forward(first);
  assert.deepEqual([viewOf(ws, first).place, viewOf(ws, first).spot], ['r2', 80]);
  ws.back(first);
  assert.equal(viewOf(ws, first).spot, 40);
});

test('going somewhere clears the steps ahead, as a browser does (F4)', () => {
  const { ws, first } = start();
  ws.go(first, 'r2');
  ws.go(first, 'r3');
  ws.back(first);
  assert.notEqual(viewOf(ws, first).forward, null);
  ws.go(first, 'r4');
  assert.equal(viewOf(ws, first).forward, null);
  assert.equal(ws.forward(first), false);
  assert.equal(viewOf(ws, first).back?.place, 'r2');
});

test('going to the place a tab is already at is not a step', () => {
  const { ws, first } = start();
  assert.equal(ws.go(first, 'r1'), false);
  assert.equal(viewOf(ws, first).back, null);
});

test('there is no limit to the steps', () => {
  const { ws, first } = start();
  for (let i = 2; i <= 300; i++) ws.go(first, `r${i}`);
  for (let i = 0; i < 299; i++) assert.equal(ws.back(first), true);
  assert.equal(viewOf(ws, first).place, 'r1');
  assert.equal(ws.back(first), false);
});

test('each tab has its own steps, and a step tells the window once', () => {
  const { ws, first } = start();
  const e = ws.openBeside(first, entry('baro'));
  ws.go(e, 'lumi');
  assert.equal(viewOf(ws, first).back, null);
  assert.equal(viewOf(ws, e).back?.place, 'baro');
  let told = 0;
  ws.subscribe(() => told++);
  ws.back(e);
  assert.equal(told, 1);
  ws.back(e);
  assert.equal(told, 1, 'no step, nothing to draw');
});

test('steps of a tab that is not open do nothing', () => {
  const { ws } = start();
  assert.equal(ws.go(99, 'x'), false);
  assert.equal(ws.back(99), false);
  assert.equal(ws.forward(99), false);
});

test('a tab closed and reopened keeps its steps, both ways (F4, F16)', () => {
  const { ws, first } = start();
  const e = ws.openBeside(first, entry('baro'));
  ws.setSpot(e, 90);
  ws.go(e, 'lumi');
  ws.go(e, 'tesi');
  ws.back(e);
  ws.close(e);
  assert.equal(ws.reopen(), e);
  const view = viewOf(ws, e);
  assert.equal(view.place, 'lumi');
  assert.deepEqual(view.back, { place: 'baro', spot: 90 });
  assert.equal(view.forward?.place, 'tesi');
});

test('↖ brings the tab it came from forward as that tab is now; its own ← gets back (F3, F4)', () => {
  const { ws, first } = start();
  const a = ws.openBeside(first, entry('baro'));
  const b = ws.openAfter(a, entry('lumi'));
  ws.front(b);
  ws.go(a, 'tesi');
  assert.equal(viewOf(ws, b).cameFrom, a);
  ws.front(viewOf(ws, b).cameFrom!);
  assert.equal(viewOf(ws, a).front, true);
  assert.equal(viewOf(ws, a).place, 'tesi');
  ws.back(a);
  assert.equal(viewOf(ws, a).place, 'baro');
});

test('a step opens as a new tab just after the tab, with its spot, its origin and no steps of its own (F5)', () => {
  const { ws, first } = start();
  const a = ws.openBeside(first, entry('baro'));
  ws.setSpot(a, 210);
  ws.go(a, 'lumi');
  const step = viewOf(ws, a).back!;
  const c = ws.openAfter(a, { app: 'entry', place: step.place, spot: step.spot });
  const view = viewOf(ws, c);
  assert.deepEqual([view.place, view.spot, view.cameFrom, view.back, view.forward], ['baro', 210, a, null, null]);
  assert.deepEqual(places(paneOf(ws, a)), ['lumi', 'baro']);
  assert.equal(view.front, true);
});

test('a step opens beside, at its spot, in the pane beside', () => {
  const { ws, first } = start();
  ws.go(first, 'r2');
  const c = ws.openBeside(first, { app: READER, place: 'r1', spot: 64 });
  assert.equal(viewOf(ws, c).spot, 64);
  assert.deepEqual(panes(ws).map(places), [['r2'], ['r1']]);
});

test('New pane is always a new pane right of the tab\'s pane, never the pane beside (F5)', () => {
  const { ws, first } = start();
  ws.openBeside(first, entry('baro'));
  const c = ws.openInNewPane(first, { app: READER, place: 'r9', spot: 12 });
  assert.deepEqual(panes(ws).map(places), [['r1'], ['r9'], ['baro']], 'between the reader and the pane beside');
  const view = viewOf(ws, c);
  assert.deepEqual([view.spot, view.cameFrom, view.back, view.forward], [12, first, null, null]);
  assert.equal(paneOf(ws, c).focused, true);
  const d = ws.openInNewPane(first, reader('r10'));
  assert.deepEqual(panes(ws).map(places), [['r1'], ['r10'], ['r9'], ['baro']]);
  ws.openBeside(first, entry('lumi'));
  assert.deepEqual(panes(ws).map(places), [['r1'], ['r10'], ['r9'], ['baro', 'lumi']], 'the pane beside is still the first one made');
  assert.ok(ws.close(d));
});

test('New pane from a tab that is not open throws, as the other opens do', () => {
  const { ws } = start();
  assert.throws(() => ws.openInNewPane(99, reader('r2')), /not open/);
});

// ---- S3: moving a pane or a tab, the smallest pane, and hairlines (F7, F8, F10, F13) ----

import { MIN_PANE } from '../src/shell/workspace.ts';

const idOf = (ws: Workspace, tab: number) => paneOf(ws, tab).id;
const rectOf = (ws: Workspace, tab: number) => paneOf(ws, tab).rect;
/** The window, one reader, and its entry beside it: pane 1 and pane 2, each 500 wide. */
function two() {
  const { ws, first } = start();
  const a = ws.openBeside(first, entry('baro'));
  return { ws, first, a, left: idOf(ws, first), right: idOf(ws, a) };
}
/** [reader] [baro lumi]: the second pane holds two tabs. */
function twoWithTabs(size = SIZE) {
  const t = two();
  const b = t.ws.openAfter(t.a, entry('lumi'));
  return { ...t, b, size };
}
const widths = (ws: Workspace, size = SIZE) => ws.where(size).map((p) => p.rect.width);

test('a pane dropped on another pane\'s edge becomes a pane on that side, keeps its id and tabs, and takes half of it (F7)', () => {
  const { ws, first, a, left, right } = two();
  assert.equal(ws.drop({ kind: 'pane', pane: right }, { kind: 'edge', pane: left, side: 'left' }, SIZE), true);
  assert.deepEqual(panes(ws).map(places), [['baro'], ['r1']]);
  assert.equal(idOf(ws, a), right, 'a moved pane keeps its id');
  assert.equal(idOf(ws, first), left);
  assert.deepEqual(panes(ws).map((p) => p.rect.width), [500, 500]);
  assert.equal(paneOf(ws, a).focused, true);
  assert.equal(paneOf(ws, a).tabs[0].front, true);

  assert.equal(ws.drop({ kind: 'pane', pane: right }, { kind: 'edge', pane: left, side: 'bottom' }, SIZE), true);
  const [reader, entryPane, ...rest] = panes(ws);
  assert.equal(rest.length, 0);
  assert.deepEqual([reader.rect.x, reader.rect.y, reader.rect.width, reader.rect.height], [0, 0, SIZE.width, 300]);
  assert.deepEqual([entryPane.rect.x, entryPane.rect.y, entryPane.rect.width, entryPane.rect.height], [0, 301, SIZE.width, 299]);
});

test('a pane carries all its tabs to a body, in their order, its front tab in front; the pane it left is gone (F7)', () => {
  const { ws, first, a, b, left, right } = twoWithTabs();
  ws.front(a);
  assert.equal(ws.drop({ kind: 'pane', pane: right }, { kind: 'body', pane: left }, SIZE), true);
  const [only, ...rest] = panes(ws);
  assert.equal(rest.length, 0);
  assert.deepEqual(places(only), ['r1', 'baro', 'lumi']);
  assert.equal(frontOf(only), 'baro');
  assert.equal(only.focused, true);
  assert.deepEqual(only.rect, { x: 0, y: 0, ...SIZE });
  assert.deepEqual(only.tabs.map((t) => t.id), [first, a, b]);
});

test('a pane dropped on a row joins between the chips at that index (F7)', () => {
  const { ws, first, a, b, left, right } = twoWithTabs();
  ws.openAfter(first, reader('r2'));
  ws.front(first);
  assert.equal(ws.drop({ kind: 'pane', pane: right }, { kind: 'row', pane: left, index: 1 }, SIZE), true);
  assert.deepEqual(places(panes(ws)[0]), ['r1', 'baro', 'lumi', 'r2']);
  assert.equal(frontOf(panes(ws)[0]), 'lumi', 'the moved pane\'s front tab is in front');
  assert.deepEqual(panes(ws)[0].tabs.slice(1, 3).map((t) => t.id), [a, b]);
});

test('a pane dropped on a window edge becomes a new column or row across the whole window, with an equal share (F7)', () => {
  const { ws, first, a } = two();
  const n = ws.openFromStrip(notes());
  assert.deepEqual(panes(ws).map(places), [['r1'], ['baro'], ['Index']]);
  assert.equal(ws.drop({ kind: 'pane', pane: idOf(ws, n) }, { kind: 'window', side: 'left' }, SIZE), true);
  const rows = panes(ws);
  assert.deepEqual(rows.map(places), [['Index'], ['r1'], ['baro']]);
  assert.ok(Math.abs(rows[0].rect.width - (SIZE.width - 2) / 3) <= 1, `an equal share of three columns, was ${rows[0].rect.width}`);
  assert.ok(rows.every((p) => p.rect.height === SIZE.height));
  assert.equal(idOf(ws, first) === idOf(ws, a), false);

  const { ws: ws2, a: a2 } = two();
  assert.equal(ws2.drop({ kind: 'pane', pane: idOf(ws2, a2) }, { kind: 'window', side: 'bottom' }, SIZE), true);
  const [top, bottom] = panes(ws2);
  assert.deepEqual([top.rect.width, bottom.rect.width, bottom.rect.x], [SIZE.width, SIZE.width, 0]);
  assert.ok(bottom.rect.y > top.rect.y);
});

test('a tab dropped on another pane\'s edge becomes a pane of its own on that side, in front, focused (F10)', () => {
  const { ws, first, a, b, right } = twoWithTabs();
  assert.equal(ws.drop({ kind: 'tab', tab: b }, { kind: 'edge', pane: idOf(ws, first), side: 'right' }, SIZE), true);
  assert.deepEqual(panes(ws).map(places), [['r1'], ['lumi'], ['baro']]);
  assert.equal(idOf(ws, a), right);
  assert.equal(idOf(ws, b) === right, false);
  assert.equal(paneOf(ws, b).focused, true);
  assert.equal(frontOf(paneOf(ws, a)), 'baro', 'the pane it left shows what is left');
});

test('a tab dropped on a body joins at the end, in front; on a row, at that index (F10)', () => {
  const { ws, first, a, b, left } = twoWithTabs();
  assert.equal(ws.drop({ kind: 'tab', tab: b }, { kind: 'body', pane: left }, SIZE), true);
  assert.deepEqual(panes(ws).map(places), [['r1', 'lumi'], ['baro']]);
  assert.equal(frontOf(panes(ws)[0]), 'lumi');
  assert.equal(panes(ws)[0].focused, true);
  assert.equal(frontOf(panes(ws)[1]), 'baro');

  const c = ws.openAfter(first, reader('r2'));
  assert.equal(ws.drop({ kind: 'tab', tab: a }, { kind: 'row', pane: left, index: 1 }, SIZE), true, 'the last tab of its pane: that pane is removed');
  assert.deepEqual(panes(ws).map(places), [['r1', 'baro', 'r2', 'lumi']]);
  assert.equal(frontOf(panes(ws)[0]), 'baro');
  assert.equal(ws.close(c), true);
});

test('a tab keeps its spot, steps and origin through a move', () => {
  const { ws, a, b, left } = twoWithTabs();
  ws.setSpot(b, 321);
  ws.go(b, 'tesi');
  ws.drop({ kind: 'tab', tab: b }, { kind: 'body', pane: left }, SIZE);
  const view = paneOf(ws, b).tabs.find((t) => t.id === b)!;
  assert.deepEqual([view.place, view.spot, view.cameFrom, view.back?.place], ['tesi', 0, a, 'lumi']);
});

test('a tab dropped on its own body changes nothing; on its own edge it becomes a pane of its own (F10)', () => {
  const { ws, b, right } = twoWithTabs();
  let told = 0;
  ws.subscribe(() => told++);
  assert.equal(ws.drop({ kind: 'tab', tab: b }, { kind: 'body', pane: right }, SIZE), false);
  assert.equal(told, 0);
  assert.equal(ws.preview({ kind: 'tab', tab: b }, { kind: 'body', pane: right }, SIZE), null);
  assert.equal(ws.drop({ kind: 'tab', tab: b }, { kind: 'edge', pane: right, side: 'bottom' }, SIZE), true);
  assert.equal(told, 1);
  const [, upper, lower] = panes(ws);
  assert.deepEqual([places(upper), places(lower)], [['baro'], ['lumi']]);
  assert.ok(lower.rect.y > upper.rect.y);
});

test('a tab dropped on its own row is a drop like on any other: it lands there, in front, and shows its space (F10, F11)', () => {
  const { ws, tabs, right } = fourInOnePane();
  const [a, b, c, d] = tabs;
  const shown = ws.preview({ kind: 'tab', tab: a }, { kind: 'row', pane: right, index: 2 }, SIZE);
  assert.deepEqual(shown?.landing, { kind: 'row', pane: right, index: 2 });
  assert.deepEqual(places(shown!.panes.find((p) => p.id === right)!), ['lumi', 'moss', 'baro', 'tavi'], 'the order it would make');
  assert.deepEqual(places(paneOf(ws, a)), ['baro', 'lumi', 'moss', 'tavi'], 'a preview changes nothing');
  assert.equal(ws.drop({ kind: 'tab', tab: a }, { kind: 'row', pane: right, index: 2 }, SIZE), true);
  assert.deepEqual(paneOf(ws, a).tabs.map((t) => t.id), [b, c, a, d]);
  assert.equal(frontOf(paneOf(ws, a)), 'baro');
  assert.equal(paneOf(ws, a).focused, true);
});

/** Four tabs in one pane, right of the reader: baro, lumi, moss, tavi, with the last in front. */
function fourInOnePane() {
  const { ws, first, a, left, right } = two();
  const b = ws.openAfter(a, entry('lumi'));
  const c = ws.openAfter(b, entry('moss'));
  const d = ws.openAfter(c, entry('tavi'));
  return { ws, first, left, right, tabs: [a, b, c, d] };
}
const order = (ws: Workspace, tab: number) => paneOf(ws, tab).tabs.map((t) => t.place);

test('reordering puts a tab at an index among the others, in front, its pane focused (F11)', () => {
  const { ws, left, tabs } = fourInOnePane();
  const [a, b, c, d] = tabs;
  assert.equal(frontOf(paneOf(ws, a)), 'tavi');
  ws.focus(left);
  assert.equal(ws.reorder(a, 2), true);
  assert.deepEqual(paneOf(ws, a).tabs.map((t) => t.id), [b, c, a, d], 'among the others: after lumi and moss');
  assert.equal(frontOf(paneOf(ws, a)), 'baro', 'in front, though it was not');
  assert.equal(paneOf(ws, a).focused, true, 'its pane focused');
  ws.reorder(d, 0);
  assert.deepEqual(order(ws, a), ['tavi', 'lumi', 'moss', 'baro']);
  ws.reorder(d, 3);
  assert.deepEqual(order(ws, a), ['lumi', 'moss', 'baro', 'tavi'], 'index 3 is the end');
});

test('an index past either end is the end, and a tab alone or not open cannot be reordered', () => {
  const { ws, first, tabs } = fourInOnePane();
  const [a, b] = tabs;
  ws.reorder(b, 99);
  assert.deepEqual(order(ws, a), ['baro', 'moss', 'tavi', 'lumi']);
  ws.reorder(b, -1);
  assert.deepEqual(order(ws, a), ['lumi', 'baro', 'moss', 'tavi']);
  let told = 0;
  ws.subscribe(() => told++);
  assert.equal(ws.reorder(first, 0), false, 'the reader is alone in its pane');
  assert.equal(ws.reorder(99, 0), false);
  assert.equal(told, 0);
});

test('reordering changes nothing else: the other panes, the sizes, and the spot, steps and origin of each tab (F11)', () => {
  const { ws, first, tabs } = fourInOnePane();
  const [a, b] = tabs;
  ws.setSpot(b, 321);
  ws.go(b, 'tesi');
  const other = (p: PaneView) => JSON.stringify([p.rect, p.tabs]);
  const before = { reader: other(paneOf(ws, first)), rect: paneOf(ws, a).rect, b: paneOf(ws, b).tabs.find((t) => t.id === b) };
  ws.reorder(b, 3);
  assert.equal(other(paneOf(ws, first)), before.reader, 'the pane of the reader is the same');
  assert.deepEqual(paneOf(ws, a).rect, before.rect, 'no pane changed size');
  const after = paneOf(ws, b).tabs.find((t) => t.id === b)!;
  assert.deepEqual([after.place, after.spot, after.cameFrom, after.back?.place, after.back?.spot], [before.b!.place, before.b!.spot, before.b!.cameFrom, 'lumi', 321]);
});

test('reordering tells the window once, and not at all when the order, the front tab and the focus are as they were', () => {
  const { ws, left, tabs } = fourInOnePane();
  const [a, b, , d] = tabs;
  let told = 0;
  ws.subscribe(() => told++);
  ws.reorder(b, 0);
  assert.equal(told, 1, 'once');
  ws.reorder(b, 0);
  assert.equal(told, 1, 'again, to where it is, in front, focused: nothing to tell');
  ws.reorder(a, 1);
  assert.equal(told, 2);
  ws.reorder(d, 3);
  assert.equal(told, 3, 'to the same place but not in front: a drag is not a click, so it comes to the front');
  ws.focus(left);
  assert.equal(told, 4);
  ws.reorder(d, 3);
  assert.equal(told, 5, 'the same place, in front already, but its pane was not focused');
});

test('a pane, or the only tab of the only pane, cannot be dropped on itself, and a lone pane cannot move', () => {
  const { ws, first } = start();
  assert.equal(ws.drop({ kind: 'pane', pane: idOf(ws, first) }, { kind: 'window', side: 'left' }, SIZE), false);
  assert.equal(ws.drop({ kind: 'tab', tab: first }, { kind: 'window', side: 'top' }, SIZE), false);
  const { ws: two2, left, right } = two();
  assert.equal(two2.drop({ kind: 'pane', pane: right }, { kind: 'edge', pane: right, side: 'left' }, SIZE), false);
  assert.equal(two2.drop({ kind: 'pane', pane: right }, { kind: 'body', pane: right }, SIZE), false);
  assert.equal(two2.drop({ kind: 'pane', pane: 99 }, { kind: 'body', pane: left }, SIZE), false);
  assert.equal(two2.drop({ kind: 'tab', tab: 99 }, { kind: 'body', pane: left }, SIZE), false);
  assert.equal(two2.drop({ kind: 'pane', pane: right }, { kind: 'body', pane: 99 }, SIZE), false);
});

test('a whole pane dropped on its own row changes nothing, whatever the index (F7, F11)', () => {
  const { ws, tabs } = fourInOnePane();
  const a = tabs[0];
  const own = idOf(ws, a);
  const before = JSON.stringify(ws.where(SIZE));
  let told = 0;
  ws.subscribe(() => told++);
  assert.equal(ws.drop({ kind: 'pane', pane: own }, { kind: 'row', pane: own, index: 1 }, SIZE), false);
  assert.equal(ws.drop({ kind: 'pane', pane: own }, { kind: 'row', pane: own, index: 0 }, SIZE), false);
  assert.equal(JSON.stringify(ws.where(SIZE)), before);
  assert.equal(told, 0);
  assert.deepEqual(order(ws, tabs[0]), ['baro', 'lumi', 'moss', 'tavi']);
});

test('a pane of exactly two tabs can be reordered', () => {
  const { ws, a, b } = twoWithTabs();
  assert.equal(ws.reorder(a, 1), true);
  assert.deepEqual(order(ws, a), ['lumi', 'baro']);
  assert.equal(ws.reorder(a, 0), true);
  assert.deepEqual(order(ws, b), ['baro', 'lumi']);
});

test('after a reorder a click on the strip brings the reordered tab, as the one most recently in front (F11, F6)', () => {
  const { ws, tabs } = many(3);
  const second = ws.openAfter(tabs[1], notes('Moss'));
  ws.front(second);
  ws.front(tabs[1]);
  assert.equal(ws.openFromStrip(notes()), tabs[1], 'the Notes tab in front last');
  assert.equal(ws.reorder(second, 0), true);
  assert.equal(ws.openFromStrip(notes()), second, 'a tab reordered was fronted last');
});

test('a pane emptied by a move is removed as closing does, and its neighbour takes the space (F10)', () => {
  const { ws, first, a, left } = two();
  const n = ws.openFromStrip(notes());
  assert.equal(ws.drop({ kind: 'tab', tab: a }, { kind: 'body', pane: left }, SIZE), true);
  assert.deepEqual(panes(ws).map(places), [['r1', 'baro'], ['Index']]);
  assert.equal(panes(ws).reduce((sum, p) => sum + p.rect.width, 0) + 1, SIZE.width);
  assert.equal(idOf(ws, first), left);
  assert.equal(paneOf(ws, n).focused, false);
});

test('showing a drop changes nothing kept and tells nobody; what it shows is what lands (F7)', () => {
  const drops = (left: number) => [
    { kind: 'edge', pane: left, side: 'top' },
    { kind: 'edge', pane: left, side: 'left' },
    { kind: 'row', pane: left, index: 0 },
    { kind: 'body', pane: left },
    { kind: 'window', side: 'right' },
    { kind: 'window', side: 'top' },
  ] as const;
  for (const kind of ['tab', 'pane'] as const) {
    for (let i = 0; i < drops(1).length; i++) {
      const { ws, b, left, right } = twoWithTabs();
      const moving = kind === 'tab' ? { kind, tab: b } as const : { kind, pane: right } as const;
      const d = drops(left)[i];
      const before = JSON.stringify(panes(ws));
      let told = 0;
      ws.subscribe(() => told++);
      const shown = ws.preview(moving, d, SIZE);
      const label = `${kind} on ${d.kind} ${'side' in d ? d.side : ''}`;
      assert.ok(shown, label);
      assert.equal(JSON.stringify(panes(ws)), before, label);
      assert.equal(told, 0, label);
      assert.equal(ws.drop(moving, d, SIZE), true, label);
      assert.deepEqual(shown.panes, panes(ws), `${label}: the preview is the arrangement after the drop`);
      const landing = shown.landing;
      const landed = shown.panes.find((p) => p.id === landing.pane);
      assert.ok(landed, label);
      if (landing.kind === 'row') assert.ok(landed.tabs.length > landing.index, label);
      else assert.ok(landed.tabs.some((t) => t.id === b), label);
    }
  }
});

test('a split that would leave either part under the smallest pane joins the pane\'s tabs at the end instead (F8)', () => {
  assert.deepEqual(MIN_PANE, { width: 170, height: 120 });
  for (const width of [400, 600, 683, 800]) {
    for (const side of ['left', 'right'] as const) {
      const { ws, first, a, b, left } = twoWithTabs();
      const size = { width, height: 600 };
      const shown = ws.preview({ kind: 'tab', tab: b }, { kind: 'edge', pane: left, side }, size);
      assert.ok(shown, `${width} ${side}`);
      const parts = shown.panes.filter((p) => p.tabs.some((t) => t.id === b || t.id === first));
      if (shown.landing.kind === 'pane') assert.ok(shown.panes.every((p) => p.rect.width >= MIN_PANE.width), `${width}: a split offered leaves every part at least the smallest`);
      else {
        assert.equal(shown.panes.length, 2, `${width}: joined, so no new pane`);
        assert.equal(shown.landing.index, 1, 'at the end of the pane\'s tabs');
        assert.deepEqual(parts.map((p) => p.tabs.map((t) => t.id)), [[first, b]]);
      }
      void a;
    }
  }
  // 400 wide: two panes of 200: a split of one gives parts of 100, so it joins; 800: parts of 200, so it splits
  const narrow = twoWithTabs();
  assert.equal(narrow.ws.preview({ kind: 'tab', tab: narrow.b }, { kind: 'edge', pane: narrow.left, side: 'right' }, { width: 400, height: 600 })?.landing.kind, 'row');
  const wide = twoWithTabs();
  assert.equal(wide.ws.preview({ kind: 'tab', tab: wide.b }, { kind: 'edge', pane: wide.left, side: 'right' }, { width: 900, height: 600 })?.landing.kind, 'pane');
});

test('the smallest pane is 170 wide and 120 tall: a split that leaves 170 by 120 lands, one pixel less joins (F8)', () => {
  const sideways = (width: number) => {
    const { ws, b, left } = twoWithTabs();
    return ws.preview({ kind: 'tab', tab: b }, { kind: 'edge', pane: left, side: 'left' }, { width, height: 600 })?.landing.kind;
  };
  // the grid the pane under test sits in is shared with the other pane, so find where the answer turns and check it is where 170 is
  let turn = 0;
  for (let w = 300; w <= 1000; w++) if (sideways(w) === 'pane') { turn = w; break; }
  assert.ok(turn > 0);
  const { ws, b, left } = twoWithTabs();
  const at = ws.preview({ kind: 'tab', tab: b }, { kind: 'edge', pane: left, side: 'left' }, { width: turn, height: 600 })!;
  const widthsAt = at.panes.map((p) => p.rect.width);
  assert.ok(widthsAt.slice(0, 2).every((w) => w >= 170), `at ${turn}: ${widthsAt}`);
  const below = twoWithTabs().ws.preview({ kind: 'tab', tab: twoWithTabs().b }, { kind: 'edge', pane: 1, side: 'left' }, { width: turn - 1, height: 600 });
  assert.equal(below?.landing.kind, 'row', 'one pixel narrower, the split would leave a part under 170');

  const tall = (height: number) => {
    const { ws: w2, b: b2, left: l2 } = twoWithTabs();
    return w2.preview({ kind: 'tab', tab: b2 }, { kind: 'edge', pane: l2, side: 'bottom' }, { width: 1001, height })?.landing.kind;
  };
  assert.equal(tall(241), 'pane', 'two parts of 120');
  assert.equal(tall(240), 'row', 'a part of 119');
});

test('a window edge whose new row or column would squeeze any pane below the smallest is not offered', () => {
  const sides = (width: number) => {
    const { ws, b } = twoWithTabs();
    return ws.windowSides({ kind: 'tab', tab: b }, { width, height: 600 });
  };
  assert.deepEqual(sides(1001).sort(), ['bottom', 'left', 'right', 'top']);
  assert.deepEqual(sides(512).sort(), ['bottom', 'left', 'right', 'top'], 'three columns of 170');
  assert.deepEqual(sides(511).sort(), ['bottom', 'top'], 'one column would be 169');
  const { ws, b } = twoWithTabs();
  const small = { width: 500, height: 600 };
  const before = JSON.stringify(ws.where(small));
  assert.equal(ws.drop({ kind: 'tab', tab: b }, { kind: 'window', side: 'left' }, small), false);
  assert.equal(ws.preview({ kind: 'tab', tab: b }, { kind: 'window', side: 'right' }, small), null);
  assert.equal(JSON.stringify(ws.where(small)), before);
  assert.equal(ws.drop({ kind: 'tab', tab: b }, { kind: 'window', side: 'bottom' }, small), true);
  const { ws: ws2, b: b2 } = twoWithTabs();
  assert.deepEqual(ws2.windowSides({ kind: 'tab', tab: b2 }, { width: 1001, height: 241 }).sort(), ['bottom', 'left', 'right', 'top'], 'two rows of 120');
  assert.deepEqual(ws2.windowSides({ kind: 'tab', tab: b2 }, { width: 1001, height: 240 }).sort(), ['left', 'right'], 'a row of 119');
});

test('the hairlines are where the panes meet, each with the way it moves (F13)', () => {
  const { ws, left, right } = two();
  assert.deepEqual(ws.hairlines(SIZE).map((h) => [h.axis, h.rect]), [['x', { x: 500, y: 0, width: 1, height: 600 }]]);
  const n = ws.openFromStrip(notes());
  assert.equal(idOf(ws, n) === left || idOf(ws, n) === right, false);
  const lines = ws.hairlines(SIZE);
  assert.equal(lines.length, 2);
  assert.equal(new Set(lines.map((h) => h.id)).size, 2);
  assert.ok(lines[0].rect.x < lines[1].rect.x);
  const { ws: ws2, a } = two();
  const b = ws2.openAfter(a, entry('lumi'));
  ws2.drop({ kind: 'tab', tab: b }, { kind: 'edge', pane: idOf(ws2, a), side: 'bottom' }, SIZE);
  const mixed = ws2.hairlines(SIZE);
  assert.deepEqual(mixed.map((h) => h.axis).sort(), ['x', 'y']);
  const across = mixed.find((h) => h.axis === 'y')!;
  assert.equal(across.rect.x, 501);
  assert.equal(across.rect.width, 500, 'only across the column it parts');
});

test('dragging a hairline moves only the line between its two neighbours (F13)', () => {
  const { ws, first } = two();
  const n = ws.openFromStrip(notes());
  const [one, two2] = ws.hairlines(SIZE);
  const widthsBefore = widths(ws);
  let told = 0;
  ws.subscribe(() => told++);
  assert.equal(ws.resize(one.id, 300, SIZE), true);
  assert.equal(told, 1);
  const after = widths(ws);
  assert.equal(after[0], 300);
  assert.equal(after[0] + after[1], widthsBefore[0] + widthsBefore[1], 'the two share what they had');
  assert.ok(Math.abs(after[2] - widthsBefore[2]) <= 1, 'the third is as it was');
  assert.equal(ws.resize(one.id, 300, SIZE), false, 'not moved, nobody told');
  assert.equal(told, 1);
  assert.equal(ws.resize(two2.id, 700, SIZE), true);
  assert.equal(ws.where(SIZE)[0].rect.width, 300);
  assert.equal(rectOf(ws, n).x + rectOf(ws, n).width, SIZE.width);
  assert.equal(rectOf(ws, first).width, 300);
});

test('a hairline never takes a neighbour under the smallest pane, nor smaller than it already is (F13)', () => {
  const { ws } = two();
  const [line] = ws.hairlines(SIZE);
  ws.resize(line.id, 5, SIZE);
  assert.deepEqual(widths(ws), [MIN_PANE.width, SIZE.width - 1 - MIN_PANE.width]);
  ws.resize(line.id, 990, SIZE);
  assert.deepEqual(widths(ws), [SIZE.width - 1 - MIN_PANE.width, MIN_PANE.width]);

  // a window too small for its panes draws them smaller: those are not made smaller still, but may grow
  const small = { width: 301, height: 600 };
  ws.resize(line.id, 100, SIZE);
  const [now, other] = widths(ws, small);
  assert.ok(now < MIN_PANE.width && other > MIN_PANE.width, `${now} ${other}`);
  assert.equal(ws.resize(line.id, now - 30, small), false, 'smaller than it is: no');
  assert.equal(ws.resize(line.id, now + 20, small), true, 'growing is allowed');
  assert.equal(widths(ws, small)[0], now + 20);
  assert.equal(ws.resize(line.id, 290, small), true);
  assert.equal(widths(ws, small)[1], widths(ws, small)[1]);
  assert.ok(widths(ws, small)[1] >= Math.min(MIN_PANE.width, other), 'the other keeps at least the smallest');
});

test('a hairline keeps a neighbour that is itself split at the size its own panes need (F13)', () => {
  const { ws, a, left } = two();
  const wide = { width: 2000, height: 1000 };
  const b = ws.openAfter(a, entry('lumi'));
  const c = ws.openAfter(a, entry('tesi'));
  ws.drop({ kind: 'tab', tab: b }, { kind: 'edge', pane: idOf(ws, a), side: 'bottom' }, wide);
  ws.drop({ kind: 'tab', tab: c }, { kind: 'edge', pane: idOf(ws, a), side: 'right' }, wide);
  assert.equal(ws.where(wide).length, 4);
  const root = ws.hairlines(wide).find((h) => h.axis === 'x' && h.rect.height === wide.height)!;
  assert.ok(root, 'the line between the reader and the rest');
  ws.resize(root.id, 1990, wide);
  const rest = ws.where(wide).filter((p) => p.id !== left);
  const widest = Math.max(...rest.map((p) => p.rect.x + p.rect.width)) - Math.min(...rest.map((p) => p.rect.x));
  assert.ok(widest >= 2 * MIN_PANE.width + 1, `the two panes side by side inside need 341, have ${widest}`);
});

test('the pane beside survives a move, and is forgotten only when a pane is gone', () => {
  const { ws, first, a, left, right } = two();
  ws.drop({ kind: 'pane', pane: right }, { kind: 'window', side: 'bottom' }, SIZE);
  assert.equal(idOf(ws, a), right);
  ws.openBeside(first, entry('lumi'));
  assert.deepEqual(panes(ws).map(places), [['r1'], ['baro', 'lumi']], 'the same pane, wherever it is');
  ws.drop({ kind: 'pane', pane: right }, { kind: 'body', pane: left }, SIZE);
  assert.equal(panes(ws).length, 1);
  ws.openBeside(first, entry('tesi'));
  assert.deepEqual(panes(ws).map(places), [['r1', 'baro', 'lumi'], ['tesi']], 'a pane that is gone is made again');
});

test('a tab closed from a pane that a drag later merged away comes back beside the focused pane (F16, the third case)', () => {
  const { ws, first } = start();
  const n = ws.openFromStrip(notes());
  const e = ws.openBeside(first, entry('baro'));
  const reader1 = idOf(ws, first);
  const notesPane = idOf(ws, n);
  assert.deepEqual(panes(ws).map(places), [['r1'], ['baro'], ['Index']]);
  assert.equal(ws.close(e), true, 'its pane is gone, its neighbour is the reader\'s pane');
  assert.equal(ws.drop({ kind: 'pane', pane: reader1 }, { kind: 'body', pane: notesPane }, SIZE), true);
  assert.deepEqual(panes(ws).map(places), [['Index', 'r1']], 'the neighbour is gone too');
  assert.equal(ws.reopen(), e);
  assert.deepEqual(panes(ws).map(places), [['Index', 'r1'], ['baro']], 'beside the focused pane, in front');
  assert.equal(paneOf(ws, e).focused, true);
  assert.equal(paneOf(ws, e).rect.x > panes(ws)[0].rect.x, true);
});

// ---- S4: the layouts (F9) ----

/** The reader, then `count - 1` more panes made one after another to the right: pane ids 1..count in reading order, their one tab each 'r1', 'P2', 'P3'... */
function many(count: number, size = SIZE) {
  const ws = createWorkspace(reader());
  const tabs = [1];
  for (let i = 2; i <= count; i++) tabs.push(ws.openNewFromStrip(notes(`P${i}`)));
  return { ws, tabs, size };
}
/** Where a layout puts `count` panes when the last one is moved to `box`: every pane's place and rect, in reading order. */
function laid(layout: LayoutName, box: number, count: number, size = SIZE) {
  const { ws, tabs } = many(count, size);
  const moved = idOf(ws, tabs[count - 1]);
  assert.equal(ws.drop({ kind: 'pane', pane: moved }, { kind: 'layout', layout, box }, size), true, `${layout} box ${box}`);
  return { ws, tabs, moved, views: ws.where(size) };
}
const near = (a: number, b: number, by = 1) => Math.abs(a - b) <= by;

test('the five layouts are halves, thirds, wide, stack and quarters, by those names, in that order (F9)', () => {
  assert.deepEqual([...LAYOUT_NAMES], ['halves', 'thirds', 'wide', 'stack', 'quarters']);
  assert.deepEqual(LAYOUT_NAMES.map((name) => boxCount(name)), [2, 3, 2, 3, 4]);
});

test('halves, thirds and wide are columns: equal shares, or 2 : 1 for wide (F9)', () => {
  const halves = laid('halves', 0, 2).views;
  assert.deepEqual(halves.map(places), [['P2'], ['r1']]);
  assert.ok(near(halves[0].rect.width, 500) && near(halves[1].rect.width, 500) && halves.every((p) => p.rect.height === SIZE.height));

  const thirds = laid('thirds', 1, 3).views;
  assert.deepEqual(thirds.map(places), [['r1'], ['P3'], ['P2']]);
  for (const p of thirds) assert.ok(near(p.rect.width, (SIZE.width - 2) / 3), `a third, was ${p.rect.width}`);

  const wide = laid('wide', 0, 2).views;
  assert.deepEqual(wide.map(places), [['P2'], ['r1']]);
  assert.ok(near(wide[0].rect.width, 2 * wide[1].rect.width, 2), `twice as wide: ${wide[0].rect.width} and ${wide[1].rect.width}`);
  const flipped = laid('wide', 1, 2).views;
  assert.deepEqual(flipped.map(places), [['r1'], ['P2']]);
  assert.ok(near(flipped[0].rect.width, 2 * flipped[1].rect.width, 2), 'the first column is the wide one, whoever is in it');
});

test('stack is one column, then a column of two boxes one above the other; quarters is two columns of two (F9)', () => {
  const stack = laid('stack', 2, 3).views;
  assert.deepEqual(stack.map(places), [['r1'], ['P2'], ['P3']], 'boxes are counted column by column, top to bottom');
  assert.ok(stack[0].rect.height === SIZE.height && near(stack[0].rect.width, 500));
  assert.ok(near(stack[1].rect.height, 299.5) && near(stack[2].rect.height, 299.5));
  assert.ok(stack[1].rect.y < stack[2].rect.y && stack[1].rect.x === stack[2].rect.x && stack[1].rect.x > stack[0].rect.x);
  assert.equal(stack[2].focused, true, 'the moved pane is in the box picked (the lower one) and is focused');

  const quarters = laid('quarters', 3, 4).views;
  assert.deepEqual(quarters.map(places), [['r1'], ['P2'], ['P3'], ['P4']], 'column by column, top to bottom');
  const [a, b, c, d] = quarters.map((p) => p.rect);
  assert.ok(a.x === b.x && c.x === d.x && c.x > a.x && a.y === c.y && b.y === d.y && b.y > a.y);
  for (const r of [a, b, c, d]) assert.ok(near(r.width, 500) && near(r.height, 299.5), `a quarter, was ${r.width} by ${r.height}`);
});

test('the moved pane lands in the box picked and the others fill the rest in their reading order, whichever box (F9)', () => {
  for (const box of [0, 1, 2, 3]) {
    const views = laid('quarters', box, 4).views;
    const order = ['r1', 'P2', 'P3'];
    order.splice(box, 0, 'P4');
    assert.deepEqual(views.map(places), order.map((p) => [p]), `box ${box}`);
  }
  const { ws, tabs } = many(3);
  assert.equal(ws.drop({ kind: 'pane', pane: idOf(ws, tabs[0]) }, { kind: 'layout', layout: 'thirds', box: 2 }, SIZE), true);
  assert.deepEqual(panes(ws).map(places), [['P2'], ['P3'], ['r1']]);
});

test('boxes left empty close up, their neighbours taking the space (F9)', () => {
  const quarters = laid('quarters', 3, 2).views;
  assert.deepEqual(quarters.map(places), [['r1'], ['P2']]);
  assert.ok(quarters.every((p) => p.rect.height === SIZE.height && near(p.rect.width, 500)), 'two boxes left, side by side, whole height');

  const stack = laid('stack', 2, 2).views;
  assert.deepEqual(stack.map(places), [['r1'], ['P2']]);
  assert.ok(stack.every((p) => p.rect.height === SIZE.height && near(p.rect.width, 500)), 'the empty box of the second column is gone');

  const thirds = laid('thirds', 0, 2).views;
  assert.deepEqual(thirds.map(places), [['P2'], ['r1']]);
  assert.ok(thirds.every((p) => near(p.rect.width, 500)), 'two columns, not three');
});

test('panes beyond the boxes share the last box that is not the moved one\'s, one above the other (F9)', () => {
  const four = laid('halves', 0, 4).views;
  assert.deepEqual(four.map(places), [['P4'], ['r1'], ['P2'], ['P3']]);
  assert.ok(four[0].rect.height === SIZE.height && near(four[0].rect.width, 500));
  for (const p of four.slice(1)) assert.ok(near(p.rect.width, 500) && near(p.rect.height, (SIZE.height - 2) / 3), `a third of the second column, was ${p.rect.height}`);

  const toLast = laid('halves', 1, 4).views;
  assert.deepEqual(toLast.map(places), [['r1'], ['P2'], ['P3'], ['P4']], 'the moved pane is in the last box, so the extras share the one before');
  assert.ok(near(toLast[0].rect.height, (SIZE.height - 2) / 3) && toLast[3].rect.height === SIZE.height);

  const five = laid('thirds', 0, 5).views;
  assert.deepEqual(five.map(places), [['P5'], ['r1'], ['P2'], ['P3'], ['P4']]);
  assert.ok(near(five[1].rect.width, (SIZE.width - 2) / 3) && five[1].rect.height === SIZE.height, 'the middle box holds one');
  assert.ok(near(five[2].rect.height, (SIZE.height - 2) / 3) && five[2].rect.x === five[4].rect.x, 'the last box holds three, stacked');
});

test('the sizes from before are forgotten, and nothing about a pane is lost (F9)', () => {
  const { ws, tabs } = many(3);
  const [h] = ws.hairlines(SIZE);
  assert.equal(ws.resize(h.id, 300, SIZE), true);
  const moved = idOf(ws, tabs[2]);
  ws.setSpot(tabs[2], 432);
  const b = ws.openAfter(tabs[2], entry('lumi'));
  ws.go(b, 'tesi');
  const kept = paneOf(ws, b).tabs;
  assert.equal(ws.drop({ kind: 'pane', pane: moved }, { kind: 'layout', layout: 'thirds', box: 0 }, SIZE), true);
  const views = panes(ws);
  for (const p of views) assert.ok(near(p.rect.width, (SIZE.width - 2) / 3), `equal again, was ${p.rect.width}`);
  assert.equal(idOf(ws, b), moved, 'a moved pane keeps its id');
  assert.deepEqual(paneOf(ws, b).tabs.map((t) => [t.id, t.place, t.spot, t.front]), kept.map((t) => [t.id, t.place, t.spot, t.front]), 'its tabs, their spots and its front tab');
  assert.equal(paneOf(ws, b).focused, true);
});

test('a tab dropped on a layout box becomes a pane of its own in that box, in front and focused; its pane keeps the rest (F9, F10)', () => {
  const { ws, first, a, b, right } = twoWithTabs();
  ws.setSpot(b, 321);
  const before = JSON.stringify(ws.where(SIZE).flatMap((p) => p.tabs).find((t) => t.id === b));
  assert.equal(ws.drop({ kind: 'tab', tab: b }, { kind: 'layout', layout: 'thirds', box: 1 }, SIZE), true);
  assert.deepEqual(panes(ws).map(places), [['r1'], ['lumi'], ['baro']]);
  assert.equal(idOf(ws, a), right, 'the pane it left keeps its id');
  assert.equal(idOf(ws, b) === right || idOf(ws, b) === idOf(ws, first), false, 'a new pane');
  assert.equal(paneOf(ws, b).focused, true);
  assert.equal(frontOf(paneOf(ws, b)), 'lumi');
  assert.equal(frontOf(paneOf(ws, a)), 'baro');
  assert.equal(JSON.stringify(paneOf(ws, b).tabs[0]), before.replace('"front":false', '"front":true'), 'the same tab, its spot and steps unchanged');
  for (const p of panes(ws)) assert.ok(near(p.rect.width, (SIZE.width - 2) / 3));
});

test('a tab that was the last of its pane leaves it gone, and the others fill the boxes (F9)', () => {
  const { ws, tabs } = many(3);
  assert.equal(ws.drop({ kind: 'tab', tab: tabs[1] }, { kind: 'layout', layout: 'halves', box: 0 }, SIZE), true);
  assert.deepEqual(panes(ws).map(places), [['P2'], ['r1'], ['P3']], 'P2 left its pane, which is gone; the others share the second box, stacked');
  assert.equal(panes(ws).length, 3);
});

test('a layout never moves the only pane, and a lone pane\'s tab can still become a pane of its own (F9)', () => {
  const { ws, first } = start();
  assert.equal(ws.drop({ kind: 'pane', pane: idOf(ws, first) }, { kind: 'layout', layout: 'halves', box: 0 }, SIZE), false);
  assert.equal(ws.drop({ kind: 'tab', tab: first }, { kind: 'layout', layout: 'halves', box: 0 }, SIZE), false);
  assert.deepEqual(ws.layouts({ kind: 'pane', pane: idOf(ws, first) }, SIZE), []);
  const second = ws.openAfter(first, reader('r2'));
  assert.deepEqual(ws.layouts({ kind: 'pane', pane: idOf(ws, first) }, SIZE), [], 'a pane that is the only pane cannot move');
  assert.equal(ws.drop({ kind: 'tab', tab: second }, { kind: 'layout', layout: 'halves', box: 0 }, SIZE), true);
  assert.deepEqual(panes(ws).map(places), [['r2'], ['r1']]);
});

test('a box that is not there, or a layout that is not, changes nothing', () => {
  const { ws, tabs } = many(2);
  const moving = { kind: 'pane', pane: idOf(ws, tabs[1]) } as const;
  const before = JSON.stringify(ws.where(SIZE));
  let told = 0;
  ws.subscribe(() => told++);
  for (const box of [-1, 2, 1.5, Number.NaN]) assert.equal(ws.drop(moving, { kind: 'layout', layout: 'halves', box }, SIZE), false, `box ${box}`);
  assert.equal(ws.drop(moving, { kind: 'layout', layout: 'sixths' as LayoutName, box: 0 }, SIZE), false);
  assert.equal(ws.preview(moving, { kind: 'layout', layout: 'halves', box: 5 }, SIZE), null);
  assert.equal(JSON.stringify(ws.where(SIZE)), before);
  assert.equal(told, 0);
});

test('a layout that would leave any pane under the smallest is not offered, and dropping it changes nothing (F9, F8)', () => {
  const offered = (width: number, count = 2) => {
    const { ws, tabs } = many(count, { width, height: 600 });
    return ws.layouts({ kind: 'pane', pane: idOf(ws, tabs[count - 1]) }, { width, height: 600 });
  };
  assert.deepEqual(offered(1001), ['halves', 'thirds', 'wide', 'stack', 'quarters']);
  assert.deepEqual(offered(400), ['halves', 'thirds', 'stack', 'quarters'], 'two panes: wide would leave 133');
  assert.deepEqual(offered(300), [], 'halves of 149');
  assert.deepEqual(offered(341), ['halves', 'thirds', 'stack', 'quarters'], 'two of 170');
  assert.deepEqual(offered(340), [], 'one pixel less leaves 169');
  assert.deepEqual(offered(1001, 4), ['halves', 'thirds', 'wide', 'stack', 'quarters'], 'four panes in boxes of 500 or 333 wide and 300 or 200 tall');

  const { ws, tabs } = many(2, { width: 400, height: 600 });
  const small = { width: 400, height: 600 };
  const moving = { kind: 'pane', pane: idOf(ws, tabs[1]) } as const;
  const before = JSON.stringify(ws.where(small));
  assert.equal(ws.drop(moving, { kind: 'layout', layout: 'wide', box: 0 }, small), false);
  assert.equal(ws.preview(moving, { kind: 'layout', layout: 'wide', box: 1 }, small), null);
  assert.equal(JSON.stringify(ws.where(small)), before);
  assert.equal(ws.drop(moving, { kind: 'layout', layout: 'halves', box: 0 }, small), true);
});

test('a layout that stacks panes is not offered when one would be under the smallest height (F9)', () => {
  const offered = (height: number) => {
    const size = { width: 1001, height };
    const { ws, tabs } = many(3, size);
    return ws.layouts({ kind: 'pane', pane: idOf(ws, tabs[2]) }, size);
  };
  assert.deepEqual(offered(241), ['halves', 'thirds', 'wide', 'stack', 'quarters'], 'two panes stacked, 120 each');
  assert.deepEqual(offered(240), ['thirds'], 'one pixel less leaves 119 wherever two share a column');
});

test('showing a layout drop changes nothing kept and tells nobody; what it shows is what lands (F9)', () => {
  const { ws, tabs } = many(4);
  const moved = idOf(ws, tabs[3]);
  const moving = { kind: 'pane', pane: moved } as const;
  const drop = { kind: 'layout', layout: 'quarters', box: 1 } as const;
  const before = JSON.stringify(ws.where(SIZE));
  let told = 0;
  ws.subscribe(() => told++);
  const shown = ws.preview(moving, drop, SIZE)!;
  assert.equal(JSON.stringify(ws.where(SIZE)), before);
  assert.equal(told, 0);
  assert.deepEqual(shown.landing, { kind: 'pane', pane: moved });
  assert.equal(ws.drop(moving, drop, SIZE), true);
  assert.equal(told, 1);
  assert.equal(JSON.stringify(ws.where(SIZE)), JSON.stringify(shown.panes), 'the preview is what the drop made');

  const { ws: ws2, b } = twoWithTabs();
  const shownTab = ws2.preview({ kind: 'tab', tab: b }, { kind: 'layout', layout: 'halves', box: 0 }, SIZE)!;
  assert.equal(shownTab.landing.kind, 'pane');
  assert.equal(ws2.where(SIZE).length, 2, 'nothing yet');
  ws2.drop({ kind: 'tab', tab: b }, { kind: 'layout', layout: 'halves', box: 0 }, SIZE);
  assert.equal(JSON.stringify(ws2.where(SIZE)), JSON.stringify(shownTab.panes.map((p) => p)), 'the same arrangement, the new pane\'s id too');
});

test('the pane beside survives a layout, and is forgotten only when a pane is gone (F9)', () => {
  const { ws, first, a, right } = two();
  ws.drop({ kind: 'pane', pane: right }, { kind: 'layout', layout: 'halves', box: 0 }, SIZE);
  assert.equal(idOf(ws, a), right);
  ws.openBeside(first, entry('lumi'));
  assert.deepEqual(panes(ws).map(places), [['baro', 'lumi'], ['r1']], 'the same pane, wherever it is');
});

test('after a layout drop a click on the strip brings the moved tab, as the one most recently in front (F9, F6)', () => {
  const { ws, tabs } = many(3);
  const second = ws.openAfter(tabs[1], notes('Moss'));
  ws.front(tabs[1]);
  assert.equal(ws.openFromStrip(notes()), tabs[1], 'the Notes tab in front last');
  ws.front(second);
  ws.front(tabs[1]);
  assert.equal(ws.drop({ kind: 'tab', tab: second }, { kind: 'layout', layout: 'halves', box: 0 }, SIZE), true);
  assert.equal(ws.openFromStrip(notes()), second, 'a tab moved into a layout box was fronted last');

  const { ws: ws2, tabs: t2 } = many(3);
  ws2.front(t2[1]);
  ws2.front(t2[2]);
  assert.equal(ws2.drop({ kind: 'pane', pane: idOf(ws2, t2[1]) }, { kind: 'layout', layout: 'thirds', box: 2 }, SIZE), true);
  assert.equal(ws2.openFromStrip(notes()), t2[1], 'so is a pane moved there, through its front tab');
});

// ---- S6: full screen and closing a whole pane (F15, F17) ----

/** [reader] [baro lumi tesi] [Index]: the middle pane holds three tabs, the notes pane has the focus. */
function threePanes() {
  const { ws, first } = start();
  const a = ws.openBeside(first, entry('baro'));
  const b = ws.openAfter(a, entry('lumi'));
  const c = ws.openAfter(b, entry('tesi'));
  const n = ws.openFromStrip(notes());
  return { ws, first, a, b, c, n, middle: idOf(ws, a), notesPane: idOf(ws, n) };
}

test('full screen is the workspace\'s state: one tab fills the window, and where() answers the same before, during and after (F15)', () => {
  const { ws, first, b } = twoWithTabs();
  ws.setSpot(first, 120);
  const before = JSON.stringify(panes(ws));
  assert.equal(ws.fullScreen(), null);
  assert.equal(ws.full(b), true);
  assert.equal(ws.fullScreen(), b);
  assert.equal(JSON.stringify(panes(ws)), before, 'the sizes, order, front tabs, focus and spots are as they were');
  assert.equal(ws.leaveFull(), true);
  assert.equal(ws.fullScreen(), null);
  assert.equal(JSON.stringify(panes(ws)), before);
});

test('full screen starts only for the front tab of a pane, with two panes or more, and not while it is already on (F15)', () => {
  const { ws, first } = start();
  assert.equal(ws.full(first), false, 'one pane: nothing to cover');
  assert.equal(ws.fullScreen(), null);
  const a = ws.openBeside(first, entry('baro'));
  const b = ws.openAfter(a, entry('lumi'));
  assert.equal(ws.full(a), false, 'a tab behind another is not what fills the window');
  assert.equal(ws.full(99), false, 'a tab that is not open');
  assert.equal(ws.full(b), true);
  assert.equal(ws.full(first), false, 'another tab while one is full');
  assert.equal(ws.fullScreen(), b);
});

test('starting and ending full screen tell the window once each; ending when it is not on tells nobody (F15)', () => {
  const { ws, b } = twoWithTabs();
  let told = 0;
  ws.subscribe(() => told++);
  assert.equal(ws.leaveFull(), false);
  assert.equal(told, 0);
  ws.full(b);
  assert.equal(told, 1);
  ws.full(b);
  assert.equal(told, 1, 'already on: nothing to draw');
  ws.leaveFull();
  assert.equal(told, 2);
  ws.full(99);
  assert.equal(told, 2, 'a start that did not happen tells nobody');
});

/** Each way to open a tab or change the arrangement, from [reader] [lumi tesi] with tesi full and baro closed once before. */
const ENDING: [string, (ws: Workspace, t: { first: number; a: number; b: number; c: number; right: number }) => unknown][] = [
  ['a word beside', (ws, t) => ws.openBeside(t.first, entry('x1'))],
  ['a link as a new tab', (ws, t) => ws.openAfter(t.c, entry('x2'))],
  ['a new pane', (ws, t) => ws.openInNewPane(t.c, entry('x3'))],
  ['an app in the strip with none open', (ws) => ws.openFromStrip(notes())],
  ['an app in the strip whose tab is the one full', (ws) => ws.openFromStrip(entry('tesi'))],
  ['"New one" from the strip', (ws) => ws.openNewFromStrip(notes())],
  ['another tab brought to the front (↖)', (ws, t) => ws.front(t.first)],
  ['a tab closed', (ws, t) => ws.close(t.c)],
  ['a tab reopened', (ws) => ws.reopen()],
  ['a pane closed', (ws, t) => ws.closePane(t.right)],
  ['a pane dropped', (ws, t) => ws.drop({ kind: 'tab', tab: t.c }, { kind: 'edge', pane: 1, side: 'bottom' }, SIZE)],
  ['a tab reordered', (ws, t) => ws.reorder(t.c, 0)],
  ['a pane resized', (ws) => ws.resize(ws.hairlines(SIZE)[0].id, 600, SIZE)],
];
for (const [what, act] of ENDING) {
  test(`${what} ends full screen first, and the window is told once (F15, Q12)`, () => {
    const two = twoWithTabs();
    const { ws } = two;
    const t = { ...two, c: ws.openAfter(two.b, entry('tesi')) };
    ws.close(t.a);
    ws.full(t.c);
    assert.equal(ws.fullScreen(), t.c, 'full before');
    let told = 0;
    ws.subscribe(() => told++);
    act(ws, t);
    assert.equal(ws.fullScreen(), null, 'full screen ended');
    assert.equal(told, 1);
  });
}

test('going somewhere in place keeps full screen: Here, ← and →, a spot and a focus change nothing about it (F15)', () => {
  const { ws, b, first } = twoWithTabs();
  ws.full(b);
  assert.equal(ws.go(b, 'tesi'), true);
  assert.equal(ws.back(b), true);
  assert.equal(ws.forward(b), true);
  ws.setSpot(b, 50);
  ws.focus(idOf(ws, first));
  assert.equal(ws.fullScreen(), b);
  ws.front(b);
  assert.equal(ws.fullScreen(), b, 'bringing the full tab itself to the front keeps it');
});

test('a move that does nothing does not end full screen, nor tell anybody', () => {
  const { ws, b, first, right } = twoWithTabs();
  ws.full(b);
  let told = 0;
  ws.subscribe(() => told++);
  assert.equal(ws.drop({ kind: 'pane', pane: right }, { kind: 'body', pane: right }, SIZE), false);
  assert.equal(ws.reorder(first, 0), false);
  assert.equal(ws.reorder(b, 1), true, 'the front tab is already last: the order, the front and the focus are as they were');
  assert.equal(ws.closePane(99), false);
  assert.equal(ws.close(99), false);
  assert.equal(ws.fullScreen(), b);
  assert.equal(told, 0);
});

test('closing a pane removes it, its neighbour takes the space and the focus, and it tells the window once (F17)', () => {
  const { ws, first, right } = twoWithTabs();
  let told = 0;
  ws.subscribe(() => told++);
  assert.equal(ws.closePane(right), true);
  assert.equal(told, 1);
  const [only, ...rest] = panes(ws);
  assert.equal(rest.length, 0);
  assert.deepEqual(only.rect, { x: 0, y: 0, ...SIZE });
  assert.equal(only.focused, true);
  assert.equal(only.tabs[0].id, first);
  assert.equal(ws.closePane(right), false, 'it is gone');
  assert.equal(told, 1);
});

test('closing a pane that is not the focused one leaves the focus where it was (F17)', () => {
  const { ws, middle, notesPane } = threePanes();
  assert.equal(panes(ws).find((p) => p.focused)?.id, notesPane);
  ws.closePane(middle);
  assert.deepEqual(panes(ws).map(places), [['r1'], ['Index']]);
  assert.equal(panes(ws).find((p) => p.focused)?.id, notesPane);
});

test('tabs of a closed pane reopen first tab first: the first into a new pane where it was, the rest into it (F17, F16)', () => {
  const { ws, a, b, c, middle } = threePanes();
  ws.setSpot(b, 77);
  ws.closePane(middle);
  assert.deepEqual(panes(ws).map(places), [['r1'], ['Index']]);
  assert.equal(ws.reopen(), a);
  assert.deepEqual(panes(ws).map(places), [['r1'], ['baro'], ['Index']], 'the first, where the pane was');
  assert.equal(panes(ws)[1].id, middle, 'it is the same pane');
  assert.equal(ws.reopen(), b);
  assert.equal(ws.reopen(), c);
  assert.deepEqual(panes(ws).map(places), [['r1'], ['baro', 'lumi', 'tesi'], ['Index']]);
  assert.equal(panes(ws)[1].tabs[1].spot, 77, 'each at its own spot');
  assert.equal(frontOf(panes(ws)[1]), 'tesi', 'the last to come back is in front');
  assert.equal(ws.reopen(), null, 'nothing else was closed');
});

test('the pane holding the last reader cannot be closed whole, and its view says so; another reader\'s pane can (F17)', () => {
  const { ws, first, a } = twoWithTabs();
  const [left, beside] = panes(ws);
  assert.equal(left.closable, false);
  assert.equal(beside.closable, true);
  assert.equal(ws.closePane(left.id), false);
  assert.equal(panes(ws).length, 2, 'nothing changed');
  // the reader's pane that also holds other tabs is still the last reader's pane
  ws.drop({ kind: 'tab', tab: a }, { kind: 'body', pane: left.id }, SIZE);
  assert.equal(ws.closePane(left.id), false);
  const r2 = ws.openNewFromStrip(reader('r2'));
  assert.ok(panes(ws).filter((p) => p.tabs.some((t) => t.id === r2 || t.id === first)).every((p) => p.closable), 'with two readers either can go');
  assert.equal(ws.closePane(idOf(ws, first)), true);
  assert.equal(panes(ws).filter((p) => p.tabs.some((t) => t.id === r2)).every((p) => !p.closable), true, 'and the other is then the last');
});

test('bringing forward the front tab of an unfocused pane focuses that pane and tells the window once; in full screen the same tab keeps it and another tab ends it (F15)', () => {
  const { ws, first, a, b } = twoWithTabs();
  ws.focus(idOf(ws, first));
  assert.equal(panes(ws).find((p) => p.focused)?.id, idOf(ws, first));
  let told = 0;
  ws.subscribe(() => told++);
  ws.front(b);
  assert.equal(paneOf(ws, b).focused, true);
  assert.equal(told, 1, 'it was already in front, yet the focus moved');
  ws.front(b);
  assert.equal(told, 1, 'now nothing changes');
  ws.full(b);
  told = 0;
  ws.front(b);
  assert.equal(ws.fullScreen(), b, 'the tab already filling the window stays full');
  assert.equal(told, 0);
  ws.front(a);
  assert.equal(ws.fullScreen(), null, 'another tab brought forward ends full screen');
  assert.equal(told, 1);
});

test('bringing forward a tab that is not open changes nothing, tells nobody and keeps full screen (F15)', () => {
  const { ws, a, b } = twoWithTabs();
  ws.close(a);
  ws.full(b);
  let told = 0;
  ws.subscribe(() => told++);
  assert.doesNotThrow(() => ws.front(a), 'a closed tab');
  assert.doesNotThrow(() => ws.front(99), 'a tab never opened');
  assert.equal(ws.fullScreen(), b);
  assert.equal(told, 0);
});

test('after Close all, a later tab joins the pane the first made; it does not use the first one\'s spot (F17, F16)', () => {
  const { ws, a, b, middle, notesPane } = threePanes();
  ws.closePane(middle);
  assert.equal(ws.reopen(), a);
  // the reopened pane goes away again: its only tab is dropped into the notes pane
  ws.drop({ kind: 'tab', tab: a }, { kind: 'body', pane: notesPane }, SIZE);
  assert.deepEqual(panes(ws).map(places), [['r1'], ['Index', 'baro']]);
  assert.equal(ws.reopen(), b);
  assert.deepEqual(panes(ws).map(places), [['r1'], ['Index', 'baro'], ['lumi']], 'beside the focused pane, to its right');
});

// ---- S7: the trail (F18, F19, F20) ----

test('the closed list is every closed tab, newest first, and a pane closed whole lists each of its tabs (F18)', () => {
  const { ws, a, b, c, middle } = threePanes();
  assert.deepEqual(ws.closedList(), [], 'nothing closed yet');
  ws.close(c);
  assert.deepEqual(ws.closedList(), [{ tab: c, app: 'entry', place: 'tesi' }]);
  ws.closePane(middle);
  assert.deepEqual(ws.closedList().map((e) => e.place), ['baro', 'lumi', 'tesi'], 'the pane\'s tabs first tab first, then the one closed before');
  assert.equal(ws.reopen(), a);
  assert.deepEqual(ws.closedList().map((e) => e.tab), [b, c]);
});

test('reopening a given entry puts it back where it was, in front, at its spot, with its steps and origin, and it leaves the list (F18)', () => {
  const { ws, first } = start();
  const a = ws.openBeside(first, entry('baro'));
  const b = ws.openAfter(a, entry('lumi'));
  const c = ws.openAfter(b, entry('tesi'));
  ws.go(b, 'lumi2');
  ws.setSpot(b, 215);
  ws.close(b);
  ws.close(c);
  assert.equal(ws.reopenTab(b), b, 'the older entry, not the newest');
  const pane = paneOf(ws, a);
  assert.deepEqual(pane.tabs.map((t) => t.id), [a, b]);
  const back = pane.tabs[1];
  assert.deepEqual([back.front, back.spot, back.cameFrom, back.back], [true, 215, a, { place: 'lumi', spot: 0 }]);
  assert.equal(pane.focused, true);
  assert.deepEqual(ws.closedList().map((e) => e.tab), [c], 'the newest is still there');
  assert.equal(ws.reopen(), c, 'Ctrl+Shift+T still takes the newest');
});

test('reopening a given entry tells the window once and ends full screen; one that is not in the list changes nothing and tells nobody (F18)', () => {
  const { ws, first } = start();
  const a = ws.openBeside(first, entry('baro'));
  const b = ws.openAfter(a, entry('lumi'));
  ws.close(b);
  ws.full(first);
  let told = 0;
  ws.subscribe(() => told++);
  assert.equal(ws.reopenTab(99), null, 'never closed');
  assert.equal(ws.reopenTab(a), null, 'open, not closed');
  assert.equal(told, 0);
  assert.equal(ws.fullScreen(), first, 'full screen stays when nothing was reopened');
  assert.equal(ws.reopenTab(b), b);
  assert.equal(told, 1);
  assert.equal(ws.fullScreen(), null);
});

test('an entry whose pane is gone comes back as a new pane on its old side; if its neighbour is gone too, beside the focused pane (F18)', () => {
  const { ws, first } = start();
  const e = ws.openBeside(first, entry('baro'));
  const n = ws.openFromStrip(notes());
  ws.close(e);
  ws.close(n);
  assert.deepEqual(panes(ws).map(places), [['r1']]);
  assert.equal(ws.reopenTab(e), e, 'the older entry first: its pane is made again, beside the reader');
  assert.deepEqual(panes(ws).map(places), [['r1'], ['baro']]);
  assert.equal(ws.reopenTab(n), n);
  assert.deepEqual(panes(ws).map(places), [['r1'], ['Index'], ['baro']], 'the same side of the same neighbour, so right next to it');
});

test('a closed entry dropped on a place comes back there as that drop would make it: a pane edge, a row, a window side, a layout box (F18)', () => {
  const { ws, first } = start();
  const e = ws.openBeside(first, entry('baro'));
  ws.go(e, 'baro2');
  ws.setSpot(e, 90);
  ws.close(e);
  const left = idOf(ws, first);
  assert.equal(ws.drop({ kind: 'closed', tab: e }, { kind: 'edge', pane: left, side: 'bottom' }, SIZE), true);
  assert.deepEqual(panes(ws).map(places), [['r1'], ['baro2']], 'below the reader: a column of two');
  const placed = paneOf(ws, e);
  assert.equal(placed.rect.y > 0, true, 'below, not beside');
  assert.deepEqual([placed.tabs[0].front, placed.tabs[0].spot, placed.tabs[0].cameFrom, placed.focused], [true, 90, first, true]);
  assert.deepEqual(ws.closedList(), [], 'the entry left the list');
  ws.close(e);
  assert.equal(ws.drop({ kind: 'closed', tab: e }, { kind: 'row', pane: left, index: 0 }, SIZE), true);
  assert.deepEqual(panes(ws).map(places), [['baro2', 'r1']], 'in the reader\'s row, before its chip');
  ws.close(e);
  assert.equal(ws.drop({ kind: 'closed', tab: e }, { kind: 'window', side: 'left' }, SIZE), true);
  assert.deepEqual(panes(ws).map(places), [['baro2'], ['r1']], 'a new column across the whole window');
  ws.close(e);
  assert.equal(ws.drop({ kind: 'closed', tab: e }, { kind: 'layout', layout: 'halves', box: 1 }, SIZE), true);
  assert.deepEqual(panes(ws).map(places), [['r1'], ['baro2']], 'the second box of halves');
  assert.equal(paneOf(ws, e).focused, true);
});

test('a closed entry dropped on a body joins that pane\'s tabs in front, and on an edge too small to split it joins them too (F18, F8)', () => {
  const { ws, first } = start();
  const e = ws.openBeside(first, entry('baro'));
  ws.close(e);
  assert.equal(ws.drop({ kind: 'closed', tab: e }, { kind: 'body', pane: idOf(ws, first) }, SIZE), true);
  assert.deepEqual(panes(ws).map(places), [['r1', 'baro']]);
  assert.equal(frontOf(panes(ws)[0]), 'baro');
  ws.close(e);
  const tiny = { width: 300, height: 600 };
  assert.equal(ws.drop({ kind: 'closed', tab: e }, { kind: 'edge', pane: idOf(ws, first), side: 'right' }, tiny), true);
  assert.deepEqual(panes(ws).map(places), [['r1', 'baro']], 'a split would leave a pane under 170 px wide');
});

test('a closed entry dropped on nothing it can land on keeps its place in the list, and a drop ends full screen (F18)', () => {
  const { ws, first } = start();
  const e = ws.openBeside(first, entry('baro'));
  const n = ws.openFromStrip(notes());
  ws.close(e);
  assert.equal(ws.drop({ kind: 'closed', tab: e }, { kind: 'body', pane: 99 }, SIZE), false, 'no such pane');
  assert.equal(ws.drop({ kind: 'closed', tab: 99 }, { kind: 'body', pane: idOf(ws, first) }, SIZE), false, 'no such entry');
  assert.equal(ws.drop({ kind: 'closed', tab: e }, { kind: 'layout', layout: 'halves', box: 7 }, SIZE), false, 'no such box');
  assert.deepEqual(ws.closedList().map((x) => x.tab), [e]);
  ws.full(n);
  assert.equal(ws.drop({ kind: 'closed', tab: e }, { kind: 'body', pane: idOf(ws, n) }, SIZE), true);
  assert.equal(ws.fullScreen(), null);
});

test('previewing a closed entry\'s move shows where it lands and changes nothing: the list, the tabs and the arrangement stay (F18)', () => {
  const { ws, first } = start();
  const e = ws.openBeside(first, entry('baro'));
  ws.close(e);
  let told = 0;
  ws.subscribe(() => told++);
  const before = JSON.stringify(panes(ws));
  const shown = ws.preview({ kind: 'closed', tab: e }, { kind: 'edge', pane: idOf(ws, first), side: 'right' }, SIZE);
  assert.ok(shown);
  assert.equal(shown.landing.kind, 'pane');
  assert.deepEqual(shown.panes.map(places), [['r1'], ['baro']], 'what is shown is what lands');
  assert.equal(JSON.stringify(panes(ws)), before);
  assert.deepEqual(ws.closedList().map((x) => x.tab), [e]);
  assert.equal(told, 0);
  assert.equal(ws.preview({ kind: 'closed', tab: e }, { kind: 'body', pane: 99 }, SIZE), null);
  assert.deepEqual(ws.layouts({ kind: 'closed', tab: e }, SIZE), ['halves', 'thirds', 'wide', 'stack', 'quarters']);
  assert.deepEqual(ws.windowSides({ kind: 'closed', tab: e }, SIZE), ['left', 'right', 'top', 'bottom']);
  assert.equal(ws.drop({ kind: 'closed', tab: e }, { kind: 'edge', pane: idOf(ws, first), side: 'right' }, SIZE), true);
  assert.deepEqual(panes(ws).map(places), [['r1'], ['baro']]);
});

test('a new tab dragged from a list opens where it lands, at the top, with its origin; a preview makes no tab (F20)', () => {
  const { ws, first } = start();
  const left = idOf(ws, first);
  ws.setSpot(first, 300);
  const moving = { kind: 'new' as const, spec: reader('Tavish 2:1'), from: first };
  const shown = ws.preview(moving, { kind: 'edge', pane: left, side: 'right' }, SIZE);
  assert.deepEqual(shown?.panes.map(places), [['r1'], ['Tavish 2:1']]);
  assert.deepEqual(panes(ws).map(places), [['r1']], 'nothing was made');
  assert.equal(ws.drop(moving, { kind: 'edge', pane: left, side: 'right' }, SIZE), true);
  const [one, two] = panes(ws);
  assert.deepEqual([places(one), places(two)], [['r1'], ['Tavish 2:1']]);
  const made = two.tabs[0];
  assert.deepEqual([made.spot, made.cameFrom, made.front, two.focused], [0, first, true, true]);
  assert.equal(made.id, 2, 'the preview before it burnt no id');
  assert.equal(one.tabs[0].spot, 300, 'the tab it came from is as it was');
  assert.equal(ws.drop({ kind: 'new', spec: reader('x'), from: 99 }, { kind: 'body', pane: left }, SIZE), false, 'its origin is not open');
  assert.equal(ws.drop(moving, { kind: 'body', pane: 99 }, SIZE), false, 'no such pane');
  assert.equal(ws.drop(moving, { kind: 'layout', layout: 'halves', box: 9 }, SIZE), false, 'no such box');
  assert.equal(panes(ws).length, 2);
  assert.equal(ws.drop(moving, { kind: 'body', pane: left }, SIZE), true);
  assert.deepEqual(places(panes(ws)[0]), ['r1', 'Tavish 2:1']);
  assert.equal(ws.drop(moving, { kind: 'window', side: 'bottom' }, SIZE), true);
  assert.equal(panes(ws).length, 3);
});

test('a new tab dropped on a layout box takes the box, and one dropped on a row lands at that spot (F20)', () => {
  const { ws, first } = start();
  const e = ws.openAfter(first, entry('baro'));
  assert.equal(ws.drop({ kind: 'new', spec: reader('Quill 5:6'), from: first }, { kind: 'layout', layout: 'halves', box: 0 }, SIZE), true);
  assert.deepEqual(panes(ws).map(places), [['Quill 5:6'], ['r1', 'baro']]);
  assert.equal(ws.drop({ kind: 'new', spec: entry('dorlu'), from: e }, { kind: 'row', pane: idOf(ws, first), index: 1 }, SIZE), true);
  assert.deepEqual(places(paneOf(ws, first)), ['r1', 'dorlu', 'baro']);
});

test('the trail opens as a tab just after the focused pane\'s front tab, in front; a second time brings that tab forward where it is (F19)', () => {
  const { ws, first } = start();
  const e = ws.openBeside(first, entry('baro'));
  ws.openAfter(e, entry('lumi'));
  ws.openAfter(first, entry('mira'));
  ws.front(first);
  ws.front(e);
  ws.focus(idOf(ws, first));
  const t = ws.openTrail();
  assert.deepEqual(panes(ws).map(places), [['r1', '', 'mira'], ['baro', 'lumi']], 'the reader\'s pane is focused: after its front tab, not at the end');
  assert.equal(paneOf(ws, t).tabs.find((x) => x.id === t)?.app, 'trail');
  assert.equal(frontOf(paneOf(ws, t)), '');
  ws.front(e);
  assert.equal(ws.openTrail(), t, 'the same tab, not another');
  assert.deepEqual(panes(ws).map(places), [['r1', '', 'mira'], ['baro', 'lumi']], 'where it is');
  assert.equal(paneOf(ws, t).focused, true);
  assert.equal(frontOf(paneOf(ws, t)), '');
  assert.equal(ws.close(t), true);
  assert.equal(ws.closedList()[0].app, 'trail', 'it closes and reopens as any tab');
  assert.equal(ws.reopen(), t);
});

test('opening the trail tells the window once and ends full screen; bringing an open one forward does too (F19)', () => {
  const { ws, first } = start();
  const e = ws.openBeside(first, entry('baro'));
  ws.full(e);
  let told = 0;
  ws.subscribe(() => told++);
  ws.openTrail();
  assert.equal(told, 1);
  assert.equal(ws.fullScreen(), null);
  ws.front(first);
  ws.full(first);
  told = 0;
  ws.openTrail();
  assert.equal(told, 1);
  assert.equal(ws.fullScreen(), null, 'bringing the open one forward ends it too');
});

// ---- S7: what the Stryker run found the tests above did not pin (F18, F19, F20) ----

import { NO_PANE } from '../src/shell/workspace.ts';

test('no pane is the pane of a move from outside the grid: moving "pane -1" changes nothing, though pane 1 exists (F18)', () => {
  const { ws, left, right } = two();
  assert.equal(left, 1);
  const before = JSON.stringify(panes(ws));
  assert.equal(ws.drop({ kind: 'pane', pane: NO_PANE }, { kind: 'edge', pane: right, side: 'bottom' }, SIZE), false);
  assert.equal(JSON.stringify(panes(ws)), before);
});

test('a closed or new tab dropped on a body lands in that pane\'s row, at its end (F18, F20)', () => {
  const { ws, first, a, right } = two();
  const lumi = ws.openAfter(a, entry('lumi'));
  ws.close(lumi);
  const shown = ws.preview({ kind: 'closed', tab: lumi }, { kind: 'body', pane: right }, SIZE);
  assert.deepEqual(shown?.landing, { kind: 'row', pane: right, index: 1 });
  const made = ws.preview({ kind: 'new', spec: entry('tesi'), from: first }, { kind: 'body', pane: right }, SIZE);
  assert.deepEqual(made?.landing, { kind: 'row', pane: right, index: 1 });
});

test('a closed or new tab dropped on a pane\'s edge splits that pane only; a window side spans every pane (F18, F20)', () => {
  const { ws, a, right } = two();
  const closing = ws.openAfter(a, entry('lumi'));
  ws.close(closing);
  assert.equal(ws.drop({ kind: 'closed', tab: closing }, { kind: 'edge', pane: right, side: 'bottom' }, SIZE), true);
  const [reader, entryPane, below] = panes(ws);
  assert.deepEqual([reader.rect.x, reader.rect.width, reader.rect.height], [0, 500, 600], 'the reader\'s pane is not squeezed');
  assert.deepEqual([entryPane.rect.x, entryPane.rect.width], [501, 500]);
  assert.deepEqual([below.rect.x, below.rect.width], [501, 500], 'under the entry pane only');
  assert.equal(below.rect.y > entryPane.rect.y, true);

  const { ws: ws2, a: a2, right: right2 } = two();
  assert.equal(ws2.drop({ kind: 'new', spec: entry('tesi'), from: a2 }, { kind: 'edge', pane: right2, side: 'bottom' }, SIZE), true);
  const [r2, e2, b2] = panes(ws2);
  assert.deepEqual([r2.rect.x, r2.rect.width, r2.rect.height], [0, 500, 600]);
  assert.deepEqual([e2.rect.x, e2.rect.width, b2.rect.x, b2.rect.width], [501, 500, 501, 500]);
});

test('panes made by a closed or new tab get the next pane numbers, one each, and a later pane goes on from there (F18, F20)', () => {
  const { ws, first, a } = two();
  const gone = ws.openAfter(a, entry('lumi'));
  ws.close(gone);
  assert.equal(ws.drop({ kind: 'closed', tab: gone }, { kind: 'layout', layout: 'thirds', box: 2 }, SIZE), true);
  assert.equal(ws.drop({ kind: 'new', spec: entry('tesi'), from: first }, { kind: 'window', side: 'bottom' }, SIZE), true);
  assert.deepEqual(panes(ws).map((p) => p.id).sort(), [1, 2, 3, 4], 'the first two were 1 and 2');
  const later = ws.openInNewPane(first, entry('mira'));
  assert.equal(idOf(ws, later), 5);
});

test('a tab dropped from outside the grid is the one most recently in front: the strip brings it back (F18, F20, F6)', () => {
  const { ws, first } = start();
  const x = ws.openBeside(first, notes('Moss'));
  const y = ws.openAfter(x, notes('Kettle'));
  ws.close(y);
  assert.equal(ws.openFromStrip(notes()), x);
  assert.equal(ws.drop({ kind: 'closed', tab: y }, { kind: 'edge', pane: idOf(ws, first), side: 'bottom' }, SIZE), true);
  assert.equal(ws.openFromStrip(notes()), y, 'a closed entry dropped on an edge');
  ws.front(x);
  assert.equal(ws.drop({ kind: 'new', spec: notes('Harbor'), from: first }, { kind: 'window', side: 'left' }, SIZE), true);
  assert.equal(ws.openFromStrip(notes()), panes(ws)[0].tabs[0].id, 'a new tab dropped on a window side, which is the leftmost pane');
});

test('a closed entry brought back as a new pane is the one most recently in front, and the pane gets the next number (F18, F6)', () => {
  const { ws, first } = start();
  const x = ws.openBeside(first, notes('Moss'));
  const e = ws.openFromStrip(entry('baro'));
  const y = ws.openAfter(e, notes('Kettle'));
  ws.close(y);
  ws.close(e);
  ws.front(x);
  assert.equal(ws.reopenTab(y), y, 'its pane is gone: a new pane, the old number');
  assert.equal(ws.openFromStrip(notes()), y);
});

test('a previewed new tab gives its number back: the next real tab takes it, and the tabs made before are kept (F20)', () => {
  const { ws, first } = start();
  const moving = { kind: 'new' as const, spec: entry('baro'), from: first };
  ws.preview(moving, { kind: 'edge', pane: idOf(ws, first), side: 'right' }, SIZE);
  ws.preview(moving, { kind: 'edge', pane: idOf(ws, first), side: 'right' }, SIZE);
  assert.equal(ws.openBeside(first, entry('lumi')), 2);
  assert.equal(ws.openAfter(first, entry('tesi')), 3);
  assert.equal(ws.close(2), true);
  assert.equal(ws.reopenTab(2), 2, 'a tab made before a preview is not forgotten by it');
});

test('two trail tabs open: the one most recently in front is the one brought forward (F19)', () => {
  const { ws, first } = start();
  const e = ws.openBeside(first, entry('baro'));
  const one = ws.openTrail();
  ws.close(one);
  const two2 = ws.openTrail();
  assert.notEqual(one, two2);
  assert.equal(ws.reopenTab(one), one);
  ws.front(two2);
  assert.equal(ws.openTrail(), two2);
  ws.front(one);
  assert.equal(ws.openTrail(), one);
  ws.front(two2);
  ws.front(e);
  assert.equal(ws.openTrail(), two2, 'the later of the two, not the first made');
});

test('the trail tab opens right after the front tab, wherever that is among several (F19)', () => {
  const { ws, first } = start();
  const a = ws.openAfter(first, entry('baro'));
  ws.openAfter(a, entry('lumi'));
  ws.openAfter(a, entry('tesi'));
  ws.front(a);
  ws.openTrail();
  assert.deepEqual(places(panes(ws)[0]), ['r1', 'baro', '', 'tesi', 'lumi']);
});

test('a place a tab moved to by itself is its place, with no step to go back over (reader items 1 and 2)', () => {
  const { ws, first } = start();
  assert.equal(ws.moved(first, 'r2'), true);
  assert.deepEqual(places(panes(ws)[0]), ['r2']);
  assert.equal(ws.back(first), false, 'moving by itself left nothing to go back to');
  assert.equal(ws.moved(first, 'r2'), false, 'the same place again changes nothing');
  assert.equal(ws.moved(99, 'r3'), false, 'a tab that is not open has no place');
});

test('moving by itself tells the window once, and says nothing for a closed tab, which comes back where it was', () => {
  const { ws, first } = start();
  const other = ws.openBeside(first, entry('baro'));
  let told = 0;
  ws.subscribe(() => { told++; });
  ws.moved(other, 'lumi');
  assert.equal(told, 1);
  assert.equal(ws.close(other), true);
  told = 0;
  assert.equal(ws.moved(other, 'seld'), false);
  assert.equal(told, 0);
  ws.reopen();
  assert.deepEqual(places(paneOf(ws, other)), ['lumi']);
});
