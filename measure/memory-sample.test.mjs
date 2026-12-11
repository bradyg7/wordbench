import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { split, peaks } from './memory-sample.mjs';
import { candidates } from './memory-watch.mjs';

const tree = {
  processes: [
    { name: 'bible-workbench.exe', pid: 10, ws_mb: 90, private_mb: 120 },
    { name: 'msedgewebview2.exe', pid: 11, ws_mb: 60, private_mb: 40 },
    { name: 'msedgewebview2.exe', pid: 12, ws_mb: 150, private_mb: 210 },
  ],
};

test('a reading keeps the app and the web view processes apart', () => {
  assert.deepEqual(split(tree, 10), { app_private_mb: 120, app_ws_mb: 90, window_private_mb: 250, window_ws_mb: 210, window_processes: 2 });
});

test('one process alone is the app, with an empty window', () => {
  const r = split({ processes: tree.processes[0] }, 10);
  assert.deepEqual([r.app_private_mb, r.window_private_mb, r.window_processes], [120, 0, 0]);
});

test('the peak of a watch is the highest of each number on its own', () => {
  const a = { app_private_mb: 100, app_ws_mb: 50, window_private_mb: 300, window_ws_mb: 200 };
  const b = { app_private_mb: 90, app_ws_mb: 70, window_private_mb: 250, window_ws_mb: 220 };
  assert.deepEqual(peaks([a, b]), { app_private_mb: 100, app_ws_mb: 70, window_private_mb: 300, window_ws_mb: 220 });
});

test('a watch with no pid picks only apps from this clone\'s target folder, never the installed one', () => {
  const clone = path.join('C:\\', 'work', 'Main');
  const rows = [
    { pid: 1, path: path.join(clone, 'target', 'release', 'bible-workbench.exe') },
    { pid: 2, path: path.join('C:\\', 'Users', 'me', 'AppData', 'Local', 'bible-workbench-rs', 'app', 'bible-workbench.exe') },
    { pid: 3, path: path.join('C:\\', 'work', 'Other', 'target', 'debug', 'bible-workbench.exe') },
    { pid: 4, path: null },
  ];
  assert.deepEqual(candidates(rows, clone).map(r => r.pid), [1]);
});
