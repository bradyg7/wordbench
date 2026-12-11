import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compare, report, medianRuns, mergeRecord } from './memory-compare.mjs';

const record = { opened: { app_private_mb: 100, app_ws_mb: 80, window_private_mb: 300, window_ws_mb: 250, ms: 1000 } };
const run = (change) => ({ opened: { ...record.opened, ...change } });

test('a run equal to the record passes', () => {
  const r = compare(record, run({}));
  assert.equal(r.ok, true);
  assert.deepEqual([r.over, r.under, r.unrecorded], [[], [], []]);
});

test('a run within 10% either way passes and asks for nothing', () => {
  const r = compare(record, run({ app_private_mb: 110, window_private_mb: 270 }));
  assert.equal(r.ok, true);
  assert.deepEqual([r.over, r.under], [[], []]);
});

test('a number more than 10% over its record fails, naming the step and the number', () => {
  const r = compare(record, run({ window_private_mb: 334 }));
  assert.equal(r.ok, false);
  assert.deepEqual(r.over, [{ step: 'opened', key: 'window_private_mb', record: 300, now: 334, percent: 11 }]);
  assert.match(report(r), /More than 10% over the record:\n {2}opened window_private_mb: 300 -> 334 \(\+11%\)/);
});

test('a number more than 10% under passes and says to lower the record', () => {
  const r = compare(record, run({ app_ws_mb: 50 }));
  assert.equal(r.ok, true);
  assert.equal(r.under.length, 1);
  assert.match(report(r), /lower the record/);
});

test('the app and the window are held apart: one over fails even when the other is far under', () => {
  const r = compare(record, run({ app_private_mb: 50, window_private_mb: 400 }));
  assert.equal(r.ok, false);
  assert.deepEqual(r.over.map((h) => h.key), ['window_private_mb']);
  assert.deepEqual(r.under.map((h) => h.key), ['app_private_mb']);
});

test('a time within 50 ms of its record never counts, even past 10%', () => {
  const small = { quick: { ms: 200 } };
  assert.equal(compare(small, { quick: { ms: 245 } }).ok, true);
  assert.equal(compare(small, { quick: { ms: 260 } }).ok, false);
});

test('a small process may move 3 MB, however many percent that is', () => {
  const small = { tiny: { app_private_mb: 20 } };
  assert.equal(compare(small, { tiny: { app_private_mb: 22.9 } }).ok, true);
  assert.equal(compare(small, { tiny: { app_private_mb: 23.5 } }).ok, false);
});

test('a step with no record fails until the record is written', () => {
  const r = compare(record, { ...run({}), strongs_1: { ms: 10 } });
  assert.equal(r.ok, false);
  assert.deepEqual(r.unrecorded, ['strongs_1']);
});

test('a recorded step the run skipped is not compared', () => {
  const r = compare(record, {});
  assert.equal(r.ok, true);
  assert.deepEqual([r.over, r.under, r.unrecorded], [[], [], []]);
});

test('three runs become the middle run of each number on its own, not the largest and not an average', () => {
  const pass = (app, window, ms) => ({ opened: { app_private_mb: app, app_ws_mb: 1, window_private_mb: window, window_ws_mb: 1, ms } });
  const median = medianRuns([pass(30, 400, 900), pass(20, 900, 1000), pass(25, 410, 100)]);
  assert.deepEqual(median.opened, { app_private_mb: 25, app_ws_mb: 1, window_private_mb: 410, window_ws_mb: 1, ms: 900 });
});

test('a step one run skipped is the middle of the runs that have it', () => {
  const median = medianRuns([{ a: { ms: 5 } }, { a: { ms: 9 }, b: { ms: 7 } }, { a: { ms: 1 }, b: { ms: 3 } }]);
  assert.deepEqual([median.a.ms, median.b.ms], [5, 7]);
});

test('a write lowers numbers and adds steps, and keeps an existing number the run raised', () => {
  const old = { a: { app_private_mb: 100, ms: 500 }, b: { app_private_mb: 50, ms: 100 } };
  const now = { a: { app_private_mb: 90, ms: 600 }, b: { app_private_mb: 50, ms: 90 }, c: { app_private_mb: 7, ms: 8 } };
  const { steps, refused } = mergeRecord(old, now, []);
  assert.deepEqual(steps, { a: { app_private_mb: 90, ms: 500 }, b: { app_private_mb: 50, ms: 90 }, c: { app_private_mb: 7, ms: 8 } });
  assert.deepEqual(refused, ['a']);
});

test('a step named in raise may go up, and only that step', () => {
  const old = { a: { app_private_mb: 100 }, b: { app_private_mb: 50 } };
  const now = { a: { app_private_mb: 120 }, b: { app_private_mb: 60 } };
  const { steps, refused } = mergeRecord(old, now, ['a']);
  assert.deepEqual(steps, { a: { app_private_mb: 120 }, b: { app_private_mb: 50 } });
  assert.deepEqual(refused, ['b']);
});

test('a step the run did not measure keeps its record', () => {
  const { steps, refused } = mergeRecord({ a: { ms: 5 }, b: { ms: 6 } }, { a: { ms: 4 } }, []);
  assert.deepEqual(steps, { a: { ms: 4 }, b: { ms: 6 } });
  assert.deepEqual(refused, []);
});
