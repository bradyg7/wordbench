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
  const s = ws.openFromStrip({ app: 'search', place: 'home' });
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
