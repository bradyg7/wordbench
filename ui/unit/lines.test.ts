// The window's command lines (design/features/frame, F26 and F27; S9 and S10 build calls): what each line does to the workspace, what it
// prints and how it fails. No window: the sizes, labels, theme and strip are stand-ins, and the places are made-up words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { flushPane, runLine } from '../src/shell/lines.ts';
import type { LineHost, StripPlace } from '../src/shell/lines.ts';
import { createWorkspace, READER } from '../src/shell/workspace.ts';
import type { PaneView, Size, Workspace } from '../src/shell/workspace.ts';
import type { Theme } from '../src/shell/theme.ts';

const SIZE: Size = { width: 1280, height: 800 };
const entry = (place: string) => ({ app: 'entry', place });

/** A window of one reader tab (tab 1, labelled "r1"), and what the lines are given. */
function start(size: Size = SIZE) {
  const ws = createWorkspace({ app: READER, place: 'r1' });
  const flushed: number[] = [];
  let theme: Theme = 'system';
  let strip: StripPlace = { side: 'left', hidden: false };
  const host: LineHost = {
    workspace: ws,
    size: () => size,
    label: (tab) => `the ${tab.place}`,
    flush: (tab) => { flushed.push(tab); ws.setSpot(tab, 7); },
    theme: () => theme,
    setTheme: (next) => { theme = next; },
    strip: () => strip,
    setStrip: (next) => { strip = next; },
  };
  return { ws, host, flushed, theme: () => theme, strip: () => strip };
}

const views = (ws: Workspace) => ws.where(SIZE);
const focused = (ws: Workspace): PaneView => views(ws).find((view) => view.focused)!;
const places = (view: PaneView) => view.tabs.map((tab) => tab.place);
const front = (view: PaneView) => view.tabs.find((tab) => tab.front)!;
/** The line succeeds and prints this; `moved` says whether it moved a pane or a tab, which all but `theme` and `window` do. */
const prints = (host: LineHost, line: string, said: string, moved = true) => assert.deepEqual(runLine(host, line), { ok: true, said, moved }, line);
/** The line fails with this reason, and nothing changes (reading where a tab is scrolled to is not a change). */
function fails(host: LineHost, line: string, error: string) {
  const all = () => JSON.stringify([host.workspace.snapshot(), host.workspace.fullScreen(), host.theme(), host.strip()], (key, value) => (key === 'spot' ? undefined : value));
  const before = all();
  assert.deepEqual(runLine(host, line), { ok: false, error }, line);
  assert.equal(all(), before, `${line} changed nothing`);
}

/** A reader on the left, and a focused pane of three words, "baro" "lumi" "tavi", with "lumi" in front. */
function three() {
  const at = start();
  const baro = at.ws.openBeside(1, entry('baro'));
  const lumi = at.ws.openAfter(baro, entry('lumi'));
  const tavi = at.ws.openAfter(lumi, entry('tavi'));
  at.ws.front(lumi);
  return { ...at, baro, lumi, tavi };
}

test('tab next and tab prev bring the next or last tab of the focused pane in front, wrapping round (F27)', () => {
  const { ws, host } = three();
  prints(host, 'tab next', 'in front: the tavi');
  prints(host, 'tab next', 'in front: the baro');
  prints(host, 'tab prev', 'in front: the tavi');
  prints(host, 'tab prev', 'in front: the lumi');
  assert.equal(front(focused(ws)).place, 'lumi');
  ws.front(1);
  fails(host, 'tab next', 'this pane has only one tab');
  fails(host, 'tab prev', 'this pane has only one tab');
});

test('with exactly two tabs, tab next and tab prev each bring the other in front (F27)', () => {
  const { ws, host } = start();
  const baro = ws.openBeside(1, entry('baro'));
  ws.openAfter(baro, entry('lumi'));
  ws.front(baro);
  prints(host, 'tab next', 'in front: the lumi');
  prints(host, 'tab prev', 'in front: the baro');
});

test('with exactly two panes, pane next and pane prev each focus the other (F27)', () => {
  const { ws, host } = start();
  ws.openBeside(1, entry('baro'));
  prints(host, 'pane next', 'focus: the r1');
  prints(host, 'pane prev', 'focus: the baro');
});

test('tab left and tab right move the front tab one place, and stop at the ends (F27)', () => {
  const { ws, host } = three();
  prints(host, 'tab left', 'moved the lumi left');
  assert.deepEqual(places(focused(ws)), ['lumi', 'baro', 'tavi']);
  fails(host, 'tab left', 'the lumi is already first');
  prints(host, 'tab right', 'moved the lumi right');
  prints(host, 'tab right', 'moved the lumi right');
  assert.deepEqual(places(focused(ws)), ['baro', 'tavi', 'lumi']);
  fails(host, 'tab right', 'the lumi is already last');
  ws.front(1);
  fails(host, 'tab left', 'the r1 is already first');
  fails(host, 'tab right', 'the r1 is already last');
});

test('tab back and tab forward step the front tab, reading its spot first (F4, F27)', () => {
  const { ws, host, flushed, lumi } = three();
  fails(host, 'tab back', 'nothing to go back to');
  fails(host, 'tab forward', 'nothing to go forward to');
  ws.go(lumi, 'mero');
  prints(host, 'tab back', 'back to the lumi');
  assert.equal(front(focused(ws)).place, 'lumi');
  assert.equal(front(focused(ws)).forward!.spot, 7, 'where the tab was is the spot just read');
  prints(host, 'tab forward', 'forward to the mero');
  assert.equal(front(focused(ws)).back!.spot, 7);
  assert.deepEqual(flushed, [lumi, lumi]);
});

test('tab close closes the front tab, reading its spot first; tab reopen brings it back; the last reader stays (F16, F27)', () => {
  const { ws, host, flushed, lumi } = three();
  fails(host, 'tab reopen', 'nothing to reopen');
  prints(host, 'tab close', 'closed the lumi');
  assert.deepEqual(places(focused(ws)), ['baro', 'tavi']);
  assert.deepEqual(flushed, [lumi]);
  prints(host, 'tab reopen', 'reopened the lumi');
  assert.equal(front(focused(ws)).id, lumi);
  assert.equal(front(focused(ws)).spot, 7, 'back at the spot read on closing');
  ws.front(1);
  fails(host, 'tab close', 'the last reader stays open');
});

test('pane next and pane prev focus the next or last pane in reading order, wrapping round, ending full screen (F27)', () => {
  const { ws, host } = start();
  fails(host, 'pane next', 'there is only one pane');
  fails(host, 'pane prev', 'there is only one pane');
  const baro = ws.openBeside(1, entry('baro'));
  ws.openInNewPane(baro, entry('lumi'));
  prints(host, 'pane next', 'focus: the r1');
  prints(host, 'pane next', 'focus: the baro');
  prints(host, 'pane prev', 'focus: the r1');
  prints(host, 'pane prev', 'focus: the lumi');
  ws.full(front(focused(ws)).id);
  prints(host, 'pane next', 'focus: the r1');
  assert.equal(ws.fullScreen(), null, 'full screen ended');
});

test('a pane that is not there has no spots to read', () => {
  const read: string[] = [];
  flushPane((tab) => read.push(String(tab)), undefined);
  assert.deepEqual(read, []);
});

test('pane close closes the focused pane without asking, naming every tab and reading their spots; never the last reader\'s (F17, F27)', () => {
  const { ws, host, flushed, baro, lumi, tavi } = three();
  prints(host, 'pane close', 'closed the pane: the baro, the lumi, the tavi');
  assert.equal(views(ws).length, 1);
  assert.deepEqual(flushed, [baro, lumi, tavi]);
  fails(host, 'pane close', 'this pane holds the last reader');
});

test('move puts the focused pane along that edge of the window; one pane or no room fails (F10, F27)', () => {
  const alone = start();
  fails(alone.host, 'move left', 'there is only one pane');
  for (const [side, at] of [['left', 'x'], ['top', 'y']] as const) {
    const { ws, host, flushed, baro, lumi, tavi } = three();
    prints(host, `move ${side}`, `moved the lumi to the ${side}`);
    assert.equal(focused(ws).rect[at], 0, side);
    assert.equal(front(focused(ws)).id, lumi, 'the pane that was focused');
    assert.deepEqual(flushed, [baro, lumi, tavi], 'the spots of the tabs that move are read');
  }
  for (const side of ['right', 'bottom']) {
    const { ws, host } = three();
    ws.focus(views(ws)[0].id);
    prints(host, `move ${side}`, `moved the r1 to the ${side}`);
    const { rect } = focused(ws);
    assert.equal(side === 'right' ? rect.x + rect.width : rect.y + rect.height, side === 'right' ? SIZE.width : SIZE.height, side);
  }
  // 400 px wide holds two panes side by side, and no more: there is no row to be had above them either at 200 px tall
  const tight = start({ width: 400, height: 200 });
  tight.ws.openBeside(1, entry('baro'));
  fails(tight.host, 'move top', 'no room to move it there');
});

test('layout puts the focused pane in the box named, or the layout\'s first (F9, F27)', () => {
  // boxes are counted column by column, top to bottom
  const boxes = {
    halves: ['left', 'right'], thirds: ['left', 'middle', 'right'], wide: ['left', 'right'],
    stack: ['left', 'top-right', 'bottom-right'], quarters: ['top-left', 'bottom-left', 'top-right', 'bottom-right'],
  };
  const full = () => {
    const at = start();
    let last = at.ws.openBeside(1, entry('baro'));
    last = at.ws.openInNewPane(last, entry('lumi'));
    at.ws.openInNewPane(last, entry('tavi'));
    return at;
  };
  /** What is where: the lines read the spots, which these stand-ins change. */
  const where = (ws: Workspace) => views(ws).map((view) => [view.rect, places(view), view.focused]);
  for (const [name, named] of Object.entries(boxes)) {
    named.forEach((box, index) => {
      const { ws, host } = full();
      const expected = full().ws;
      expected.drop({ kind: 'pane', pane: focused(expected).id }, { kind: 'layout', layout: name as 'halves', box: index }, SIZE);
      prints(host, `layout ${name} ${box}`, `layout ${name}: the tavi in ${box}`);
      assert.deepEqual(where(ws), where(expected), `${name} ${box}`);
    });
    const { host } = full();
    prints(host, `layout ${name}`, `layout ${name}: the tavi in ${named[0]}`);
  }
  const { host, baro, lumi, tavi, flushed } = three();
  prints(host, 'layout wide right', 'layout wide: the lumi in right');
  assert.deepEqual(flushed, [baro, lumi, tavi]);
});

test('layout fails for a box the layout has not, for one that does not fit, and with one pane (F27)', () => {
  const alone = start();
  fails(alone.host, 'layout halves', 'there is only one pane');
  const { host } = three();
  fails(host, 'layout halves middle', 'halves has no box "middle". Its boxes: left, right');
  fails(host, 'layout stack Top', 'stack has no box "Top". Its boxes: left, top-right, bottom-right');
  const narrow = start({ width: 400, height: 800 });
  const baro = narrow.ws.openBeside(1, entry('baro'));
  narrow.ws.openInNewPane(baro, entry('lumi'));
  fails(narrow.host, 'layout thirds', 'thirds does not fit this window');
});

test('full and full off start and end full screen on the focused pane (F15, F27)', () => {
  const { ws, host } = start();
  fails(host, 'full', 'there is only one pane');
  fails(host, 'full off', 'not full screen');
  const baro = ws.openBeside(1, entry('baro'));
  prints(host, 'full', 'full screen: the baro');
  assert.equal(ws.fullScreen(), baro);
  fails(host, 'full', 'already full screen');
  prints(host, 'full off', 'full screen off');
  assert.equal(ws.fullScreen(), null);
});

test('theme sets the theme named; any other name fails with the four there are (F27)', () => {
  const { host, theme } = start();
  for (const name of ['dark', 'light', 'e-ink', 'system']) {
    prints(host, `theme ${name}`, `theme: ${name}`, false);
    assert.equal(theme(), name);
  }
  fails(host, 'theme Sepia', 'no theme "Sepia". Themes: system, light, dark, e-ink');
  fails(host, 'theme Dark  Mode', 'no theme "Dark Mode". Themes: system, light, dark, e-ink');
});

test('window prints the arrangement: panes in reading order, their tabs, full screen, the theme, the strip and the closed tabs (F23, F26, F27)', () => {
  const { ws, host } = start();
  const baro = ws.openBeside(1, entry('baro'));
  const moss = ws.openAfter(baro, { app: 'notes', place: 'Moss' });
  ws.close(ws.openAfter(moss, entry('lumi')));
  ws.front(baro);
  ws.front(1);
  ws.focus(views(ws)[1].id);
  prints(host, 'window', [
    'pane 1 at 0,0 size 640x800',
    '  > the r1 [reader]',
    'pane 2 (focused) at 641,0 size 639x800',
    '  > the baro [entry]',
    '    the Moss [notes]',
    'full screen: off',
    'theme: system',
    'strip: left',
    'closed tabs: 1',
  ].join('\n'), false);
  runLine(host, 'full');
  runLine(host, 'theme dark');
  const reply = runLine(host, 'window');
  assert.ok(reply.ok && reply.said.includes('\nfull screen: the baro\ntheme: dark\n'), JSON.stringify(reply));
  runLine(host, 'strip hide');
  const after = runLine(host, 'window');
  assert.ok(after.ok && after.said.includes('\nstrip: hidden\n'), JSON.stringify(after));
});

test('strip puts the strip on the edge named and shows it; hide and show keep the edge (F26)', () => {
  const { host, strip } = start();
  for (const side of ['right', 'top', 'bottom', 'left'] as const) {
    prints(host, `strip ${side}`, `strip: ${side}`);
    assert.deepEqual(strip(), { side, hidden: false });
  }
  prints(host, 'strip top', 'strip: top');
  prints(host, 'strip hide', 'strip: hidden');
  assert.deepEqual(strip(), { side: 'top', hidden: true });
  prints(host, 'strip show', 'strip: top');
  assert.deepEqual(strip(), { side: 'top', hidden: false });
  prints(host, 'strip hide', 'strip: hidden');
  prints(host, 'Strip   BOTTOM', 'strip: bottom');
  assert.deepEqual(strip(), { side: 'bottom', hidden: false });
});

test('anything else after strip fails with the places there are (F26)', () => {
  const { host } = start();
  fails(host, 'strip Middle', 'no strip place "Middle". Strip: left, right, top, bottom, hide, show');
  fails(host, 'strip top  now', 'no strip place "top now". Strip: left, right, top, bottom, hide, show');
});

test('words are read whatever their case and spacing (F27)', () => {
  const { host } = three();
  prints(host, '  TAB    Next ', 'in front: the tavi');
  prints(host, 'Theme   DARK', 'theme: dark', false);
  prints(host, 'Layout WIDE Right', 'layout wide: the tavi in right');
});

test('anything else is not a window command, and the lines there are follow; no line names a pane or a tab (F27)', () => {
  const { host } = three();
  const list = [
    'tab next|prev|left|right|back|forward|close|reopen',
    'pane next|prev|close',
    'move left|right|top|bottom',
    'layout halves|thirds|wide|stack|quarters [box]',
    'full, full off',
    'theme system|light|dark|e-ink',
    'strip left|right|top|bottom|hide|show',
    'window',
  ].join('\n');
  const others = [
    '', 'tab', 'tab 3', 'tab next 2', 'pane Notes', 'pane close 2', 'pane', 'move', 'move up', 'move left now', 'layout', 'layout fifths',
    'layout halves left right', 'full on', 'full off now', 'theme', 'window 2', 'strip', 'open notes', 'toString', 'tab constructor',
  ];
  for (const line of others) fails(host, line, `not a window command: "${line}"\n${list}`);
  fails(host, '  open notes  ', `not a window command: "open notes"\n${list}`);
});
