// Which chapters the reader's column holds around the place (reader items 3 and 4): chapters are added before they are
// needed, above and below, and dropped once far away, so scrolling runs through the whole Bible without growing for ever.
// Only the sizes come from the screen; nothing here touches the page.

export interface ColumnBook { code: string; chapters: number }
export interface Chap { code: string; chapter: number }

/** The chapter after this one, into the next book; null after the last chapter of the last book. */
export function nextChapter(books: ColumnBook[], c: Chap): Chap | null {
  const at = books.findIndex((b) => b.code === c.code);
  if (at < 0) return null;
  if (c.chapter < books[at].chapters) return { code: c.code, chapter: c.chapter + 1 };
  const next = books[at + 1];
  return next ? { code: next.code, chapter: 1 } : null;
}

/** The chapter before this one, into the book before; null before the first chapter of the first book. */
export function previousChapter(books: ColumnBook[], c: Chap): Chap | null {
  const at = books.findIndex((b) => b.code === c.code);
  if (at < 0) return null;
  if (c.chapter > 1) return { code: c.code, chapter: c.chapter - 1 };
  const previous = books[at - 1];
  return previous ? { code: previous.code, chapter: previous.chapters } : null;
}

/** In pixels: the text drawn above and below what is on screen, the first and last chapter's heights, the screen's. */
export interface Room { above: number; below: number; first: number; last: number; screen: number }

export type Change = { add: 'before' | 'after'; chapter: Chap } | { drop: 'first' | 'last' };

// in screens: how much is kept ready below and above, and how far away a chapter must be before it is dropped
const BELOW = 2;
const ABOVE = 1;
const FAR = 4;

/** The one change the column needs next, or null when it is right. `missing` names chapters that could not be read. */
export function columnChange(books: ColumnBook[], drawn: Chap[], room: Room, missing: (c: Chap) => boolean = () => false): Change | null {
  if (!drawn.length) return null;
  const after = nextChapter(books, drawn[drawn.length - 1]);
  if (after && !missing(after) && room.below < BELOW * room.screen) return { add: 'after', chapter: after };
  const before = previousChapter(books, drawn[0]);
  if (before && !missing(before) && room.above < ABOVE * room.screen) return { add: 'before', chapter: before };
  if (drawn.length > 1 && room.above - room.first > FAR * room.screen) return { drop: 'first' };
  if (drawn.length > 1 && room.below - room.last > FAR * room.screen) return { drop: 'last' };
  return null;
}
