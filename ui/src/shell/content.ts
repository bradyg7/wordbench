// The tab-content seam (design/features/frame, "Seams the shell's tests cross"): what an app gives the shell for a tab.
// The shell's test app fills it now; the Bible app and the others fill it as they move in.

import type { AppId } from './workspace';

/** Where an app asks the shell to open something: a pane beside the one asking, or a new tab right after the asking tab. */
export type Where = 'beside' | 'tab';

export interface OpenRequest { where: Where; app: AppId; place: string }

/** What the shell hands an app for one tab. */
export interface TabHost {
  open(request: OpenRequest): void;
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
  /** Draws a place into an element the shell keeps alive for the tab; the shell never redraws it. */
  draw(place: string, into: HTMLElement, host: TabHost): void;
}
