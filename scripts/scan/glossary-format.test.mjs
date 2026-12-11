import assert from 'node:assert/strict';
import { test } from 'node:test';
import { glossaryProblems } from './glossary-format.mjs';

const glossary = (entries) => `# Glossary\n\n## A\n\n${entries}\n## Named states\n\n### Anything\nfree text`;

test('a well-formed entry passes', () => {
  const text = glossary('### Apple\nA fruit. *Avoid:* pome. *See:* [Pictures](https://example.com). *Decided:* the person, 2026-12-10.\n');
  assert.deepEqual(glossaryProblems(text), []);
});

test('fields out of order and a missing Decided are named', () => {
  const text = glossary(
    '### Apple\nA fruit. *Decided:* the person. *Avoid:* pome.\n\n### Apricot\nA fruit.\n',
  );
  assert.deepEqual(glossaryProblems(text), [
    'Apple: *Avoid:* comes after *Decided:*; the order is Avoid, In code, From, See, Decided',
    'Apricot: has no *Decided:*',
  ]);
});

test('A to Z order and the right letter are checked, ignoring backticks', () => {
  const text = glossary('### `axe`\nx *Decided:* d.\n\n### Apple\nx *Decided:* d.\n\n### Banana\nx *Decided:* d.\n');
  assert.deepEqual(glossaryProblems(text), ['Apple: comes after "`axe`" (A to Z)', 'Banana: sits under "A"']);
});

test('a bare address, or a link to another site outside From or See, is named; project issues may go anywhere', () => {
  const text = glossary(
    '### Apple\nSee https://example.com. *Decided:* d.\n\n### Apricot\nA [fruit](https://example.com). *Decided:* d.\n\n' +
      '### Avocado\nSee [#71](https://github.com/bradyg7/wordbench/issues/71). *Decided:* d.\n',
  );
  assert.deepEqual(glossaryProblems(text), [
    'Apple: has a web address not written as [name](address)',
    'Apricot: links another site in its meaning; put it in *From:* or *See:*',
  ]);
});

test('the Named states section is left alone', () => {
  assert.deepEqual(glossaryProblems(glossary('### Apple\nx *Decided:* d.\n')), []);
});
