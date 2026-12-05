// The shell's test app: made-up words and places, no scripture at all. It stands in for every app until each one moves in.
import type { App, TabHost } from './content';

const SYLLABLES = ['ba', 'ro', 'mi', 'tal', 'ven', 'dor', 'lu', 'sen', 'ki', 'ar', 'pho', 'nel', 'ta', 'ur', 'esh', 'mon'];
const PLACE_NAMES = ['Orrin', 'Tavish', 'Elmar', 'Quill'];
const PAGE_NAMES = ['Index', 'Lanterns', 'Harbor', 'Moss', 'Kettle'];

/** A small deterministic generator, so the same place always holds the same words. */
function sequence(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 0x100000000; };
}
const hash = (text: string): number => { let h = 7; for (const ch of text) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0; return h; };

function madeUpWord(next: () => number): string {
  const n = 2 + Math.floor(next() * 2);
  let w = '';
  for (let i = 0; i < n; i++) w += SYLLABLES[Math.floor(next() * SYLLABLES.length)];
  return w;
}
const madeUpPlace = (next: () => number): string =>
  `${PLACE_NAMES[Math.floor(next() * PLACE_NAMES.length)]} ${1 + Math.floor(next() * 9)}:${1 + Math.floor(next() * 20)}`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text) e.textContent = text;
  return e;
}

/** The three kinds of link an entry and a page hold: a place in a reader, a page, a word. */
function links(seed: string, into: HTMLElement): void {
  const next = sequence(hash(seed));
  const list = el('ul', 'links');
  const add = (kind: string, app: string, place: string) => {
    const li = el('li');
    li.append(el('span', 'kind', `${kind} `));
    const a = el('a', '', place);
    a.href = '#';
    a.dataset.app = app;
    a.dataset.place = place;
    li.append(a);
    list.append(li);
  };
  add('In a reader:', 'reader', madeUpPlace(next));
  add('A page:', 'notes', PAGE_NAMES[Math.floor(next() * PAGE_NAMES.length)]);
  add('A word:', 'entry', madeUpWord(next));
  into.append(list);
}

function followLinks(into: HTMLElement, host: TabHost): void {
  into.addEventListener('click', (e) => {
    const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[data-app]') : null;
    if (!a) return;
    e.preventDefault();
    host.open({ where: 'tab', app: a.dataset.app ?? '', place: a.dataset.place ?? '' });
  });
}

function sentences(seed: string, count: number): HTMLElement {
  const next = sequence(hash(seed) + 1);
  const p = el('p');
  const words: string[] = [];
  for (let i = 0; i < count; i++) words.push(madeUpWord(next));
  p.textContent = words.join(' ') + '.';
  return p;
}

const reader: App = {
  id: 'reader',
  name: 'Reader',
  icon: '<path d="M4 5.5C4 5 4.5 4.5 5 4.5H11V19H5.5C4.7 19 4 18.5 4 18V5.5Z"/><path d="M20 5.5C20 5 19.5 4.5 19 4.5H13V19H18.5C19.3 19 20 18.5 20 18V5.5Z"/>',
  inStrip: true,
  home: 'Orrin 1:1',
  label: (place) => place,
  draw(place, into, host) {
    into.classList.add('reading');
    into.append(el('h2', '', place));
    const next = sequence(hash(place));
    for (let p = 0; p < 8; p++) {
      const para = el('p');
      for (let i = 0; i < 30; i++) {
        const w = el('span', 'w', madeUpWord(next));
        para.append(w, ' ');
      }
      into.append(para);
    }
    into.addEventListener('click', (e) => {
      const w = e.target instanceof Element ? e.target.closest<HTMLElement>('.w') : null;
      if (w) host.open({ where: 'beside', app: 'entry', place: w.textContent ?? '' });
    });
  },
};

const entry: App = {
  id: 'entry',
  name: 'Entry',
  icon: '',
  inStrip: false,
  home: '',
  label: (place) => place,
  draw(place, into, host) {
    into.classList.add('page');
    into.append(el('h2', '', place), el('p', 'meta', 'An entry in the test app'));
    links(`entry ${place}`, into);
    into.append(sentences(`entry ${place}`, 260));
    followLinks(into, host);
  },
};

const notes: App = {
  id: 'notes',
  name: 'Notes',
  icon: '<path d="M6 3.5H15L19 7.5V20.5H6Z"/><path d="M9 11.5H16M9 15H16"/>',
  inStrip: true,
  home: 'Index',
  label: (place) => place,
  draw(place, into, host) {
    into.classList.add('page');
    into.append(el('h2', '', place), el('p', 'meta', 'A page in the test app'));
    links(`page ${place}`, into);
    into.append(sentences(`page ${place}`, 260));
    followLinks(into, host);
  },
};

export const testApps: App[] = [reader, notes, entry];
