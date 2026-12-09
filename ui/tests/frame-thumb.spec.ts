import { expect, test, type Locator, type Page } from '@playwright/test';

// design/features/frame, ticket S10: the scroll thumb (item F21). Its sums (how tall, where, where a drag scrolls to) are
// tested in ui/unit/thumbplan.test.ts; these check the screen is wired to them at desktop width: our own thin thumb, shown only
// while the tab scrolls or the pointer is at the right edge, never for a tab that fits, dragged by the mouse, and the
// browser's own bar gone. Made-up words, no scripture.

const panes = (page: Page) => page.locator('.pane');
const readerPane = (page: Page) => panes(page).filter({ has: page.locator('.tab-content[data-app="reader"]') });
const entryPane = (page: Page) => panes(page).filter({ has: page.locator('.tab-content[data-app="entry"]') });
const front = (pane: Locator) => pane.locator('.tab-content.front');
const thumb = (pane: Locator) => pane.locator('.thumb');
const spot = (content: Locator) => content.evaluate((el) => el.scrollTop);

// the fade is timed by the browser, so the sizes and states are read with it off; its own test is the last
test.use({ reducedMotion: 'reduce' });

declare global {
  interface Window { heldBy?: number; prevented?: boolean }
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/shell.html');
  await expect(readerPane(page)).toBeVisible();
});

test('a tab that overflows has a 5 px thumb, 2 px in from the pane edge, at least 30 px tall, that shows only while it scrolls', async ({ page }) => {
  const pane = readerPane(page);
  await expect(thumb(pane)).toHaveCSS('opacity', '0');
  await front(pane).evaluate((el) => { el.scrollTop = 100; });
  await expect(thumb(pane)).toHaveCSS('opacity', '1');
  const stage = (await pane.locator('.stage').boundingBox())!;
  const bar = (await thumb(pane).boundingBox())!;
  expect(bar.width).toBe(5);
  expect(stage.x + stage.width - (bar.x + bar.width)).toBe(2);
  expect(bar.height).toBeGreaterThanOrEqual(30);
  // drawn in a colour, not left clear
  expect(await thumb(pane).evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)');
  // gone about 0.7 s after the last scroll
  await expect(thumb(pane)).toHaveCSS('opacity', '0');
});

test('the browser\'s own scroll bar is gone: the tab has no bar width', async ({ page }) => {
  const sides = await front(readerPane(page)).evaluate((el) => [el.offsetWidth - el.clientWidth, el.scrollHeight > el.clientHeight]);
  expect(sides).toEqual([0, true]);
});

test('the pointer at the right edge shows the thumb, 7 px wide; away from it the thumb goes', async ({ page }) => {
  const pane = readerPane(page);
  const stage = (await pane.locator('.stage').boundingBox())!;
  const mid = stage.y + stage.height / 2;
  await page.mouse.move(stage.x + stage.width - 20, mid);
  await expect(thumb(pane)).toHaveCSS('opacity', '0');
  await page.mouse.move(stage.x + stage.width - 15, mid);
  await expect(thumb(pane)).toHaveCSS('opacity', '1');
  await expect(thumb(pane)).toHaveCSS('width', '7px');
  await page.mouse.move(stage.x + stage.width - 40, mid);
  await expect(thumb(pane)).toHaveCSS('opacity', '0');
  await expect(thumb(pane)).toHaveCSS('width', '5px');
  // leaving the pane by its edge, onto the strip, is also away from it
  await page.mouse.move(stage.x + stage.width - 5, mid);
  await expect(thumb(pane)).toHaveCSS('opacity', '1');
  await page.mouse.move(22, mid);
  await expect(thumb(pane)).toHaveCSS('opacity', '0');
});

test('a tab that fits its pane never has a thumb, even with the pointer at the edge', async ({ page }) => {
  // a window tall enough for the whole reader
  await page.setViewportSize({ width: 1440, height: 2400 });
  const pane = readerPane(page);
  expect(await front(pane).evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true);
  const stage = (await pane.locator('.stage').boundingBox())!;
  await page.mouse.move(stage.x + stage.width - 5, stage.y + stage.height / 2);
  await expect(thumb(pane)).toBeHidden();
  // and the thumb comes when the window is short again
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.mouse.move(stage.x + stage.width - 6, stage.y + 40);
  await expect(thumb(pane)).toBeVisible();
});

test('the thumb is dragged with the mouse and the tab follows to the end', async ({ page }) => {
  const pane = readerPane(page);
  const content = front(pane);
  const stage = (await pane.locator('.stage').boundingBox())!;
  await page.mouse.move(stage.x + stage.width - 5, stage.y + 40);
  await expect(thumb(pane)).toHaveCSS('opacity', '1');
  const bar = (await thumb(pane).boundingBox())!;
  const x = bar.x + bar.width / 2;
  const y = bar.y + bar.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 100, { steps: 5 });
  const room = stage.height - bar.height;
  const far = await content.evaluate((el) => el.scrollHeight - el.clientHeight);
  expect(await spot(content)).toBeCloseTo((100 * far) / room, -1);
  // the thumb stays under the pointer
  const moved = (await thumb(pane).boundingBox())!;
  expect(Math.round(moved.y - bar.y)).toBe(100);
  // pulled well away from the right edge, the thumb stays shown and wide while it is held
  await page.mouse.move(stage.x + 100, y + 150, { steps: 5 });
  await expect(thumb(pane)).toHaveCSS('width', '7px');
  await page.mouse.move(x, y + 2000, { steps: 5 });
  await page.mouse.up();
  expect(await spot(content)).toBe(far);
  // the press selected nothing
  expect(await page.evaluate(() => String(getSelection()))).toBe('');
});

test('only the primary button drags the thumb', async ({ page }) => {
  const pane = readerPane(page);
  const stage = (await pane.locator('.stage').boundingBox())!;
  await page.mouse.move(stage.x + stage.width - 5, stage.y + 40);
  await expect(thumb(pane)).toHaveCSS('opacity', '1');
  const bar = (await thumb(pane).boundingBox())!;
  const x = bar.x + bar.width / 2;
  await page.mouse.move(x, bar.y + 10);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(x, bar.y + 200, { steps: 4 });
  await page.mouse.up({ button: 'right' });
  expect(await spot(front(pane))).toBe(0);
});

test('only a pane\'s tabs have a thumb: one each, none on the tab list, the trail or the "Close all?" box', async ({ page }) => {
  await expect(page.locator('.thumb')).toHaveCount(1);
  await page.locator('.reading .w').first().click();
  await expect(page.locator('.thumb')).toHaveCount(2);
  expect(await page.locator('.tab-list .thumb, .trail .thumb, .ask .thumb').count()).toBe(0);
});

test('behind a full-screen pane the thumb is not seen', async ({ page }) => {
  await page.locator('.reading .w').first().click();
  const reader = readerPane(page);
  await front(reader).evaluate((el) => { el.scrollTop = 100; });
  await expect(thumb(reader)).toHaveCSS('opacity', '1');
  await page.keyboard.press('ControlOrMeta+Enter');
  await expect(page.locator('.grid')).toHaveClass(/full/);
  const shown = await Promise.all([reader, entryPane(page)].map((pane) => thumb(pane).evaluate((el) => getComputedStyle(el).visibility)));
  expect(shown).toContain('hidden');
});

test.describe('the fade', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('the thumb fades in and out, and does not with reduced motion or the e-ink theme', async ({ page }) => {
    const fade = () => thumb(readerPane(page)).evaluate((el) => getComputedStyle(el).transitionDuration);
    await expect.poll(fade).toBe('0.25s, 0.15s');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect.poll(fade).toBe('0s');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.evaluate(() => { document.documentElement.dataset.theme = 'eink'; });
    await expect.poll(fade).toBe('0s');
  });
});

/** The mouse holds the thumb: the pointer is on it and the button down. Returns where. */
async function hold(page: Page, pane: Locator): Promise<{ x: number; y: number }> {
  const stage = (await pane.locator('.stage').boundingBox())!;
  await page.mouse.move(stage.x + stage.width - 5, stage.y + 40);
  await expect(thumb(pane)).toHaveCSS('opacity', '1');
  const bar = (await thumb(pane).boundingBox())!;
  const at = { x: bar.x + bar.width / 2, y: bar.y + bar.height / 2 };
  await page.mouse.move(at.x, at.y);
  await thumb(pane).evaluate((el) => el.addEventListener('pointerdown', (e) => { window.heldBy = (e as PointerEvent).pointerId; }));
  await page.mouse.down();
  // the browser makes the capture real with the first move after it
  await page.mouse.move(at.x, at.y + 3);
  await expect(pane.locator('.stage.dragging-thumb')).toHaveCount(1);
  return at;
}

test('a press on the thumb is taken from the browser, so it starts no text selection or scroll gesture', async ({ page }) => {
  const pane = readerPane(page);
  await pane.locator('.stage').evaluate((el) => el.addEventListener('pointerdown', (e) => { window.prevented = e.defaultPrevented; }));
  await hold(page, pane);
  expect(await page.evaluate(() => window.prevented)).toBe(true);
});

test('a drag the browser takes the pointer from ends, and the tab is not scrolled by what follows', async ({ page }) => {
  const pane = readerPane(page);
  const at = await hold(page, pane);
  const where = await spot(front(pane));
  await thumb(pane).evaluate((el) => el.releasePointerCapture(window.heldBy!));
  // the browser tells the page the pointer is lost with the next move
  await page.mouse.move(at.x, at.y + 60, { steps: 4 });
  await expect(pane.locator('.stage.dragging-thumb')).toHaveCount(0);
  expect(await spot(front(pane))).toBe(where);
  await page.mouse.up();
});

test('a mouse that moves over the thumb with no button down ends the drag it thought it had', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the move with no button is sent by the devtools protocol, which the WebKit test browser lacks');
  const pane = readerPane(page);
  const at = await hold(page, pane);
  const cdp = await page.context().newCDPSession(page);
  // the button went up where the page was not told; the pointer is still over the thumb
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x, y: at.y + 20, buttons: 0 });
  await expect(pane.locator('.stage.dragging-thumb')).toHaveCount(0);
});

test('a tab that grew with no redraw has its thumb measured again when the pointer comes to the edge', async ({ page }) => {
  const pane = readerPane(page);
  const before = (await thumb(pane).boundingBox())!.height;
  await front(pane).evaluate((el) => { const tall = document.createElement('div'); tall.style.height = '6000px'; el.append(tall); });
  const stage = (await pane.locator('.stage').boundingBox())!;
  await page.mouse.move(stage.x + stage.width - 5, stage.y + 40);
  await expect(thumb(pane)).toHaveCSS('opacity', '1');
  expect((await thumb(pane).boundingBox())!.height).toBeLessThan(before);
});
