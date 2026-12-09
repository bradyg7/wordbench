// The window's command lines (design/features/frame, F27; S9 build calls, Q55, Q56): what a line does to the workspace and
// what it prints. A line acts only on the focused pane and its front tab, and a line that cannot be done changes nothing.
// The keys (keys.ts) and `wb do` both come here. No page: plain TypeScript with erasable syntax, so the unit tests run it
// with `node --experimental-strip-types`.
import { STRIP_SIDES } from './stripplan.ts';
import { THEMES } from './theme.ts';
import type { Theme } from './theme';
import { LAYOUT_NAMES } from './workspace.ts';
import type { AppId, LayoutName, PaneView, Side, Size, TabId, TabView, Workspace } from './workspace';

export interface LineHost {
  workspace: Workspace;
  size(): Size;
  label(tab: { app: AppId; place: string }): string;
  /** Reads where a tab is scrolled to now, before a line takes it out of its place. */
  flush(tab: TabId): void;
  theme(): Theme;
  setTheme(theme: Theme): void;
  strip(): StripPlace;
  setStrip(place: StripPlace): void;
}

/** Which edge the strip is on, kept while it is hidden so that showing it brings it back there. */
export interface StripPlace { side: Side; hidden: boolean }

/** `moved`: the line changed which panes or tabs show or have the focus, so the window closes what is open over them and takes the keyboard there. */
export type Reply = { ok: true; said: string; moved: boolean } | { ok: false; error: string };

/** Reads the spot of every tab of a pane, before the pane is closed or moved. */
export const flushPane = (flush: (tab: TabId) => void, pane: PaneView | undefined): void => {
  for (const tab of pane?.tabs ?? []) flush(tab.id);
};

const STRIP_WORDS = [...STRIP_SIDES, 'hide', 'show'];
const LINES = [
  'tab next|prev|left|right|back|forward|close|reopen',
  'pane next|prev|close',
  'move left|right|top|bottom',
  `layout ${LAYOUT_NAMES.join('|')} [box]`,
  'full, full off',
  `theme ${THEMES.join('|')}`,
  `strip ${STRIP_WORDS.join('|')}`,
  'window',
];

/** A layout's boxes, in the order the workspace counts them (column by column, top to bottom); the first is taken when none is named. */
const BOXES: Record<LayoutName, string[]> = {
  halves: ['left', 'right'],
  thirds: ['left', 'middle', 'right'],
  wide: ['left', 'right'],
  stack: ['left', 'top-right', 'bottom-right'],
  quarters: ['top-left', 'bottom-left', 'top-right', 'bottom-right'],
};
const SIDES: readonly Side[] = ['left', 'right', 'top', 'bottom'];

const said = (text: string): Reply => ({ ok: true, said: text, moved: true });
/** A line that moved no pane or tab. */
const told = (text: string): Reply => ({ ok: true, said: text, moved: false });
const failed = (error: string): Reply => ({ ok: false, error });
const ONE_PANE = 'there is only one pane';

const frontOf = (view: PaneView): TabView => view.tabs.find((tab) => tab.front)!;

/** What a line is run against: the panes as they are now, the focused one and its front tab. */
function now(host: LineHost) {
  const views = host.workspace.where(host.size());
  const pane = views.find((view) => view.focused)!;
  return { views, pane, front: frontOf(pane) };
}

function tabLine(host: LineHost, word: string): Reply | null {
  const { workspace } = host;
  const { pane, front } = now(host);
  const count = pane.tabs.length;
  const at = pane.tabs.indexOf(front);
  const name = host.label(front);
  if (word === 'next' || word === 'prev') {
    if (count < 2) return failed('this pane has only one tab');
    const to = pane.tabs[(at + (word === 'next' ? 1 : count - 1)) % count];
    workspace.front(to.id);
    return said(`in front: ${host.label(to)}`);
  }
  if (word === 'left' || word === 'right') {
    const left = word === 'left';
    if (at === (left ? 0 : count - 1)) return failed(`${name} is already ${left ? 'first' : 'last'}`);
    workspace.reorder(front.id, at + (left ? -1 : 1));
    return said(`moved ${name} ${word}`);
  }
  if (word === 'back' || word === 'forward') {
    const step = word === 'back' ? front.back : front.forward;
    if (!step) return failed(`nothing to go ${word} to`);
    host.flush(front.id);
    workspace[word](front.id);
    return said(`${word} to ${host.label({ app: front.app, place: step.place })}`);
  }
  if (word === 'close') {
    if (!front.closable) return failed('the last reader stays open');
    host.flush(front.id);
    workspace.close(front.id);
    return said(`closed ${name}`);
  }
  if (word === 'reopen') {
    const back = workspace.reopen();
    if (back === null) return failed('nothing to reopen');
    return said(`reopened ${host.label(now(host).views.flatMap((view) => view.tabs).find((tab) => tab.id === back)!)}`);
  }
  return null;
}

function paneLine(host: LineHost, word: string): Reply | null {
  const { workspace } = host;
  const { views, pane } = now(host);
  if (word === 'next' || word === 'prev') {
    if (views.length < 2) return failed(ONE_PANE);
    const to = views[(views.indexOf(pane) + (word === 'next' ? 1 : views.length - 1)) % views.length];
    workspace.leaveFull();
    workspace.focus(to.id);
    return said(`focus: ${host.label(frontOf(to))}`);
  }
  if (word === 'close') {
    if (!pane.closable) return failed('this pane holds the last reader');
    const names = pane.tabs.map((tab) => host.label(tab));
    flushPane(host.flush, pane);
    workspace.closePane(pane.id);
    return said(`closed the pane: ${names.join(', ')}`);
  }
  return null;
}

function moveLine(host: LineHost, word: string): Reply | null {
  const side = SIDES.find((candidate) => candidate === word);
  if (!side) return null;
  const { views, pane, front } = now(host);
  if (views.length < 2) return failed(ONE_PANE);
  flushPane(host.flush, pane);
  const moved = host.workspace.drop({ kind: 'pane', pane: pane.id }, { kind: 'window', side }, host.size());
  return moved ? said(`moved ${host.label(front)} to the ${side}`) : failed('no room to move it there');
}

/** `typed` is the box as the person wrote it, for the failure that names it. */
function layoutLine(host: LineHost, word: string, typed: string | undefined): Reply | null {
  const name = LAYOUT_NAMES.find((candidate) => candidate === word);
  if (!name) return null;
  const boxes = BOXES[name];
  const box = typed === undefined ? 0 : boxes.indexOf(typed.toLowerCase());
  if (box < 0) return failed(`${name} has no box "${typed}". Its boxes: ${boxes.join(', ')}`);
  const { views, pane, front } = now(host);
  if (views.length < 2) return failed(ONE_PANE);
  const moving = { kind: 'pane' as const, pane: pane.id };
  if (!host.workspace.layouts(moving, host.size()).includes(name)) return failed(`${name} does not fit this window`);
  flushPane(host.flush, pane);
  host.workspace.drop(moving, { kind: 'layout', layout: name, box }, host.size());
  return said(`layout ${name}: ${host.label(front)} in ${boxes[box]}`);
}

function fullLine(host: LineHost, off: boolean): Reply {
  const { workspace } = host;
  if (off) return workspace.leaveFull() ? said('full screen off') : failed('not full screen');
  const { views, front } = now(host);
  if (views.length < 2) return failed(ONE_PANE);
  return workspace.full(front.id) ? said(`full screen: ${host.label(front)}`) : failed('already full screen');
}

function themeLine(host: LineHost, typed: string): Reply {
  const theme = THEMES.find((candidate) => candidate === typed.toLowerCase());
  if (!theme) return failed(`no theme "${typed}". Themes: ${THEMES.join(', ')}`);
  host.setTheme(theme);
  return told(`theme: ${theme}`);
}

const stripSaid = ({ side, hidden }: StripPlace) => `strip: ${hidden ? 'hidden' : side}`;

function stripLine(host: LineHost, typed: string): Reply {
  const word = typed.toLowerCase();
  if (!STRIP_WORDS.includes(word)) return failed(`no strip place "${typed}". Strip: ${STRIP_WORDS.join(', ')}`);
  const was = host.strip().side;
  const side = STRIP_SIDES.find((candidate) => candidate === word) ?? was;
  const place = { side, hidden: word === 'hide' };
  host.setStrip(place);
  // `said`, not `told`: the grid changes, so what is open over the panes would be in the wrong spot
  return said(stripSaid(place));
}

/** The arrangement as plain text: the panes in reading order, each with its tabs (">" is the one in front). */
function windowText(host: LineHost): string {
  const { views } = now(host);
  const full = host.workspace.fullScreen();
  const fullTab = views.flatMap((view) => view.tabs).find((tab) => tab.id === full);
  const panes = views.flatMap((view, index) => [
    `pane ${index + 1}${view.focused ? ' (focused)' : ''} at ${view.rect.x},${view.rect.y} size ${view.rect.width}x${view.rect.height}`,
    ...view.tabs.map((tab) => `  ${tab.front ? '>' : ' '} ${host.label(tab)} [${tab.app}]`),
  ]);
  return [
    ...panes,
    `full screen: ${fullTab ? host.label(fullTab) : 'off'}`,
    `theme: ${host.theme()}`,
    stripSaid(host.strip()),
    `closed tabs: ${host.workspace.closedList().length}`,
  ].join('\n');
}

/** Words are read whatever their case, and extra spaces are ignored. */
export function runLine(host: LineHost, line: string): Reply {
  const typed = line.trim().split(/\s+/);
  const [verb, word] = typed.map((one) => one.toLowerCase());
  const count = typed.length;
  let reply: Reply | null = null;
  if (verb === 'tab' && count === 2) reply = tabLine(host, word);
  else if (verb === 'pane' && count === 2) reply = paneLine(host, word);
  else if (verb === 'move' && count === 2) reply = moveLine(host, word);
  else if (verb === 'layout' && (count === 2 || count === 3)) reply = layoutLine(host, word, typed[2]);
  else if (verb === 'full' && (count === 1 || (count === 2 && word === 'off'))) reply = fullLine(host, word === 'off');
  else if (verb === 'theme' && count > 1) reply = themeLine(host, typed.slice(1).join(' '));
  else if (verb === 'strip' && count > 1) reply = stripLine(host, typed.slice(1).join(' '));
  else if (verb === 'window' && count === 1) reply = told(windowText(host));
  return reply ?? failed(`not a window command: "${line.trim()}"\n${LINES.join('\n')}`);
}
