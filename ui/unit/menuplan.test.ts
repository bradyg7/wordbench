// The right-click menu's rules (design/features/frame, item F5, Q40, Q41), tested with no window: which choices a target
// offers, whether the menu shows words or icons in a pane, and where it sits so it never leaves the pane.
import test from 'node:test';
import assert from 'node:assert/strict';
import { menuForm, menuItems, menuPlace } from '../src/shell/menuplan.ts';

const choices = (...args: Parameters<typeof menuItems>) => menuItems(...args).map((item) => item.choice);
const words = (...args: Parameters<typeof menuItems>) => menuItems(...args).map((item) => item.words);

test('something of the tab\'s own app offers New tab, Here, Beside and New pane, in that order', () => {
  const given = { sameApp: true, step: false, reader: false };
  assert.deepEqual(choices(given), ['tab', 'here', 'beside', 'pane']);
  assert.deepEqual(words(given), ['New tab', 'Here', 'Beside', 'New pane']);
});

test('something of another app has no Here, since a tab never changes its app', () => {
  assert.deepEqual(choices({ sameApp: false, step: false, reader: false }), ['tab', 'beside', 'pane']);
});

test('a place in a reader says New reader instead of New pane', () => {
  assert.deepEqual(words({ sameApp: false, step: false, reader: true }), ['New tab', 'Beside', 'New reader']);
  assert.deepEqual(words({ sameApp: true, step: false, reader: true }), ['New tab', 'Here', 'Beside', 'New reader']);
});

test('← and → have no Here, since a click on them already goes there', () => {
  assert.deepEqual(choices({ sameApp: true, step: true, reader: false }), ['tab', 'beside', 'pane']);
  assert.deepEqual(words({ sameApp: true, step: true, reader: true }), ['New tab', 'Beside', 'New reader']);
});

test('every choice is one to three words', () => {
  for (const sameApp of [true, false]) for (const step of [true, false]) for (const reader of [true, false]) {
    for (const item of menuItems({ sameApp, step, reader })) {
      const count = item.words.split(' ').length;
      assert.ok(count >= 1 && count <= 3, item.words);
    }
  }
});

test('words show while the menu\'s words fit inside the pane, icons when they do not (Q41)', () => {
  assert.equal(menuForm({ width: 400, height: 300 }, { width: 140, height: 130 }), 'words');
  assert.equal(menuForm({ width: 140, height: 130 }, { width: 140, height: 130 }), 'words', 'exactly fitting still fits');
  assert.equal(menuForm({ width: 400, height: 120 }, { width: 140, height: 130 }), 'icons', 'too short');
  assert.equal(menuForm({ width: 130, height: 300 }, { width: 140, height: 130 }), 'icons', 'too narrow');
  assert.equal(menuForm({ width: 170, height: 120 }, { width: 140, height: 130 }), 'icons', 'the smallest pane, about 170 by 120');
});

test('in the smallest pane, 170 by 120, words that are wider or taller than it give icons, and words that fit stay words', () => {
  assert.equal(menuForm({ width: 170, height: 120 }, { width: 176, height: 100 }), 'icons', 'a word too wide, say New reader');
  assert.equal(menuForm({ width: 170, height: 120 }, { width: 120, height: 148 }), 'icons', 'four rows too tall');
  assert.equal(menuForm({ width: 170, height: 120 }, { width: 120, height: 100 }), 'words');
});

test('the menu sits at the pointer when it fits there', () => {
  assert.deepEqual(menuPlace({ width: 400, height: 300 }, { width: 140, height: 100 }, { x: 50, y: 60 }), { x: 50, y: 60 });
});

test('near the right or bottom edge the menu moves back so it stays wholly inside the pane', () => {
  const pane = { width: 400, height: 300 };
  const menu = { width: 140, height: 100 };
  assert.deepEqual(menuPlace(pane, menu, { x: 390, y: 60 }), { x: 260, y: 60 });
  assert.deepEqual(menuPlace(pane, menu, { x: 50, y: 295 }), { x: 50, y: 200 });
  assert.deepEqual(menuPlace(pane, menu, { x: 400, y: 300 }), { x: 260, y: 200 });
});

test('a pointer outside the pane (a keyboard menu key, say) still gives a place inside it', () => {
  assert.deepEqual(menuPlace({ width: 400, height: 300 }, { width: 140, height: 100 }, { x: -20, y: -5 }), { x: 0, y: 0 });
});

test('a menu bigger than the pane starts at the pane\'s own corner rather than before it', () => {
  assert.deepEqual(menuPlace({ width: 100, height: 40 }, { width: 140, height: 100 }, { x: 60, y: 30 }), { x: 0, y: 0 });
});
