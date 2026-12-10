// The new window's real apps, in the strip's order (the trail is the shell's own and follows them), and what the window
// does with them as it starts and as it is left. The test app (shell/testapp.ts) stands in for all of this in the frame's
// specs.
import '@fontsource/literata/400.css';
import '@fontsource/literata/400-italic.css';
import '@fontsource/literata/500-italic.css';
import '@fontsource/literata/700.css';
import './apps.css';
import { api } from '../api';
import type { App } from '../shell/content';
import { READER } from '../shell/workspace';
import type { Workspace } from '../shell/workspace';
import { legendApp, settingsApp } from './others';
import { parsePlace, placeText } from './place';
import { readerApp } from './reader';
import { oldPlace, takeSwitch, toOldWindow } from './switching';

/** Where a reader opens when nothing was ever read. */
const FIRST_PLACE = { code: 'NUM', chapter: 25, verse: 1 };

/** The most recently used reader tab: the one whose verse goes with the person to the old window. */
function readerTab(workspace: Workspace) {
  const readers = workspace.snapshot().tabs.filter((tab) => tab.app === READER);
  return readers.sort((a, b) => b.touched - a.touched)[0];
}

export async function bibleApps(workspace: () => Workspace) {
  const books = (await api.books()).data;
  const leave = () => {
    const tab = readerTab(workspace());
    return toOldWindow(tab ? parsePlace(tab.place) : null);
  };
  const apps: App[] = [readerApp(books, oldPlace() ?? FIRST_PLACE), legendApp(), settingsApp(leave)];
  return {
    apps,
    /** After the kept arrangement is back: a window just chosen opens its reader at the verse the old one was on. */
    arrive() {
      const at = takeSwitch() ? oldPlace() : null;
      const tab = at ? readerTab(workspace()) : undefined;
      if (!at || !tab) return;
      workspace().go(tab.id, placeText(at));
      workspace().front(tab.id);
    },
    /** Tells the core the window has drawn, which then settles what an update left behind. */
    ready() {
      void api.uiReady({ nav_to_ready_ms: performance.now(), size: [innerWidth, innerHeight], dpr: devicePixelRatio }).catch(() => {});
    },
  };
}
