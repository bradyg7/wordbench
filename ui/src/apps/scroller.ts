// The column on the page (reader items 3 and 4): the chapters column.ts asks for, held so that adding or dropping one
// never moves what is on screen, and the verse at the top followed as the person scrolls and as the pane changes size.
import { api } from '../api';
import type { Book } from '../api';
import { columnChange } from './column';
import type { Chap } from './column';
import type { Place } from './place';
import { chapterHtml } from './verses';

/** How long after a scroll the place is told. */
const TELL_MS = 150;

interface Section { chap: Chap; el: HTMLElement }
/** The verse held at the top of the view, and how far the view is scrolled past its start. */
interface Anchor { chap: Chap; verse: number; offset: number }

const same = (a: Chap, b: Chap) => a.code === b.code && a.chapter === b.chapter;
const key = (c: Chap) => `${c.code}.${c.chapter}`;

async function load(chap: Chap): Promise<Section> {
  const view = (await api.reader(chap.code, chap.chapter)).data;
  const el = document.createElement('section');
  el.className = 'bible-chapter';
  el.dataset.code = chap.code;
  el.dataset.chapter = String(chap.chapter);
  el.innerHTML = chapterHtml(view.chapter);
  return { chap, el };
}

export async function mountColumn(books: Book[], place: Place, into: HTMLElement, tell: (place: Place) => void): Promise<void> {
  into.classList.add('bible');
  const column = document.createElement('div');
  column.className = 'bible-column';
  into.append(column);

  const sections: Section[] = [];
  const missing = new Set<string>();
  let anchor: Anchor = { chap: { code: place.code, chapter: place.chapter }, verse: place.verse, offset: 0 };
  // the size the anchor was read at: a scroll that comes with another size is the resize, not the person
  let width = 0;
  let height = 0;
  let filling = false;
  // the scroll position the anchor is known for: any other one is the person's own scrolling, not read yet
  let known = -1;
  const scrolled = () => Math.abs(into.scrollTop - known) >= 1;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const top = (el: Element) => el.getBoundingClientRect().top - into.getBoundingClientRect().top + into.scrollTop;
  /** A first verse is held by its chapter's start, so the heading stays above it. */
  const elementOf = (section: Section, verse: number) =>
    verse <= 1 ? section.el : section.el.querySelector<HTMLElement>(`[data-v="${verse}"]`) ?? section.el;

  const settle = () => {
    const section = sections.find((s) => same(s.chap, anchor.chap));
    if (!section || !into.clientHeight) return;
    into.scrollTop = top(elementOf(section, anchor.verse)) + anchor.offset;
    known = into.scrollTop;
  };

  const read = (): Anchor | null => {
    const line = into.getBoundingClientRect().top + 4;
    for (const section of sections) {
      if (section.el.getBoundingClientRect().bottom <= line) continue;
      for (const verse of section.el.querySelectorAll<HTMLElement>('[data-v]')) {
        if (verse.getBoundingClientRect().bottom <= line) continue;
        const number = Number(verse.dataset.v);
        return { chap: section.chap, verse: number, offset: into.scrollTop - top(elementOf(section, number)) };
      }
    }
    return null;
  };

  const keep = (read: Anchor) => {
    anchor = read;
    known = into.scrollTop;
    clearTimeout(timer);
    timer = setTimeout(() => tell({ code: anchor.chap.code, chapter: anchor.chap.chapter, verse: anchor.verse }), TELL_MS);
  };

  /** Changes the column above the view without moving what is on screen. */
  const holding = (change: () => void) => {
    const held = read();
    const section = held && sections.find((s) => same(s.chap, held.chap));
    const el = section && held ? elementOf(section, held.verse) : null;
    const was = el?.getBoundingClientRect().top ?? 0;
    change();
    if (el) into.scrollTop += el.getBoundingClientRect().top - was;
    if (held) keep(held);
  };

  const room = () => {
    const view = into.getBoundingClientRect();
    const first = sections[0].el.getBoundingClientRect();
    const last = sections[sections.length - 1].el.getBoundingClientRect();
    return { above: view.top - first.top, below: last.bottom - view.bottom, first: first.height, last: last.height, screen: into.clientHeight };
  };

  const fill = async () => {
    if (filling) return;
    filling = true;
    try {
      while (into.isConnected && into.clientHeight && sections.length) {
        const change = columnChange(books, sections.map((s) => s.chap), room(), (c) => missing.has(key(c)));
        if (!change) break;
        if ('drop' in change) {
          const gone = change.drop === 'first' ? sections.shift()! : sections.pop()!;
          if (change.drop === 'first') holding(() => gone.el.remove());
          else gone.el.remove();
          continue;
        }
        // a chapter that cannot be read ends the column there, and is not asked for again while this tab lives
        const section = await load(change.chapter).catch(() => null);
        if (!section) { missing.add(key(change.chapter)); continue; }
        if (change.add === 'after') { column.append(section.el); sections.push(section); }
        else { holding(() => column.prepend(section.el)); sections.unshift(section); }
      }
    } finally {
      filling = false;
    }
  };

  const sized = () => into.clientWidth === width && into.clientHeight === height;
  const resized = () => {
    width = into.clientWidth;
    height = into.clientHeight;
    settle();
    void fill();
  };

  // the chapter asked for is drawn whole and shown before any neighbour is read
  const start = await load(anchor.chap).catch(() => null);
  if (!start) {
    column.textContent = 'This chapter could not be read.';
    return;
  }
  column.append(start.el);
  sections.push(start);

  // The pane changing size, and the text changing height (the type arriving), both put the held verse back. A scroll of
  // the person's that has not been read yet is left to the scroll event, so it is never undone.
  const observer = new ResizeObserver(() => { if (!sized()) resized(); else if (!scrolled()) settle(); });
  observer.observe(into);
  observer.observe(column);
  into.addEventListener('scroll', () => {
    if (!sized()) return;
    if (scrolled()) keep(read() ?? anchor);
    void fill();
  }, { passive: true });
  resized();
}
