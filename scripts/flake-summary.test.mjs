import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import { render, summarize } from './flake-summary.mjs';

// the shape Playwright's JSON reporter writes: each repeat is its own spec entry, with one test per project
const spec = (title, line, status, projectName = 'webkit-desktop', last = status === 'expected' ? 'passed' : 'failed') => ({
  title, file: 'a.spec.ts', line, tests: [{ projectName, status, results: [{ status: last }] }],
});
const report = (...specs) => ({ suites: [{ title: 'a.spec.ts', file: 'a.spec.ts', specs }], errors: [] });

test('each failed test is listed as "failed K of N", most failures first', () => {
  const r = report(
    spec('steady', 1, 'expected'), spec('steady', 1, 'expected'), spec('steady', 1, 'expected'),
    spec('rare', 5, 'unexpected'), spec('rare', 5, 'expected'), spec('rare', 5, 'expected'),
    spec('often', 9, 'unexpected'), spec('often', 9, 'unexpected'), spec('often', 9, 'expected'),
    spec('timed out', 12, 'unexpected', 'chromium-editor', 'timedOut'),
  );
  const s = summarize(r);
  assert.deepEqual(s['webkit-desktop'].failures.map((f) => [f.name, f.failed, f.of]), [['often', 2, 3], ['rare', 1, 3]]);
  assert.deepEqual(s['chromium-editor'].failures.map((f) => [f.name, f.failed, f.of]), [['timed out', 1, 1]]);
  const md = render('x', 'T', () => r);
  assert.ok(md.indexOf('failed 2 of 3') < md.indexOf('failed 1 of 3'));
});

test('a run with no failure says so', () => {
  assert.match(render('x', 'T', () => report(spec('a', 1, 'expected'), spec('a', 1, 'expected'))), /no failures \(1 test\)/);
});

test('repeats the time limit kept from starting are counted and said, apart from test.skip()', () => {
  const never = { title: 'a', file: 'a.spec.ts', line: 1, tests: [{ projectName: 'webkit-desktop', status: 'skipped', results: [] }] };
  const r = report(spec('a', 1, 'expected'), never, never, spec('b', 2, 'skipped'));
  const s = summarize(r)['webkit-desktop'];
  assert.equal(s.neverStarted, 2);
  assert.equal(s.tests, 1);
  assert.match(render('x', 'T', () => r), /2 repeat\(s\) never started/);
});

test('interrupted repeats and skipped tests are in neither K nor N', () => {
  const r = report(spec('a', 1, 'unexpected'), spec('a', 1, 'unexpected', 'webkit-desktop', 'interrupted'), spec('b', 2, 'skipped'));
  const s = summarize(r)['webkit-desktop'];
  assert.deepEqual(s.failures.map((f) => [f.failed, f.of]), [[1, 1]]);
  assert.equal(s.interrupted, 1);
  assert.equal(s.tests, 1);
});

test('a missing report is said, with exit code 0', () => {
  const out = execFileSync('node', ['scripts/flake-summary.mjs', 'no/such/report.json'], { encoding: 'utf8' });
  assert.match(out, /No report \(file missing\)/);
});
