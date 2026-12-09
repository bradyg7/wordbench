// The frame's keys (design/features/frame, F25; S9 build calls): each one is a command line, so a key and `wb do` run the
// same code. No page: plain TypeScript with erasable syntax, so the unit tests run it with `node --experimental-strip-types`.

/** What of a key press says which key it is. */
export interface Press { key: string; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean }

/** Ctrl+Shift+T (⌘ too), the key for the tab closed last (F16): the window acts on it itself, so it has no line here. */
export const isReopenKey = ({ key, ctrlKey, metaKey, shiftKey }: Press): boolean => (ctrlKey || metaKey) && shiftKey && key.toLowerCase() === 't';

/** The command line a press means, or null when it is not one of the frame's keys. ⌘ stands for Ctrl, except for Ctrl+Tab. */
export function keyLine({ key, ctrlKey, metaKey, shiftKey, altKey }: Press): string | null {
  const command = ctrlKey || metaKey;
  if (key === 'Tab') return ctrlKey && !altKey ? (shiftKey ? 'tab prev' : 'tab next') : null;
  if (key === 'PageDown' || key === 'PageUp') return command && shiftKey && !altKey ? (key === 'PageDown' ? 'tab right' : 'tab left') : null;
  if (key.toLowerCase() === 'w') return command && !shiftKey && !altKey ? 'tab close' : null;
  if (key === 'F6') return !command && !altKey ? (shiftKey ? 'pane prev' : 'pane next') : null;
  if (key === 'ArrowLeft' || key === 'ArrowRight') return altKey && !command && !shiftKey ? (key === 'ArrowLeft' ? 'tab back' : 'tab forward') : null;
  return null;
}
