import { test } from 'node:test';
import assert from 'node:assert/strict';
import { columnChange, nextChapter, previousChapter } from '../src/apps/column.ts';

const books = [{ code: 'GEN', chapters: 50 }, { code: 'EXO', chapters: 40 }, { code: 'REV', chapters: 22 }];
const c = (code: string, chapter: number) => ({ code, chapter });
// a screen of 800, with plenty drawn both ways: nothing to do
const full = { above: 1000, below: 2000, first: 900, last: 900, screen: 800 };

test('the next and previous chapter cross into the next and previous book, and stop at the ends of the Bible', () => {
  assert.deepEqual(nextChapter(books, c('GEN', 1)), c('GEN', 2));
  assert.deepEqual(nextChapter(books, c('GEN', 50)), c('EXO', 1));
  assert.equal(nextChapter(books, c('REV', 22)), null);
  assert.deepEqual(previousChapter(books, c('EXO', 1)), c('GEN', 50));
  assert.equal(previousChapter(books, c('GEN', 1)), null);
});

test('a chapter is added where less than the room kept ready is left', () => {
  const drawn = [c('GEN', 50)];
  assert.equal(columnChange(books, drawn, full), null);
  assert.deepEqual(columnChange(books, drawn, { ...full, below: 1599 }), { add: 'after', chapter: c('EXO', 1) });
  assert.deepEqual(columnChange(books, drawn, { ...full, above: 799 }), { add: 'before', chapter: c('GEN', 49) });
});

test('nothing is added past either end of the Bible, or where a chapter could not be read', () => {
  assert.equal(columnChange(books, [c('GEN', 1)], { ...full, above: 0 }), null);
  assert.equal(columnChange(books, [c('REV', 22)], { ...full, below: 0 }), null);
  assert.equal(columnChange(books, [c('GEN', 2)], { ...full, below: 0 }, (x) => x.chapter === 3), null);
});

test('a chapter more than four screens away is dropped, and dropping it does not call for it again', () => {
  const drawn = [c('GEN', 1), c('GEN', 2)];
  const far = { ...full, above: 3201 + 900 };
  assert.equal(columnChange(books, drawn, { ...full, above: 3200 + 900 }), null, 'four screens away still stays');
  assert.deepEqual(columnChange(books, drawn, far), { drop: 'first' });
  assert.equal(columnChange(books, [drawn[1]], { ...far, above: far.above - far.first }), null);
  assert.deepEqual(columnChange(books, drawn, { ...full, below: 3201 + 900 }), { drop: 'last' });
  assert.equal(columnChange(books, [drawn[0]], { ...full, above: 9000 }), null, 'the only chapter stays');
});
