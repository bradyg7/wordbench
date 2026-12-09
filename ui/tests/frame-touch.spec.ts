import { expect, test, type CDPSession, type Locator, type Page } from '@playwright/test';
import { standIn } from './frame-bridge';

// design/features/frame, ticket S10: drag with touch (item F24). Each drag the mouse does (F7 a pane by its grip, F9 a layout
// box, F10 a tab to another pane, F11 a chip along its row, F13 a hairline) is done here with a finger, as real touch events
// through the browser's own devtools protocol: a synthetic PointerEvent would pass even when the page lets the browser take
// the gesture for scrolling, which is exactly what `touch-action: none` is there to stop. Every `touch-action` line in
// shell.css has a test here that goes red without it. Chromium only, at desktop width: WebKit's test browser can only tap.
// The made-up words of the test app, no scripture.

test.use({ hasTouch: true });
test.skip(({ browserName }) => browserName !== 'chromium', 'WebKit\'s test browser cannot send touch moves; the touch specs run in chromium-editor, the engine of the real app');

interface Point { x: number; y: number }

const panes = (page: Page) => page.locator('.pane');
const front = (pane: Locator) => pane.locator('.tab-content.front');
const word = (page: Page, n: number) => page.locator('.reading .w').nth(n);
const paneWith = (page: Page, place: string) => panes(page).filter({ has: page.locator(`.tab-content[data-place="${place}"]`) });
const readerPane = (page: Page) => panes(page).filter({ has: page.locator('.tab-content[data-app="reader"]') });
const chip = (pane: Locator, place: string) => pane.getByRole('tab', { name: place, exact: true });
const chipTexts = (pane: Locator) => pane.locator('.chip-name').allTextContents();
const dragName = (page: Page) => page.locator('.drag-name');
const boxOf = async (target: Locator) => (await target.boundingBox())!;
const centre = async (target: Locator): Promise<Point> => {
  const b = await boxOf(target);
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

/** One finger, as the devtools protocol sends it. */
class Finger {
  private constructor(private readonly cdp: CDPSession) {}
  static async on(page: Page): Promise<Finger> { return new Finger(await page.context().newCDPSession(page)); }
  private send(type: 'touchStart' | 'touchMove' | 'touchEnd', at?: Point) {
    return this.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at.x, y: at.y, id: 1 }] : [] });
  }
  down(at: Point) { return this.send('touchStart', at); }
  async moveTo(from: Point, to: Point, steps = 8) {
    for (let i = 1; i <= steps; i++) await this.send('touchMove', { x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps });
  }
  up() { return this.send('touchEnd'); }
  /** Presses at `from` and carries the finger to `to`; it stays down. */
  async carry(from: Point, to: Point) { await this.down(from); await this.moveTo(from, to); }
}

/** A point well inside a pane's body, near the named side (clear of the window's own 12 px band). */
async function inBand(pane: Locator, side: 'left' | 'right' | 'top' | 'bottom'): Promise<Point> {
  const b = await boxOf(pane);
  const x = b.x + b.width / 2;
  const y = b.y + 34 + (b.height - 34) / 2;
  if (side === 'left') return { x: b.x + 24, y };
  if (side === 'right') return { x: b.x + b.width - 40, y };
  if (side === 'top') return { x, y: b.y + 34 + 24 };
  return { x, y: b.y + b.height - 40 };
}

async function openWords(page: Page, n: number): Promise<string[]> {
  const picks = await page.evaluate((wanted) => {
    const seen = new Set<string>();
    const out: number[] = [];
    document.querySelectorAll('.reading .w').forEach((el, i) => {
      const text = el.textContent ?? '';
      if (out.length < wanted && !seen.has(text)) { seen.add(text); out.push(i); }
    });
    return out;
  }, n);
  const names: string[] = [];
  for (const i of picks) {
    names.push((await word(page, i).textContent()) ?? '');
    await word(page, i).click();
  }
  return names;
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await standIn(page);
  await page.goto('/shell.html');
  await expect(panes(page)).toHaveCount(1);
});

test('F7: a finger on a pane\'s grip carries it to another pane\'s edge, as the mouse does', async ({ page }) => {
  const [first] = await openWords(page, 1);
  const entry = paneWith(page, first);
  const reader = readerPane(page);
  await expect(panes(page)).toHaveCount(2);
  const finger = await Finger.on(page);
  const from = await centre(entry.locator('.grip'));
  await finger.carry(from, await inBand(reader, 'bottom'));
  await expect(dragName(page)).toHaveText(first);
  await expect(page.locator('.landing')).toBeVisible();
  await finger.up();
  await expect(dragName(page)).toHaveCount(0);
  const [r, e] = [await boxOf(reader), await boxOf(entry)];
  expect(e.y).toBeGreaterThan(r.y + r.height - 1);
});

test('F9: a finger holds a pane at the top edge, points at a layout box and lets go: it lands in that box', async ({ page }) => {
  const [first] = await openWords(page, 1);
  const entry = paneWith(page, first);
  const reader = readerPane(page);
  const finger = await Finger.on(page);
  const grid = await boxOf(page.locator('.grid'));
  const from = await centre(entry.locator('.grip'));
  const top = { x: grid.x + grid.width / 2, y: grid.y + 3 };
  await finger.carry(from, top);
  await expect(page.locator('.layouts')).toBeVisible();
  const boxEl = page.locator('.layouts i[data-layout="halves"][data-box="0"]');
  const at = await centre(boxEl);
  await finger.moveTo(top, at, 6);
  await expect(boxEl).toHaveClass(/lit/);
  await finger.up();
  await expect(page.locator('.layouts')).toHaveCount(0);
  // the first box of halves is the left column
  expect((await boxOf(entry)).x).toBeLessThan((await boxOf(reader)).x);
});

test('F10: a finger pulls a tab off its row onto another pane\'s edge, and it becomes a pane of its own', async ({ page }) => {
  const [, b] = await openWords(page, 2);
  const entry = paneWith(page, b);
  await expect(entry.locator('.chip')).toHaveCount(2);
  const reader = readerPane(page);
  const finger = await Finger.on(page);
  await finger.carry(await centre(chip(entry, b)), await inBand(reader, 'bottom'));
  await expect(dragName(page)).toHaveText(b);
  await expect(page.locator('.landing')).toBeVisible();
  await finger.up();
  await expect(panes(page)).toHaveCount(3);
  expect((await boxOf(paneWith(page, b))).y).toBeGreaterThan((await boxOf(reader)).y);
});

test('F11: a finger moves a chip along its row, the others slide aside and it keeps its new place', async ({ page }) => {
  const names = await openWords(page, 3);
  const entry = paneWith(page, names[2]);
  await expect(entry.locator('.chip')).toHaveCount(3);
  const finger = await Finger.on(page);
  const from = await centre(chip(entry, names[2]));
  const to = await centre(chip(entry, names[0]));
  await finger.carry(from, { x: to.x - 8, y: from.y });
  await expect(dragName(page)).toHaveCount(0);
  await finger.up();
  await expect.poll(() => chipTexts(entry)).toEqual([names[2], names[0], names[1]]);
  await expect(entry.locator('.chip.front')).toHaveText(names[2]);
});

test('F13: a finger drags the hairline and the panes resize with it, to the smallest size', async ({ page }) => {
  const [first] = await openWords(page, 1);
  const entry = paneWith(page, first);
  const reader = readerPane(page);
  const line = page.locator('.hairline');
  const at = await centre(line);
  const start = (await boxOf(reader)).width;
  const finger = await Finger.on(page);
  await finger.carry(at, { x: at.x + 100, y: at.y });
  await expect.poll(async () => (await boxOf(reader)).width).toBeGreaterThan(start + 90);
  const grid = await boxOf(page.locator('.grid'));
  await finger.moveTo({ x: at.x + 100, y: at.y }, { x: grid.x + grid.width - 2, y: at.y });
  await finger.up();
  const width = (await boxOf(entry)).width;
  expect(width).toBeGreaterThanOrEqual(169.5);
  expect(width).toBeLessThanOrEqual(171);
});

test('F26: a finger carries the strip by an empty part of it to another edge', async ({ page }) => {
  const finger = await Finger.on(page);
  await finger.carry({ x: 22, y: 600 }, { x: 720, y: 40 });
  await expect.poll(async () => (await boxOf(page.locator('.strip'))).width).toBe(1440);
  await finger.up();
  expect(await boxOf(page.locator('.strip'))).toMatchObject({ x: 0, y: 0, width: 1440, height: 44 });
});

test('F21: a finger drags the scroll thumb and the tab follows it to the end', async ({ page }) => {
  const pane = readerPane(page);
  const content = front(pane);
  // the thumb shows while the tab scrolls, and a finger is not a pointer at the edge, so it is made to show by scrolling first
  await content.evaluate((el) => { el.scrollTop = 1; });
  const thumb = pane.locator('.thumb');
  await expect(thumb).toHaveCSS('opacity', '1');
  const bar = await boxOf(thumb);
  const from = { x: bar.x + bar.width / 2, y: bar.y + bar.height / 2 };
  const finger = await Finger.on(page);
  await finger.carry(from, { x: from.x, y: from.y + 100 });
  const far = await content.evaluate((el) => el.scrollHeight - el.clientHeight);
  const stage = await boxOf(pane.locator('.stage'));
  const room = stage.height - bar.height;
  expect(await content.evaluate((el) => el.scrollTop)).toBeCloseTo(1 + (100 * far) / room, -1);
  await finger.moveTo({ x: from.x, y: from.y + 100 }, { x: from.x, y: from.y + 2000 });
  await finger.up();
  expect(await content.evaluate((el) => el.scrollTop)).toBe(far);
});

test('F12: a finger drags a tab in the tab list up and down', async ({ page }) => {
  const names = await openWords(page, 14);
  const entry = paneWith(page, names[13]);
  await entry.locator('.count').click();
  const items = entry.locator('.tab-item');
  await expect(items.first()).toBeVisible();
  const before = await entry.locator('.tab-item-name').allTextContents();
  const tall = await boxOf(items.nth(0));
  const start = await centre(items.nth(4));
  const finger = await Finger.on(page);
  await finger.carry(start, { x: start.x, y: start.y + 2 * tall.height + 6 });
  await finger.up();
  await expect.poll(() => entry.locator('.tab-item-name').allTextContents()).toEqual([
    ...before.slice(0, 4), before[5], before[6], before[4], ...before.slice(7),
  ]);
});

test('F19: a finger drags a closed entry out of the trail list into the grid', async ({ page }) => {
  const words = await openWords(page, 2);
  await page.getByRole('button', { name: `Close ${words[0]}`, exact: true }).click();
  await page.locator('[data-trail-button]').click();
  const row = page.locator('.trail .trail-entry').first();
  await expect(row).toBeVisible();
  const finger = await Finger.on(page);
  await finger.carry(await centre(row), await inBand(readerPane(page), 'left'));
  await expect(dragName(page)).toHaveText(words[0]);
  await finger.up();
  await expect(paneWith(page, words[0])).toHaveCount(1);
});
