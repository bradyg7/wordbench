// What the window's themes are called on the page (design/features/frame, F27).
import test from 'node:test';
import assert from 'node:assert/strict';
import { themeAttr } from '../src/shell/theme.ts';

test('each theme names itself as the colour tokens do; system names none (F27)', () => {
  assert.equal(themeAttr('system'), null);
  assert.equal(themeAttr('light'), 'light');
  assert.equal(themeAttr('dark'), 'dark');
  assert.equal(themeAttr('e-ink'), 'eink');
});
