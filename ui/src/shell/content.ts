// The tab-content seam (design/features/frame, "Seams the shell's tests cross"): what an app gives the shell for a tab.
// The shell's test app fills it now; the Bible app and the others fill it as they move in.

import type { AppId } from './workspace';

/**
 * Where an app asks the shell to open something: a pane beside the one asking, a new tab right after the asking tab, or
 * here, in the asking tab itself (going somewhere, F4). Here is only for a place of the tab's own app: a tab never
 * changes its app, so the shell refuses anything else.
 */
export type Where = 'beside' | 'tab' | 'here';

export interface OpenRequest { where: Where; app: AppId; place: string }

/** What an element in a tab opens: an app and a place of it. */
export interface Openable { app: AppId; place: string }

/** What the shell hands an app for one tab. */
export interface TabHost {
  open(request: OpenRequest): void;
  /**
   * Marks an item of a list that opens a thing (the app and place it opens, F20): the shell makes it draggable into the grid,
   * where it opens as a new tab. A click on it is still the app's own (a list's "Go to" goes in place).
   */
  draggable(item: HTMLElement, opens: Openable): void;
  /**
   * The app saying its tab is now at another place of its own, without having been sent there (a reader scrolled into
   * another chapter): only the tab's name, the kept place and the trail follow. The element stays and no step is added.
   */
  moved(place: string): void;
}

export interface App {
  id: AppId;
  /** The app's name in the strip. */
  name: string;
  /** The inside of a 24 by 24 SVG icon (stroked paths), for the strip. */
  icon: string;
  /** Whether the strip shows this app; an entry, say, is only ever opened from a word. */
  inStrip: boolean;
  /** The place the strip opens when the app has none open. */
  home: string;
  label(place: string): string;
  /**
   * What the element a right-click landed on (or inside) opens, or null when it opens nothing, which leaves the browser's
   * own menu to show (F5). The app owns what is openable (a word, a link); the shell owns the menu and what each choice does.
   */
  openableAt?(target: Element): Openable | null;
  /** Draws a place into an element the shell keeps alive for the tab; the shell never redraws it. */
  draw(place: string, into: HTMLElement, host: TabHost): void;
}
