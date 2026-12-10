// The Bible app for the new window: what the shell's tab-content seam asks of an app, with the column inside it.
import type { Book } from '../api';
import type { App } from '../shell/content';
import { READER } from '../shell/workspace';
import { parsePlace, placeText } from './place';
import type { Place } from './place';
import { mountColumn } from './scroller';

const ICON = '<path d="M12 6c-1.8-1.3-4.2-2-8-2v14c3.8 0 6.2.7 8 2 1.8-1.3 4.2-2 8-2V4c-3.8 0-6.2.7-8 2zM12 6v14"/>';

export function readerApp(books: Book[], home: Place): App {
  const nameOf = (code: string) => books.find((b) => b.code === code)?.name ?? code;
  return {
    id: READER,
    name: 'Bible',
    icon: ICON,
    inStrip: true,
    home: placeText(home),
    label(place) {
      const at = parsePlace(place);
      return at ? `${nameOf(at.code)} ${at.chapter}` : place;
    },
    draw(place, into, host) {
      void mountColumn(books, parsePlace(place) ?? home, into, (at) => host.moved(placeText(at)));
    },
  };
}
