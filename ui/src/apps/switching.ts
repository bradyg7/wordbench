// Going from one window to the other (reader item 1): the choice is kept by the core (`wb settings window`), which the app
// reads when it starts, and the place the person is at is handed over under the old window's own key.
import { wb } from '../api';
import { parsePlace, placeText } from './place';
import type { Place } from './place';

/** Where the old window keeps the place it opens at. */
const OLD_PLACE = 'wb.place.v1';
/** Left for the new window to find: it was just chosen, so its reader goes to the old window's place. */
const SWITCHED = 'wb.switch';

/** The old window's kept place; null when there is none, or it cannot be read. */
export function oldPlace(): Place | null {
  try {
    const kept = JSON.parse(localStorage.getItem(OLD_PLACE) ?? 'null') as Partial<Place> | null;
    return kept ? parsePlace(placeText(kept as Place)) : null;
  } catch {
    return null;
  }
}

export async function toNewWindow(): Promise<void> {
  await wb(['settings', 'window', 'new']);
  localStorage.setItem(SWITCHED, '1');
  location.assign('shell.html');
}

export async function toOldWindow(place: Place | null): Promise<void> {
  await wb(['settings', 'window', 'old']);
  if (place) localStorage.setItem(OLD_PLACE, JSON.stringify({ ...place, offset: 0 }));
  location.assign('index.html');
}

/** True once after the new window was chosen. */
export function takeSwitch(): boolean {
  const switched = localStorage.getItem(SWITCHED) !== null;
  localStorage.removeItem(SWITCHED);
  return switched;
}
