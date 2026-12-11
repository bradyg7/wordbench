// How one word of the text is written into the markup: shared by the reader (reader.ts) and the new window's column
// (apps/verses.ts), so italics, the divine name and the words of Jesus are marked the same way in both.
import type { Word } from './api';

export const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** The classes of a word's span: italics (supplied words), small capitals (the divine name), words of Jesus. */
export const wordClass = (w: Word) => 'w' + (w.italic ? ' it' : '') + (w.nd ? ' nd' : '') + (w.wj ? ' wj' : '');

/** A word as drawn: its text with the punctuation around it, and the space after it. */
export function wordParts(w: Word): { text: string; gap: string } {
  const m = /^(\S*)(\s*)$/.exec(w.trail || '') || ['', w.trail || '', ''];
  return { text: (w.lead || '') + w.text + m[1], gap: m[2] || ' ' };
}
