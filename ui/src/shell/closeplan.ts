// When a pane's ✕ asks "Close all?" and what the answer does to asking (design/features/frame, F17; S6 build calls). No page:
// plain TypeScript with erasable syntax, so the unit tests run it with `node --experimental-strip-types`.

export const THEMES = ['system', 'light', 'dark', 'e-ink'] as const;
export type Theme = (typeof THEMES)[number];

/** What the page's `data-theme` is for a theme, as the tokens name it (e-ink is "eink" there); null follows the system. */
export const themeAttr = (theme: Theme): string | null => (theme === 'system' ? null : theme === 'e-ink' ? 'eink' : theme);

/** The shell's settings that live in memory: kept on disk with the arrangement in S8, back on in the Settings app once it moves in. */
export interface ShellSettings {
  /** Whether a pane of several tabs asks "Close all?" before it closes. */
  askBeforeClosingPane: boolean;
  /** The window's colours, chosen with `theme <name>` (F27). */
  theme: Theme;
}

export const defaultSettings = (): ShellSettings => ({ askBeforeClosingPane: true, theme: 'system' });

export const asksFirst = (tabs: number, asking: boolean): boolean => asking && tabs > 1;

export type Answer = 'close' | 'cancel';

/** "Don't ask again" counts only when "Close all" was picked: ticked and Cancel changes nothing. */
export const askingAfter = (asking: boolean, dontAsk: boolean, answer: Answer): boolean =>
  answer === 'close' && dontAsk ? false : asking;
