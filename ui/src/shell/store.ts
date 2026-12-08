// The two adapters of the keeping seam (design/features/frame, "Keeping the arrangement"): the window's own storage, and
// memory for the unit tests. Erasable syntax only, so the unit tests can import this file.
import { KEPT_KEY } from './keep.ts';
import type { Store } from './keep.ts';

/** The real store: the window's `localStorage`, one key (Q47). A storage that is switched off reads as nothing kept. */
export const localStore = (): Store => ({
  load() {
    try {
      return localStorage.getItem(KEPT_KEY);
    } catch {
      return null;
    }
  },
  save(text) {
    localStorage.setItem(KEPT_KEY, text);
  },
});

/** An in-memory store, holding the last text saved; `refusing` makes every save throw, as a full or switched-off storage does. */
export function memoryStore(text: string | null = null): Store & { text: string | null; refusing: boolean; saves: number } {
  const store = {
    text,
    refusing: false,
    saves: 0,
    load: (): string | null => store.text,
    save(next: string): void {
      if (store.refusing) throw new Error('the storage refuses');
      store.text = next;
      store.saves++;
    },
  };
  return store;
}
