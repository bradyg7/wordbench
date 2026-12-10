import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePlace, placeText } from '../src/apps/place.ts';

test('a place goes to text and back', () => {
  const place = { code: '2SA', chapter: 21, verse: 2 };
  assert.equal(placeText(place), '2SA.21.2');
  assert.deepEqual(parsePlace('2SA.21.2'), place);
  assert.deepEqual(parsePlace('PSA.119'), { code: 'PSA', chapter: 119, verse: 1 });
});

test('a text that is no place is refused', () => {
  for (const text of ['', 'one', 'NUM', 'NUM.0', 'NUM.25.0', 'num.25', 'NUM.25.11.3', 'NUM 25']) assert.equal(parsePlace(text), null, text);
});
