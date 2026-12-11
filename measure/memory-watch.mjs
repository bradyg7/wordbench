import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { sample, peaks } from './memory-sample.mjs';

const root = new URL('..', import.meta.url).pathname.slice(1).replace(/\//g, '\\');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };

export function candidates(rows, clone = root) {
  const inside = p => !!p && p.toLowerCase().startsWith(path.join(clone, 'target').toLowerCase() + path.sep);
  return rows.filter(r => inside(r.path));
}

function running() {
  const out = execFileSync('powershell', ['-NoProfile', '-Command',
    "Get-CimInstance Win32_Process -Filter \"Name='bible-workbench.exe'\" | ForEach-Object { [pscustomobject]@{ pid = $_.ProcessId; path = $_.ExecutablePath } } | ConvertTo-Json -Compress"]).toString().trim();
  return out ? [JSON.parse(out)].flat() : [];
}

const line = (label, r) => `${label} app ${r.app_private_mb}/${r.app_ws_mb} window ${r.window_private_mb}/${r.window_ws_mb}`;

export async function watch(given) {
  let pid = given;
  if (pid === null) {
    const mine = candidates(running());
    if (mine.length !== 1) {
      console.log(mine.length ? `More than one app runs from this clone: ${mine.map(m => m.pid).join(', ')}. Name one: --watch <pid>` : 'No dev or release app of this clone is running. Start one, or name a process: --watch <pid>');
      process.exit(2);
    }
    pid = mine[0].pid;
  }
  if (!alive(pid)) { console.log(`No process ${pid}.`); process.exit(2); }
  console.log(`Watching ${pid} every second. Ctrl+C ends it and writes the peak.`);
  const readings = [];
  const began = Date.now();
  let stop = false;
  process.on('SIGINT', () => { stop = true; });
  while (!stop && alive(pid)) {
    const t = Date.now();
    const taken = sample(pid);
    if (!taken.app_private_mb) break;
    readings.push(taken);
    const now = taken, top = peaks(readings);
    console.log(`${line('now', now)} | ${line('peak', top)}   (private/working set, MB)`);
    await sleep(Math.max(0, 1000 - (Date.now() - t)));
  }
  if (!readings.length) return;
  const top = peaks(readings);
  const dir = new URL('out/', import.meta.url);
  mkdirSync(dir, { recursive: true });
  const file = new URL('memory-watch-peak.json', dir);
  writeFileSync(file, JSON.stringify({ when: new Date().toISOString(), pid, seconds: Math.round((Date.now() - began) / 1000), samples: readings.length, peak: top, last: readings.at(-1) }, null, 1));
  console.log(`\n${line('peak', top)}\nWrote ${file.pathname.slice(1)}`);
}
