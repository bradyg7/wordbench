// When a pane's ✕ asks "Close all?" and what the answer does to asking (design/features/frame, F17; S6 build calls). No page:
// plain TypeScript with erasable syntax, so the unit tests run it with `node --experimental-strip-types`.

/** The shell's settings that live in memory: kept on disk with the arrangement in S8, back on in the Settings app once it moves in. */
export interface ShellSettings {
  /** Whether a pane of several tabs asks "Close all?" before it closes. */
  askBeforeClosingPane: boolean;
}

export const defaultSettings = (): ShellSettings => ({ askBeforeClosingPane: true });

/** A pane of one tab closes at once; a pane of several asks, until the person turned asking off. */
export const asksFirst = (tabs: number, asking: boolean): boolean => asking && tabs > 1;

export type Answer = 'close' | 'cancel';

/** "Don't ask again" counts only when "Close all" was picked: ticked and Cancel changes nothing. */
export const askingAfter = (asking: boolean, dontAsk: boolean, answer: Answer): boolean =>
  answer === 'close' && dontAsk ? false : asking;
