// The window's themes (design/features/frame, F27): the names `theme <name>` takes, and what each is called on the page.
// No page: plain TypeScript with erasable syntax, so the unit tests run it with `node --experimental-strip-types`.

export const THEMES = ['system', 'light', 'dark', 'e-ink'] as const;
export type Theme = (typeof THEMES)[number];

/** What the page's `data-theme` is for a theme, as the tokens name it (e-ink is "eink" there); null follows the system. */
export const themeAttr = (theme: Theme): string | null => (theme === 'system' ? null : theme === 'e-ink' ? 'eink' : theme);
