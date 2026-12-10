// The drawing of a chapter, on synthetic words: no scripture is typed here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chapterHtml } from '../src/apps/verses.ts';

const chapter = {
  code: 'PSA', name: 'Psalms', chapter: 3, chapters: 150, title: 'A made-up title',
  verses: [
    { v: 1, words: [{ i: 1, text: 'one', trail: ', ', para: 'q1' }, { i: 2, text: 'two', italic: true, para: 'q2' }, { i: 3, lead: '(', text: 'Three', nd: true, trail: ')', para: 'p' }] },
    { v: 2, words: [{ i: 1, text: '<four>', wj: true, trail: '.' }] },
  ],
};

test('a chapter is its heading, its title and one line to a verse, with no breaks for paragraphs or poetry', () => {
  assert.equal(chapterHtml(chapter),
    '<h2 class="bible-title">Psalms 3</h2><p class="bible-sub">A made-up title</p>'
    + '<p class="bible-verse" data-v="1"><span class="bible-num">1</span> <span class="w" data-i="1">one,</span> <span class="w it" data-i="2">two</span> <span class="w nd" data-i="3">(Three)</span></p>'
    + '<p class="bible-verse" data-v="2"><span class="bible-num">2</span> <span class="w wj" data-i="1">&lt;four&gt;.</span></p>');
});

test('a chapter with no title has none', () => {
  assert.ok(!chapterHtml({ ...chapter, title: undefined }).includes('bible-sub'));
});

test('a paragraph sign before a word is not drawn, and the rest of what leads the word is', () => {
  const html = chapterHtml({ ...chapter, verses: [{ v: 1, words: [{ i: 1, lead: '\u00b6 ', text: 'one' }, { i: 2, lead: '\u00b6 (', text: 'two', trail: ')' }] }] });
  assert.ok(!html.includes('\u00b6'));
  assert.ok(html.includes('<span class="w" data-i="1">one</span> <span class="w" data-i="2">(two)</span></p>'));
});
