// The frame's rules, tested at the workspace (design/features/frame, items F1, F2, F3, F6, F16, F22): no window, only its
// commands and its one query. The apps and places are the test app's made-up names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorkspace, READER } from '../src/shell/workspace.ts';
import type { PaneView, Workspace } from '../src/shell/workspace.ts';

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

test('a tab dropped on its own row or body changes nothing; on its own edge it becomes a pane of its own (F10)', () => {
  const { ws, b, right } = twoWithTabs();
  let told = 0;
  ws.subscribe(() => told++);
  assert.equal(ws.drop({ kind: 'tab', tab: b }, { kind: 'row', pane: right, index: 0 }, SIZE), false);
  assert.equal(ws.drop({ kind: 'tab', tab: b }, { kind: 'body', pane: right }, SIZE), false);
  assert.equal(told, 0);
  assert.equal(ws.preview({ kind: 'tab', tab: b }, { kind: 'body', pane: right }, SIZE), null);
  assert.equal(ws.drop({ kind: 'tab', tab: b }, { kind: 'edge', pane: right, side: 'bottom' }, SIZE), true);
  assert.equal(told, 1);
  const [, upper, lower] = panes(ws);
  assert.deepEqual([places(upper), places(lower)], [['baro'], ['lumi']]);
  assert.ok(lower.rect.y > upper.rect.y);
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
