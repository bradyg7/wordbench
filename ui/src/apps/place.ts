// A reader's place as text ("NUM.25.11"): what the shell keeps for a tab, and what the two windows hand each other.

export interface Place { code: string; chapter: number; verse: number }

export const placeText = (p: Place) => `${p.code}.${p.chapter}.${p.verse}`;

/** The place a text names, a missing verse being the first; null for anything else (a kept file can hold anything). */
export function parsePlace(text: string): Place | null {
  const m = /^([0-9A-Z]{3})\.([1-9]\d*)(?:\.([1-9]\d*))?$/.exec(text);
  return m ? { code: m[1], chapter: Number(m[2]), verse: Number(m[3] ?? 1) } : null;
}

/** Where the old window keeps the place it opens at, and the new one reads and leaves it when the windows change. */
export const PLACE_STORE = 'wb.place.v1';
/** What is kept there: the place, and how far past its verse the view was scrolled. */
export type KeptPlace = Place & { offset: number };
