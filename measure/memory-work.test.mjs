import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkWork } from './memory-work.mjs';

const tmp = path.join(os.tmpdir(), 'wb-work-root');

test('a folder inside the temp folder is accepted', () => {
  assert.equal(checkWork(path.join(tmp, 'a', 'b'), tmp), path.join(tmp, 'a', 'b'));
});

test('the temp folder itself, its parent and a sibling are refused', () => {
  assert.throws(() => checkWork(tmp, tmp), /not inside/);
  assert.throws(() => checkWork(path.dirname(tmp), tmp), /not inside/);
  assert.throws(() => checkWork(tmp + '-other', tmp), /not inside/);
});

test('a path that climbs out of the temp folder is refused', () => {
  assert.throws(() => checkWork(path.join(tmp, '..', 'elsewhere'), tmp), /not inside/);
});

test('memory-steps stops on a work folder outside the temp folder before anything else', () => {
  const outside = path.join(path.parse(os.tmpdir()).root, 'wb-not-temp-work');
  const run = spawnSync(process.execPath, [fileURLToPath(new URL('./memory-steps.mjs', import.meta.url)), '--pass', 'x.json'], {
    env: { ...process.env, WB_MEASURE_WORK: outside },
    encoding: 'utf8',
  });
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /not inside/);
});
