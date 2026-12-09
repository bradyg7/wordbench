// The shell's test app: made-up words and places, no scripture at all. It stands in for every app until each one moves in.
import type { App, Openable, TabHost } from './content';
import { make } from './dom';
import { APP_IDS } from './workspace';
import type { AppId } from './workspace';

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

/** The three kinds of link an entry and a page hold: a place in a reader, a page, a word. */
function links(seed: string, into: HTMLElement): void {
  const next = sequence(hash(seed));
  const list = make('ul', 'links');
  const add = (kind: string, app: AppId, place: string) => {
    const li = make('li');
    li.append(make('span', 'kind', {}, `${kind} `));
    const a = make('a', '', { href: '#', 'data-app': app, 'data-place': place }, place);
    li.append(a);
    list.append(li);
  };
  add('In a reader:', 'reader', madeUpPlace(next));
  add('A page:', 'notes', PAGE_NAMES[Math.floor(next() * PAGE_NAMES.length)]);
  add('A word:', 'entry', madeUpWord(next));
  into.append(list);
}

/** The "Go to" list: three places of the app's own, which go in place (F4), standing in for a chapter list or an A-Z. */
function goTo(app: AppId, places: string[], into: HTMLElement, host: TabHost): void {
  const nav = make('nav', 'goto', { 'aria-label': 'Go to' });
  nav.append(make('span', 'kind', {}, 'Go to'));
  for (const place of places) {
    const link = make('a', '', { href: '#', 'data-go': place }, place);
    host.draggable(link, { app, place });
    nav.append(link);
  }
  nav.addEventListener('click', (e) => {
    const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[data-go]') : null;
    if (!a) return;
    e.preventDefault();
    host.open({ where: 'here', app, place: a.dataset.go ?? '' });
  });
  into.append(nav);
}

/** What a right-click opens: a reader's word (as an entry), a link, or one of the "Go to" places (as the app's own). */
function openable(app: AppId, target: Element): Openable | null {
  const word = target.closest<HTMLElement>('.w');
  if (word) return { app: 'entry', place: word.textContent ?? '' };
  const go = target.closest<HTMLElement>('a[data-go]');
  if (go) return { app, place: go.dataset.go ?? '' };
  const link = target.closest<HTMLElement>('a[data-app]');
  const linked = APP_IDS.find((id) => id === link?.dataset.app);
  return link && linked ? { app: linked, place: link.dataset.place ?? '' } : null;
}

function followLinks(into: HTMLElement, host: TabHost): void {
  into.addEventListener('click', (e) => {
    const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[data-app]') : null;
    if (!a) return;
    e.preventDefault();
    const app = APP_IDS.find((id) => id === a.dataset.app);
    if (app) host.open({ where: 'tab', app, place: a.dataset.place ?? '' });
  });
}

function sentences(seed: string, count: number): HTMLElement {
  const next = sequence(hash(seed) + 1);
  const p = make('p');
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
  openableAt: (target) => openable('reader', target),
  draw(place, into, host) {
    into.classList.add('reading');
    goTo('reader', ['Tavish 2:1', 'Elmar 3:4', 'Quill 5:6'], into, host);
    into.append(make('h2', '', {}, place));
    const next = sequence(hash(place));
    for (let p = 0; p < 14; p++) {
      const para = make('p');
      for (let i = 0; i < 40; i++) {
        const w = make('span', 'w', {}, madeUpWord(next));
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

/** An entry and a Notes page are the same kind of thing: a heading, the three kinds of link, then made-up text. */
function drawPage(kind: string, app: AppId, goPlaces: string[], place: string, into: HTMLElement, host: TabHost): void {
  into.classList.add('page');
  goTo(app, goPlaces, into, host);
  into.append(make('h2', '', {}, place), make('p', 'meta', {}, `${kind} in the test app`));
  links(`${kind} ${place}`, into);
  into.append(sentences(`${kind} ${place}`, 260));
  followLinks(into, host);
}

const entry: App = {
  id: 'entry',
  name: 'Entry',
  icon: '',
  inStrip: false,
  home: '',
  label: (place) => place,
  openableAt: (target) => openable('entry', target),
  draw: (place, into, host) => drawPage('entry', 'entry', ['bamiro', 'dorlu', 'kiphonel'], place, into, host),
};

const notes: App = {
  id: 'notes',
  name: 'Notes',
  icon: '<path d="M6 3.5H15L19 7.5V20.5H6Z"/><path d="M9 11.5H16M9 15H16"/>',
  inStrip: true,
  home: 'Index',
  label: (place) => place,
  openableAt: (target) => openable('notes', target),
  draw: (place, into, host) => drawPage('page', 'notes', ['Lanterns', 'Harbor', 'Moss'], place, into, host),
};

export const testApps: App[] = [reader, notes, entry];
