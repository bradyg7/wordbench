// The frame's shell: Instant, and no redraw of what was not touched (design/features/frame, ticket S1: F1, F2, F3, F6,
// F16, F22). The shell is not in the app, so this needs no Tauri: it starts this checkout's Vite on a free port and
// opens /shell.html in Edge (the engine inside the app's WebView2) with the CPU slowed 4x.
//
//   node measure/frame.mjs      results go to measure/out/frame.json
//
// For each action it times a real mouse click (or key press) from the browser's own timestamp of the input to the end of the
// frame that draws the change, several times over, and fails at 100 ms or more. It also watches every tab's content in the
// panes the action does not belong to, and fails if anything in them is touched at all, a class or a style included.
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { freePort } from './instance.mjs';

const root = new URL('..', import.meta.url);
const file = (u) => new URL(u, root).pathname.slice(1).replaceAll('%20', ' ');
const BUDGET_MS = 100;
const RUNS = 9;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const port = await freePort();
const base = `http://127.0.0.1:${port}`;
const vite = spawn(process.execPath, [file('node_modules/vite/bin/vite.js'), '--config', file('ui/vite.config.ts'), '--port', String(port), '--strictPort'], { cwd: file('.'), stdio: 'ignore' });
const stopVite = () => { try { execFileSync('taskkill', ['/T', '/F', '/PID', String(vite.pid)], { stdio: 'ignore' }); } catch { /* gone */ } };
process.on('exit', stopVite);

for (let i = 0; ; i++) {
  try { if ((await fetch(`${base}/shell.html`)).ok) break; } catch { /* not up yet */ }
  if (i > 100) { console.error('Vite did not start.'); process.exit(1); }
  await sleep(200);
}

// Runs in the page before anything else: when the input happened, and the lap to the frame after the change was drawn.
const instrument = () => {
  const m = { t0: 0, armed: false, lap: null, observers: [], seen: [] };
  window.__m = m;
  const arm = () => {
    if (m.armed) return;
    m.armed = true;
    m.lap = new Promise((resolve) => {
      const mo = new MutationObserver(() => {
        mo.disconnect();
        // the message arrives after the frame that holds the change has been rendered (the idiom behind "next paint")
        requestAnimationFrame(() => {
          const ch = new MessageChannel();
          ch.port1.onmessage = () => resolve(performance.now() - m.t0);
          ch.port2.postMessage(null);
        });
      });
      mo.observe(document.body, { subtree: true, childList: true, attributes: true });
    });
  };
  addEventListener('pointerdown', (e) => { m.t0 = e.timeStamp; }, true);
  addEventListener('click', arm, true);
  addEventListener('keydown', (e) => { if (e.ctrlKey && e.key.toLowerCase() === 't') { m.t0 = e.timeStamp; arm(); } }, true);
};

// Watches the content of every tab: strictly (the tab element itself too) in a pane the action does not belong to, and
// inside the tab only in the pane it does belong to, whose tabs the action switches.
const watch = (actedPane) => {
  const m = window.__m;
  m.observers = []; m.seen = []; m.strict = []; m.armed = false; m.lap = null;
  const describe = (r) => `${r.type}${r.attributeName ? ` ${r.attributeName}` : ''} on <${r.target.nodeName.toLowerCase()} class="${r.target.className ?? ''}">`;
  for (const pane of document.querySelectorAll('.pane')) {
    const acted = pane.dataset.pane === String(actedPane);
    for (const tab of pane.querySelectorAll('.tab-content')) {
      for (const target of acted ? [...tab.children] : [tab]) {
        const mo = new MutationObserver((records) => { for (const r of records) m.seen.push(describe(r)); });
        mo.observe(target, { subtree: true, childList: true, attributes: true, characterData: true });
        m.observers.push(mo);
        if (!acted) m.strict.push(target);
      }
    }
  }
};
const collect = () => {
  const m = window.__m;
  for (const mo of m.observers) for (const r of mo.takeRecords()) m.seen.push(`${r.type} ${r.attributeName ?? ''}`);
  // a tab thrown away and drawn again leaves nothing to observe, so a tab that is gone from the page is a change too
  for (const t of m.strict) if (!t.isConnected) m.seen.push('a tab was removed from the page');
  return m.seen;
};

/** A real click at the middle of an element, through the mouse, as a person would. */
const realClick = async (page, loc) => {
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
};

const besidePane = `document.querySelector('.tab-content[data-app=entry]')?.closest('.pane').dataset.pane`;
const tabCount = (n) => (page) => page.waitForFunction((c) => document.querySelectorAll('.tab-content').length === c, n);

const scenarios = [
  { name: 'F1 open a word beside', acted: 'null',
    prepare: async () => {},
    act: (page) => realClick(page, page.locator('.reading .w').nth(3)) },
  { name: 'F2 open another word as a tab', acted: besidePane,
    prepare: async (page) => { await page.locator('.reading .w').nth(3).click(); await tabCount(2)(page); },
    act: (page) => realClick(page, page.locator('.reading .w').nth(8)) },
  { name: 'F3 follow a link as a tab', acted: besidePane,
    prepare: async (page) => { await page.locator('.reading .w').nth(3).click(); await tabCount(2)(page); await page.locator('.reading .w').nth(8).click(); await tabCount(3)(page); },
    act: (page) => realClick(page, page.locator('.tab-content.front li', { hasText: 'A page:' }).getByRole('link')) },
  { name: 'F6 open an app from the strip', acted: 'null',
    prepare: async () => {},
    act: (page) => realClick(page, page.getByRole('button', { name: 'Notes' })) },
  { name: 'F6 bring an open app forward', acted: 'null',
    prepare: async (page) => { await page.getByRole('button', { name: 'Notes' }).click(); await tabCount(2)(page); },
    act: (page) => realClick(page, page.getByRole('button', { name: 'Reader' })) },
  { name: 'F16 close a tab', acted: besidePane,
    prepare: async (page) => { for (const [n, c] of [[3, 2], [8, 3], [12, 4]]) { await page.locator('.reading .w').nth(n).click(); await tabCount(c)(page); } },
    act: (page) => realClick(page, page.locator('.pane').nth(1).locator('.chip-x').nth(1)) },
  { name: 'F16 reopen it (Ctrl+Shift+T)', acted: besidePane,
    prepare: async (page) => {
      for (const [n, c] of [[3, 2], [8, 3], [12, 4]]) { await page.locator('.reading .w').nth(n).click(); await tabCount(c)(page); }
      await page.locator('.pane').nth(1).locator('.chip-x').nth(1).click(); await tabCount(3)(page);
    },
    act: (page) => page.keyboard.press('Control+Shift+T') },
  { name: 'F22 switch tabs', acted: besidePane,
    prepare: async (page) => { await page.locator('.reading .w').nth(3).click(); await tabCount(2)(page); await page.locator('.reading .w').nth(8).click(); await tabCount(3)(page); },
    act: (page) => realClick(page, page.locator('.pane').nth(1).locator('.chip-name').nth(0)) },
];

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const results = {};
let failed = false;
const browser = await chromium.launch({ channel: 'msedge' });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(instrument);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

  // The first click after the browser starts waits for the page's first frame (seconds, once); that is the browser's
  // start, not the shell, so one throw-away click settles it before anything is timed.
  await page.goto(`${base}/shell.html`);
  await page.locator('.reading .w').nth(3).click();
  await page.waitForFunction(() => document.querySelectorAll('.tab-content').length === 2);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

  // The watch must be able to see: a change made on purpose to a tab in a pane that is not touched has to be reported.
  await page.evaluate(watch, null);
  await page.evaluate(() => document.querySelector('.tab-content')?.classList.add('control'));
  if ((await page.evaluate(collect)).length === 0) { console.error('The watch saw nothing when a tab was changed on purpose.'); process.exit(1); }

  for (const s of scenarios) {
    const laps = [];
    const touched = [];
    for (let i = 0; i < RUNS; i++) {
      await page.goto(`${base}/shell.html`);
      await page.locator('.tab-content.front').waitFor();
      await s.prepare(page);
      const acted = await page.evaluate(s.acted);
      await page.evaluate(watch, acted);
      await s.act(page);
      const lap = await page.evaluate(() => Promise.race([window.__m.lap, new Promise((r) => setTimeout(() => r(-1), 3000))]));
      laps.push(lap);
      touched.push(...(await page.evaluate(collect)));
    }
    const worst = Math.max(...laps);
    const slow = laps.some((l) => l < 0 || l >= BUDGET_MS);
    results[s.name] = { runsMs: laps.map((l) => Math.round(l * 10) / 10), medianMs: Math.round(median(laps) * 10) / 10, worstMs: Math.round(worst * 10) / 10, mutationsInPanesNotTouched: touched };
    const bad = slow || touched.length > 0;
    failed ||= bad;
    console.log(`${bad ? 'FAIL' : 'ok  '} ${s.name}: median ${results[s.name].medianMs} ms, worst ${results[s.name].worstMs} ms, ${touched.length} changes in panes not touched${touched.length ? ` (${[...new Set(touched)].slice(0, 3).join('; ')})` : ''}`);
  }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
} finally {
  await browser.close();
  stopVite();
}

mkdirSync(file('measure/out'), { recursive: true });
writeFileSync(file('measure/out/frame.json'), JSON.stringify({ browser: 'msedge', cpuSlowdown: 4, viewport: '1440x900', budgetMs: BUDGET_MS, runs: RUNS, results }, null, 2));
console.log(failed ? `Over ${BUDGET_MS} ms, or panes not touched were redrawn.` : `Every action answered in under ${BUDGET_MS} ms and nothing in the panes not touched changed.`);
process.exit(failed ? 1 : 0);
