import { spawn, execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, statSync } from 'node:fs';
import { chromium } from '@playwright/test';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { acquire, freePort } from './instance.mjs';
import { sample, peaks } from './memory-sample.mjs';
import { compare, report, medianRuns, mergeRecord } from './memory-compare.mjs';
import { checkWork } from './memory-work.mjs';

const root = new URL('..', import.meta.url);
const file = u => fileURLToPath(new URL(u, root));
const sleep = ms => new Promise(r => setTimeout(r, ms));

if (process.argv.includes('--watch')) {
  const { watch } = await import('./memory-watch.mjs');
  const at = process.argv.indexOf('--watch');
  await watch(/^\d+$/.test(process.argv[at + 1] ?? '') ? Number(process.argv[at + 1]) : null);
  process.exit(0);
}

const write = process.argv.includes('--write');
const raised = process.argv.flatMap((a, i) => a === '--raise' && process.argv[i + 1] ? [process.argv[i + 1]] : []);
const PASSES = 3;
const passAt = process.argv.indexOf('--pass');
const work = checkWork(process.env.WB_MEASURE_WORK || path.join(os.tmpdir(), 'bible-workbench-rs', 'memory-steps'));
const exe = file('target/release/bible-workbench.exe'), wbExe = file('target/release/wb.exe');
const recordFile = file('measure/memory-record.json');
const outDir = file('measure/out/');
const scratch = path.join(os.tmpdir(), 'bible-workbench-rs', 'study-scratch');
if (!existsSync(exe)) throw new Error('No release app: run  npx tauri build --no-bundle  first.');
if (!existsSync(wbExe)) throw new Error('No release wb: run  cargo build --release -p wb-cli  first.');
if (!existsSync(scratch)) throw new Error('No scratch study folder: run  scripts/scratch-study.ps1  first.');

if (passAt < 0) {
  mkdirSync(outDir, { recursive: true });
  const started = Date.now();
  const passes = [];
  for (let i = 1; i <= PASSES; i++) {
    const out = path.join(os.tmpdir(), 'bible-workbench-rs', `memory-pass-${process.pid}-${i}.json`);
    console.log(`--- pass ${i} of ${PASSES}`);
    execFileSync(process.execPath, [fileURLToPath(import.meta.url), '--pass', out], { stdio: 'inherit' });
    passes.push(JSON.parse(readFileSync(out, 'utf8')));
    rmSync(out);
  }
  const median = medianRuns(passes.map(p => p.steps));
  const when = new Date().toISOString();
  console.log(`--- the middle of ${PASSES} passes (${Math.round((Date.now() - started) / 1000)} s in all)`);
  for (const [name, x] of Object.entries(median)) console.log(`${name.padEnd(22)} app ${String(x.app_private_mb).padStart(7)} MB private ${String(x.app_ws_mb).padStart(7)} MB set | window ${String(x.window_private_mb).padStart(7)} MB private ${String(x.window_ws_mb).padStart(7)} MB set | ${x.ms} ms`);
  writeFileSync(path.join(outDir, 'memory-steps.json'), JSON.stringify({ when, passes: passes.map(p => p.steps), median }, null, 1));
  if (write) {
    const { steps, refused } = existsSync(recordFile) ? mergeRecord(JSON.parse(readFileSync(recordFile, 'utf8')).steps, median, raised) : { steps: median, refused: [] };
    if (refused.length) {
      console.log(`Refused to raise the record of: ${refused.join(', ')}. Nothing was written. The record only goes down; name a step with --raise <step> to raise it.`);
      process.exit(1);
    }
    writeFileSync(recordFile, JSON.stringify({ recorded: when, passes: PASSES, exe_mb: passes[0].exe_mb, annotations: passes[0].annotations, steps }, null, 1) + '\n');
    console.log(`Wrote ${recordFile}`);
    process.exit(0);
  }
  if (!existsSync(recordFile)) { console.log('No measure/memory-record.json yet: run with --write.'); process.exit(1); }
  const verdict = compare(JSON.parse(readFileSync(recordFile, 'utf8')).steps, median);
  console.log(report(verdict));
  process.exit(verdict.ok ? 0 : 1);
}

await acquire('memory');
const study = path.join(work, 'study'), cache = path.join(work, 'cache'), profile = path.join(work, 'webview');
rmSync(work, { recursive: true, force: true });
cpSync(scratch, study, { recursive: true });
mkdirSync(cache, { recursive: true });
mkdirSync(outDir, { recursive: true });
const env = { ...process.env, WB_STUDY_DIR: study, WB_DOCS_DIR: '', WB_CACHE_DIR: cache, WEBVIEW2_USER_DATA_FOLDER: profile };
delete env.WB_ALLOW_REAL_STUDY;

const COLORS = ['yellow', 'green', 'blue', 'pink', 'orange'];
const wb = (...argv) => execFileSync(wbExe, argv, { env, stdio: 'pipe' });
let annotations = 0;
for (let v = 1; v <= 176; v++) {
  wb('mark', 'add', `Psa 119:${v}`, '--kind', 'highlight', '--color', COLORS[v % 5]); annotations++;
  wb('mark', 'add', `Psa 119:${v}`, '--kind', 'underline', '--color', COLORS[(v + 2) % 5]); annotations++;
  if (v % 4 === 0) { wb('mark', 'note', `Psa 119:${v}`, `Measured note ${v}`); annotations++; }
}
console.log(`${annotations} annotations on Psalm 119 added to the copy at ${study}`);

const port = await freePort();
const ready = path.join(outDir, `ready-${Date.now()}.json`);
const t0 = Date.now();
const proc = spawn(exe, [], { env: { ...env, WB_WINDOW: 'laptop-large', WB_MEASURE_OUT: ready, WB_CDP_PORT: String(port), WB_NO_OPEN: '1' }, stdio: 'ignore' });
const kill = () => { try { execFileSync('taskkill', ['/T', '/F', '/PID', String(proc.pid)], { stdio: 'ignore' }); } catch { } };
process.on('exit', kill);

async function waitReady() {
  for (let i = 0; i < 1500; i++) {
    if (existsSync(ready)) {
      await sleep(50);
      try { const r = JSON.parse(readFileSync(ready, 'utf8')); rmSync(ready); return r; } catch { }
    }
    await sleep(20);
  }
  throw new Error('the app did not report ready');
}

const run = {}, skipped = [], extra = {};
const SETTLE_MS = 2500;
const keep = (name, ms, reading) => {
  const { window_processes, ...numbers } = reading;
  run[name] = { ...numbers, ms: Math.round(ms), window_processes };
  const x = run[name];
  console.log(`${name.padEnd(22)} app ${String(x.app_private_mb).padStart(7)} MB private ${String(x.app_ws_mb).padStart(7)} MB set | window ${String(x.window_private_mb).padStart(7)} MB private ${String(x.window_ws_mb).padStart(7)} MB set | ${x.ms} ms`);
};
async function step(name, act) {
  const t = Date.now();
  const ms = (await act()) ?? Date.now() - t;
  await sleep(SETTLE_MS);
  keep(name, ms, sample(proc.pid));
}
const skip = (name, why) => { skipped.push({ step: name, why }); console.log(`${name.padEnd(22)} SKIPPED: ${why}`); };

const first = await waitReady();
await step('opened', async () => first.ready_wall_ms - t0);

const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
const page = browser.contexts()[0].pages()[0];
await page.waitForFunction(() => !!window.__wb);
const has = name => page.evaluate(n => typeof window.__wb[n] === 'function', name);

const paneCount = kind => page.evaluate(k => window.__wb.dock().panes.filter(p => p.kind === k).length, kind);
async function opened(kind, before, ms = 15000) {
  await page.waitForFunction(([k, n]) => window.__wb.dock().panes.filter(p => p.kind === k).length > n, [kind, before], { timeout: ms });
  await page.evaluate(async k => { const ps = window.__wb.dock().panes.filter(p => p.kind === k); await ps[ps.length - 1].ready; }, kind);
}

await step('psalm119', async () => {
  const t = Date.now();
  await page.evaluate(() => window.__wb.open('PSA', 119));
  await page.waitForFunction(() => window.__wb.drawn.el.filter(Boolean).length === window.__wb.drawn.v.length && window.__wb.drawn.v.length >= 176);
  const marks = await page.evaluate(() => (window.__wb.drawn.marks.marks ?? []).length);
  if (marks < 352) throw new Error(`Psalm 119 drew ${marks} marks, not the 352 added`);
  extra.psalm119_marks = marks;
  return Date.now() - t;
});

const STRONGS = ['H430', 'H3068', 'H1121', 'H559', 'G2316', 'G3056', 'G26', 'G4102', 'H2617', 'G5485'];
{
  let t = Date.now();
  for (let i = 0; i < STRONGS.length; i++) {
    const before = await paneCount('strong');
    await page.evaluate(n => window.__wb.run(`def ${n}`), STRONGS[i]);
    await opened('strong', before);
    if ([1, 3, 5, 10].includes(i + 1)) {
      const spent = Date.now() - t;
      await sleep(SETTLE_MS);
      keep(`strongs_${i + 1}`, spent, sample(proc.pid));
      t = Date.now();
    }
  }
}

const MORE = ['Num 25', 'Jhn 3', 'Rom 8', 'Gen 1'];
{
  await step('readers_1', async () => 0);
  for (let i = 0; i < MORE.length; i++) {
    const t = Date.now();
    const before = await paneCount('reader2');
    await page.evaluate(r => window.__wb.run(`open ${r}`), MORE[i]);
    await opened('reader2', before);
    const spent = Date.now() - t;
    await sleep(SETTLE_MS);
    keep(`readers_${i + 2}`, spent, sample(proc.pid));
  }
}

if (!(await has('concordance'))) skip('concordance_search', 'the window has no way to open the concordance');
else {
  const before = await paneCount('concordance');
  await step('concordance_search', async () => {
    const t = Date.now();
    await page.evaluate(() => window.__wb.concordance({ word: 'love', mode: 'all' }));
    await page.waitForFunction(k => [...window.__wb.dock().panes].filter(p => p.kind === 'concordance').length > k, before);
    await page.waitForFunction(() => document.querySelector('.conc-group .conc-line'), null, { timeout: 30000 });
    return Date.now() - t;
  });
  await step('concordance_paging', async () => {
    const t = Date.now();
    const pages = await page.evaluate(async () => {
      let n = 0;
      for (const more of [...document.querySelectorAll('.conc-more')].slice(0, 12)) {
        more.click();
        for (let i = 0; i < 500 && more.isConnected; i++) await new Promise(r => setTimeout(r, 20));
        n++;
      }
      return n;
    });
    extra.concordance_pages = pages;
    if (!pages) throw new Error('the concordance showed no "N more" to page through');
    return Date.now() - t;
  });
}

{
  const scale = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--read-scale'));
  const start = await scale();
  const readings = [];
  let spent = 0;
  for (let cycle = 0; cycle < 5; cycle++) {
    const t = Date.now();
    for (const key of ['Control+=', 'Control+=', 'Control+=', 'Control+=', 'Control+=', 'Control+-', 'Control+-', 'Control+-', 'Control+-', 'Control+-']) {
      await page.keyboard.press(key);
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    }
    spent += Date.now() - t;
    readings.push(sample(proc.pid));
  }
  await page.keyboard.press('Control+=');
  const zoomed = await scale();
  await page.keyboard.press('Control+0');
  if (zoomed === start) throw new Error('Ctrl+= did not change the reader size, so the zoom step measured nothing');
  await sleep(SETTLE_MS);
  const last = sample(proc.pid);
  const peak = peaks([...readings, last]);
  keep('zoom_stress', spent, { ...last, ...peak, window_processes: last.window_processes });
}

await browser.close().catch(() => {});
const stripped = Object.fromEntries(Object.entries(run).map(([k, { window_processes, ...v }]) => [k, v]));
writeFileSync(process.argv[passAt + 1], JSON.stringify({ exe_mb: +(statSync(exe).size / 1048576).toFixed(1), annotations, ...extra, skipped, steps: stripped }));
kill();
process.exit(0);
