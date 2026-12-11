import { expect, test, type Page } from '@playwright/test';
import { standIn, wbDo } from './frame-bridge';

// design/features/frame, ticket S10: a theme change recolours everything and moves nothing (item F27). The `theme` line and
// what is kept are tested in ui/unit/lines.test.ts, ui/unit/keep.test.ts and ui/unit/theme.test.ts, and frame-do.spec.ts
// checks the line reaches the page; this checks the whole window across every theme: colours change, while every pane, row,
// chip, hairline and the strip keep their exact box, every tab keeps its spot, and nothing is drawn again. Made-up words.

declare global {
  interface Window { redrawn?: number; watcher?: MutationObserver }
}

const panes = (page: Page) => page.locator('.pane');

/** Every box the frame is made of, and where each tab is scrolled to. */
const layout = (page: Page) => page.evaluate(() => {
  const boxes = [...document.querySelectorAll('.pane, .row, .chip, .hairline, .strip, .strip button, .tab-content')].map((el) => {
    const b = el.getBoundingClientRect();
    return [el.className, b.x, b.y, b.width, b.height];
  });
  const spots = [...document.querySelectorAll('.tab-content')].map((el) => el.scrollTop);
  return { boxes, spots };
});

/** Scrolls a tab and waits, frame by frame, until its scroll event has come and its thumb has gone, so only the theme changes anything later. */
const scrollTo = (page: Page, selector: string, top: number) => page.evaluate(async ([where, y]) => {
  const tab = document.querySelector<HTMLElement>(where as string)!;
  await new Promise<void>((done) => { tab.addEventListener('scroll', () => done(), { once: true }); tab.scrollTop = y as number; });
  while (document.querySelector('.stage.scrolling')) await new Promise((frame) => requestAnimationFrame(frame));
}, [selector, top]);

/** What the eye sees of colour: the window, a pane's text, a chip, the strip and the thumb. */
const colours = (page: Page) => page.evaluate(() => {
  const of = (selector: string, property: 'color' | 'backgroundColor' | 'borderColor') => getComputedStyle(document.querySelector(selector)!)[property];
  return [of('body', 'backgroundColor'), of('.tab-content.front', 'color'), of('.chip', 'backgroundColor'), of('.strip', 'backgroundColor'), of('.thumb', 'backgroundColor')].join('|');
});

test('every theme recolours the window and moves nothing: the same boxes, the same spots, no node drawn again (F27)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await standIn(page);
  await page.goto('/shell.html?test');
  await expect(panes(page)).toHaveCount(1);
  // a reader and an entry pane with three chips, each scrolled to its own spot
  for (const n of [3, 8, 13]) await page.locator('.reading .w').nth(n).click();
  await expect(page.locator('.chip')).toHaveCount(3);
  await expect(panes(page)).toHaveCount(2);
  await scrollTo(page, '.tab-content[data-app="reader"]', 300);
  await scrollTo(page, '.tab-content[data-app="entry"].front', 150);
  expect((await layout(page)).spots.some((spot) => spot >= 100)).toBe(true);

  const before = await layout(page);
  // any change under the shell, of any kind, after this point
  await page.evaluate(() => {
    window.redrawn = 0;
    window.watcher = new MutationObserver((records) => { window.redrawn = (window.redrawn ?? 0) + records.length; });
    window.watcher.observe(document.getElementById('shell')!, { subtree: true, childList: true, attributes: true, characterData: true });
  });

  let was = await colours(page);
  for (const theme of ['dark', 'light', 'dark', 'e-ink', 'dark', 'system']) {
    expect((await wbDo(page, `theme ${theme}`)).ok).toBe(true);
    // each of these differs from the one before it; `system` follows the machine, so it may match a neighbour
    if (theme !== 'system') await expect.poll(() => colours(page)).not.toBe(was);
    was = await colours(page);
    expect(await layout(page)).toEqual(before);
  }
  expect(await page.evaluate(() => window.redrawn)).toBe(0);
});
