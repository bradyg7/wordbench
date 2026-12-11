import test from 'node:test';
import assert from 'node:assert/strict';
import { planTickProblems } from './plan-ticks.mjs';

const sha = 'reviewed: 0a9d4bb';

test('a ticked line without reviewed: and not in the starting list is refused', () => {
  const problems = planTickProblems('- [x] Build the thing\n', []);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /Build the thing/);
});

test('reviewed: with a sha or a URL on the first line or the continuation passes', () => {
  const text = [
    `- [x] First ${sha}`,
    '- [x] Second',
    '      carried on, reviewed: https://github.com/bradyg7/wordbench/pull/9',
    '',
    '- [ ] Open item',
  ].join('\n');
  assert.deepEqual(planTickProblems(text, []), []);
});

test('reviewed: with nothing after it, or on a later item, does not count', () => {
  assert.equal(planTickProblems('- [x] Empty reviewed:\n', []).length, 1);
  assert.equal(planTickProblems(`- [x] One\n- [x] Two ${sha}\n`, []).length, 1);
});

test('a listed ticked-without-review line passes', () => {
  assert.deepEqual(planTickProblems('- [x] Old item that was ticked\n', ['Old item']), []);
});

test('a listed line that is no longer ticked, or now reviewed, or gone, is a stale entry', () => {
  assert.equal(planTickProblems('- [ ] Old item\n', ['Old item']).length, 1);
  assert.equal(planTickProblems(`- [x] Old item ${sha}\n`, ['Old item']).length, 1);
  assert.equal(planTickProblems('nothing\n', ['Old item']).length, 1);
});

test('the real plan passes with the real starting list', async () => {
  const { readFileSync } = await import('node:fs');
  const { UNREVIEWED } = await import('./plan-ticks.mjs');
  const text = readFileSync(new URL('../../docs/rebuild-plan.md', import.meta.url), 'utf8');
  assert.deepEqual(planTickProblems(text, UNREVIEWED), []);
});
