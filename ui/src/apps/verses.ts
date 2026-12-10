// A chapter drawn for the new window's column (reader item 4): one verse to a line, with no paragraph or poetry breaks.
// A string of markup, so it is tested without a browser and appears in one go, however long the chapter is.
import type { Chapter } from '../api';
import { esc, wordClass, wordParts } from '../words.ts';

export function chapterHtml(chapter: Chapter): string {
  const verses = chapter.verses.map((verse) => {
    const words = verse.words.map((w, n) => {
      // the paragraph sign sits before a paragraph's first word, and a column of one verse to a line has no paragraphs
      const drawn = wordParts(w.lead ? { ...w, lead: w.lead.replace('\u00b6', '').trimStart() } : w);
      return `<span class="${wordClass(w)}" data-i="${w.i}">${esc(drawn.text)}</span>${n === verse.words.length - 1 ? '' : esc(drawn.gap)}`;
    });
    return `<p class="bible-verse" data-v="${verse.v}"><span class="bible-num">${verse.v}</span> ${words.join('')}</p>`;
  });
  const title = chapter.title ? `<p class="bible-sub">${esc(chapter.title)}</p>` : '';
  return `<h2 class="bible-title">${esc(chapter.name)} ${chapter.chapter}</h2>${title}${verses.join('')}`;
}
