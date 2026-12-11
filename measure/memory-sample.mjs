import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('memory.ps1', import.meta.url));
const round = x => Math.round(x * 10) / 10;

export function split(tree, pid) {
  const rows = [tree.processes].flat();
  const sum = (list, key) => round(list.reduce((n, p) => n + p[key], 0));
  const app = rows.filter(p => p.pid === pid), window = rows.filter(p => p.pid !== pid);
  return {
    app_private_mb: sum(app, 'private_mb'), app_ws_mb: sum(app, 'ws_mb'),
    window_private_mb: sum(window, 'private_mb'), window_ws_mb: sum(window, 'ws_mb'),
    window_processes: window.length,
  };
}

export function sample(pid) {
  const out = execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, '-ProcessId', String(pid)]).toString();
  return split(JSON.parse(out), pid);
}

export const METRICS = ['app_private_mb', 'app_ws_mb', 'window_private_mb', 'window_ws_mb'];

export function peaks(readings) {
  const peak = {};
  for (const m of METRICS) peak[m] = Math.max(...readings.map(r => r[m]));
  return peak;
}
