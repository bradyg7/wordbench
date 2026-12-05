import { expect, test, type Locator, type Page } from '@playwright/test';

// design/features/frame, ticket S3: dragging (items F7, F8, F10, F13). The rules (where a drop lands, the smallest pane,
// what resizing may do) are tested in ui/unit/drop.test.ts and ui/unit/workspace.test.ts; these only check the screen is
// wired to them with real pointer drags (mouse down, several moves, up), that the dragged thing is only its name, that the
// moved tab's text is the same element at its own spot, that panes not touched are never redrawn, and that text reflows
// once. Each test holds at desktop and at phone width, where a split may not fit: it drops where a split fits, or expects
// the join where the rule says so. The shell is its own page and its test app is made-up words, no scripture.

const panes = (page: Page) => page.locator('.pane');
const front = (pane: Locator) => pane.locator('.tab-content.front');
const word = (page: Page, n: number) => page.locator('.reading .w').nth(n);
const paneWith = (page: Page, place: string) => panes(page).filter({ has: page.locator(`.tab-content[data-place="${place}"]`) });
const readerPane = (page: Page) => panes(page).filter({ has: page.locator('.tab-content[data-app="reader"]') });
const chip = (pane: Locator, place: string) => pane.getByRole('tab', { name: place });
const dragName = (page: Page) => page.locator('.drag-name');

interface Point { x: number; y: number }

declare global {
  interface Window { keptReaderNodes?: Node[]; keptPanes?: Element[]; resized?: Element[] }
}

/** Keeps every text node of the reader, to show later that the same nodes are still in the page. */
const keepReaderNodes = (page: Page) => page.evaluate(() => {
  const walk = document.createTreeWalker(document.querySelector('.reading')!, NodeFilter.SHOW_TEXT);
  const kept: Node[] = [];
  for (let n = walk.nextNode(); n; n = walk.nextNode()) kept.push(n);
  window.keptReaderNodes = kept;
  return kept.length;
});
const readerNodesUntouched = (page: Page) => page.evaluate(() => {
  const kept = window.keptReaderNodes ?? [];
  const walk = document.createTreeWalker(document.querySelector('.reading')!, NodeFilter.SHOW_TEXT);
  const now: Node[] = [];
  for (let n = walk.nextNode(); n; n = walk.nextNode()) now.push(n);
  return now.length === kept.length && now.every((n, i) => n === kept[i]);
});
const keepPanes = (page: Page) => page.evaluate(() => { window.keptPanes = [...document.querySelectorAll('.pane')]; });
/** Every pane that was there is still there, the same element. */
const panesKept = (page: Page) => page.evaluate(() => (window.keptPanes ?? []).every((pane) => pane.isConnected && document.contains(pane)));

async function openWord(page: Page, n: number): Promise<string> {
  const text = (await word(page, n).textContent()) ?? '';
  await word(page, n).click();
  return text;
}
const scrollTo = (tab: Locator, top: number) => tab.evaluate((el, y) => { el.scrollTop = y; return el.scrollTop; }, top);
const scrolled = (tab: Locator) => tab.evaluate((el) => el.scrollTop);
const centre = async (target: Locator): Promise<Point> => {
  await target.scrollIntoViewIfNeeded();
  const box = (await target.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
const boxOf = async (target: Locator) => (await target.boundingBox())!;

/** Presses at a point, and carries the pointer to another in several moves; the button stays down. */
async function carry(page: Page, from: Point, to: Point) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
}
/** The same element, by identity, still sitting in the page. */
const isSame = (target: Locator, kept: Awaited<ReturnType<Locator['elementHandle']>>) => target.evaluate((el, other) => el === other, kept);

/** A point well inside a pane's body, a quarter of the way in from the named side (clear of the window's own 12 px band). */
async function inBand(pane: Locator, side: 'left' | 'right' | 'top' | 'bottom' | 'middle'): Promise<Point> {
  const b = await boxOf(pane);
  const x = b.x + b.width / 2;
  const y = b.y + 34 + (b.height - 34) / 2;
  if (side === 'left') return { x: b.x + 24, y };
  if (side === 'right') return { x: b.x + b.width - 40, y };
  if (side === 'top') return { x, y: b.y + 34 + 24 };
  if (side === 'bottom') return { x, y: b.y + b.height - 40 };
  return { x, y };
}
/** Two animation frames: whatever the page was going to do about a change has been done. */
const settled = (page: Page) => page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));

test.beforeEach(async ({ page }) => {
  await page.goto('/shell.html');
  await expect(panes(page)).toHaveCount(1);
});

test('a pane picked up by its grip is only its name under the pointer, and lands on another pane\'s edge', async ({ page }) => {
  await keepReaderNodes(page);
  const first = await openWord(page, 3);
  const entry = paneWith(page, first);
  const reader = readerPane(page);
  await expect(panes(page)).toHaveCount(2);
  await keepPanes(page);
  const grip = entry.locator('.grip');
  await expect(grip).toHaveAttribute('title', 'Move pane');
  expect(await grip.evaluate((el) => getComputedStyle(el).cursor)).toBe('grab');
  const before = { entry: await boxOf(entry), reader: await boxOf(reader) };
  expect(before.entry.x).toBeGreaterThan(before.reader.x);

  await carry(page, await centre(grip), await inBand(reader, 'bottom'));
  await expect(dragName(page)).toHaveCount(1);
  await expect(dragName(page)).toHaveText(first);
  await expect(front(entry)).toBeHidden();
  await expect(page.locator('.landing')).toBeVisible();
  // the others made room while it was held: the reader is now the upper part
  expect((await boxOf(reader)).height).toBeLessThan(before.reader.height - 100);
  expect(await boxOf(entry)).toEqual(before.entry);
  await page.mouse.up();

  await expect(dragName(page)).toHaveCount(0);
  await expect(page.locator('.landing')).toBeHidden();
  await expect(front(entry)).toBeVisible();
  const after = { entry: await boxOf(entry), reader: await boxOf(reader) };
  expect(after.entry.y).toBeGreaterThan(after.reader.y + after.reader.height - 1);
  expect(Math.abs(after.entry.width - after.reader.width)).toBeLessThanOrEqual(1);
  await expect(entry).toHaveClass(/focus/);
  expect(await panesKept(page)).toBe(true);
  expect(await readerNodesUntouched(page)).toBe(true);
});

test('Esc puts everything back, and a press that moves less than 4 px is not a drag', async ({ page }) => {
  const first = await openWord(page, 3);
  const entry = paneWith(page, first);
  const reader = readerPane(page);
  const before = { entry: await boxOf(entry), reader: await boxOf(reader) };
  const grip = await centre(entry.locator('.grip'));

  await page.mouse.move(grip.x, grip.y);
  await page.mouse.down();
  await page.mouse.move(grip.x + 2, grip.y + 1, { steps: 2 });
  await expect(dragName(page)).toHaveCount(0);
  await page.mouse.up();

  await carry(page, grip, await inBand(reader, 'bottom'));
  await expect(dragName(page)).toHaveCount(1);
  expect((await boxOf(reader)).height).toBeLessThan(before.reader.height - 100);
  await page.keyboard.press('Escape');
  await expect(dragName(page)).toHaveCount(0);
  await expect(front(entry)).toBeVisible();
  expect(await boxOf(entry)).toEqual(before.entry);
  expect(await boxOf(reader)).toEqual(before.reader);
  await page.mouse.up();
  expect(await boxOf(entry)).toEqual(before.entry);
  await expect(panes(page)).toHaveCount(2);
});

test('a tab pulled off its row lands on an edge as a pane of its own, with the same text at the same spot', async ({ page }) => {
  await keepReaderNodes(page);
  const a = await openWord(page, 3);
  const b = await openWord(page, 8);
  const entry = paneWith(page, b);
  await expect(entry.locator('.chip')).toHaveCount(2);
  const spot = await scrollTo(front(entry), 250);
  expect(spot).toBeGreaterThan(0);
  const content = await front(entry).elementHandle();
  await keepPanes(page);
  const reader = readerPane(page);

  const grabbed = await centre(chip(entry, b));
  await carry(page, grabbed, await inBand(reader, 'bottom'));
  await expect(dragName(page)).toHaveText(b);
  await expect(chip(entry, b)).toBeHidden();
  await expect(page.locator('.landing')).toBeVisible();
  await page.mouse.up();

  await expect(panes(page)).toHaveCount(3);
  const mine = paneWith(page, b);
  await expect(front(mine)).toBeVisible();
  expect(await isSame(front(mine), content)).toBe(true);
  expect(await scrolled(front(mine))).toBe(spot);
  expect((await boxOf(mine)).y).toBeGreaterThan((await boxOf(reader)).y);
  await expect(mine).toHaveClass(/focus/);
  await expect(paneWith(page, a)).toHaveCount(1);
  await expect(front(paneWith(page, a))).toHaveAttribute('data-place', a);
  expect(await panesKept(page)).toBe(true);
  expect(await readerNodesUntouched(page)).toBe(true);
});

test('a tab pulled off its row lands on another pane\'s body, and between the chips of its row', async ({ page }) => {
  await keepReaderNodes(page);
  const a = await openWord(page, 3);
  const b = await openWord(page, 8);
  const c = await openWord(page, 12);
  const entry = paneWith(page, a);
  const reader = readerPane(page);
  await keepPanes(page);

  // the body's middle joins at the end, in front, at its spot
  await chip(entry, b).click();
  const spotB = await scrollTo(front(entry), 220);
  const contentB = await front(entry).elementHandle();
  await carry(page, await centre(chip(entry, b)), await inBand(reader, 'middle'));
  await expect(page.locator('.landing')).toBeHidden();
  await expect(reader.locator('.chip-gap')).toHaveCount(1);
  await page.mouse.up();
  await expect(reader.locator('.chip-gap')).toHaveCount(0);
  await expect(reader.locator('.chip')).toHaveCount(2);
  await expect(reader.locator('.chip.front')).toHaveText(b);
  expect(await isSame(front(reader), contentB)).toBe(true);
  expect(await scrolled(front(reader))).toBe(spotB);
  await expect(reader).toHaveClass(/focus/);
  await expect(panes(page)).toHaveCount(2);

  // between the chips: the gap shows while held, and it lands between them
  const readerChips = reader.locator('.chip');
  const first = await boxOf(readerChips.nth(0));
  const between = { x: first.x + first.width * 0.75, y: first.y + first.height / 2 };
  await chip(entry, c).click();
  const contentC = await front(entry).elementHandle();
  await carry(page, await centre(chip(entry, c)), between);
  await expect(reader.locator('.chip-gap')).toHaveCount(1);
  await page.mouse.up();
  await expect(reader.locator('.chip-gap')).toHaveCount(0);
  await expect(reader.locator('.chip')).toHaveText(['Orrin 1:1', c, b]);
  await expect(reader.locator('.chip.front')).toHaveText(c);
  expect(await isSame(front(reader), contentC)).toBe(true);
  await expect(entry.locator('.chip')).toHaveCount(0);
  await expect(front(entry)).toHaveAttribute('data-place', a);
  expect(await panesKept(page)).toBe(true);
  expect(await readerNodesUntouched(page)).toBe(true);
});

test('a hairline resizes the panes with the pointer, lights on hover, and stops at the smallest pane', async ({ page }) => {
  await keepReaderNodes(page);
  const first = await openWord(page, 3);
  const entry = paneWith(page, first);
  const reader = readerPane(page);
  const line = page.locator('.hairline');
  await expect(line).toHaveCount(1);
  expect(await line.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
  const at = await centre(line);
  await page.mouse.move(at.x, at.y);
  expect(await line.evaluate((el) => getComputedStyle(el).cursor)).toBe('col-resize');
  await expect.poll(() => line.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)');
  const strip = await boxOf(line);
  expect(strip.width).toBeGreaterThanOrEqual(8);
  expect(strip.width).toBeLessThanOrEqual(10);
  const widths = async () => ({ reader: (await boxOf(reader)).width, entry: (await boxOf(entry)).width });
  const start = await widths();

  await page.mouse.down();
  await page.mouse.move(at.x + 3, at.y, { steps: 3 });
  const moved = await widths();
  expect(moved.reader).toBeGreaterThan(start.reader);
  expect(Math.abs(moved.reader + moved.entry - (start.reader + start.entry))).toBeLessThanOrEqual(0.5);
  const grid = await boxOf(page.locator('.grid'));
  await page.mouse.move(grid.x + grid.width - 2, at.y, { steps: 8 });
  await page.mouse.up();
  const right = await widths();
  expect(right.entry).toBeGreaterThanOrEqual(169.5);
  expect(right.entry).toBeLessThanOrEqual(171);
  expect(right.reader).toBeGreaterThan(start.reader - 1);

  const now = await centre(line);
  await page.mouse.move(now.x, now.y);
  await page.mouse.down();
  await page.mouse.move(grid.x + 2, now.y, { steps: 8 });
  await page.mouse.up();
  const left = await widths();
  expect(left.reader).toBeGreaterThanOrEqual(169.5);
  expect(left.reader).toBeLessThanOrEqual(171);
  expect(await readerNodesUntouched(page)).toBe(true);
});

test('a drop on the edge of a pane too small to split joins its tabs, with a space among its chips while held', async ({ page }) => {
  const a = await openWord(page, 3);
  const b = await openWord(page, 8);
  const entry = paneWith(page, a);
  const reader = readerPane(page);
  // b goes to the reader's pane, then the line is pulled until the entry pane is as small as it may be
  await carry(page, await centre(chip(entry, b)), await inBand(reader, 'middle'));
  await page.mouse.up();
  await expect(reader.locator('.chip')).toHaveCount(2);
  const line = page.locator('.hairline');
  const at = await centre(line);
  const grid = await boxOf(page.locator('.grid'));
  await carry(page, at, { x: grid.x + grid.width - 2, y: at.y });
  await page.mouse.up();
  const small = await boxOf(entry);
  expect(small.width).toBeLessThanOrEqual(171);
  await keepPanes(page);

  // a split of this pane would leave parts under 170 px wide, so its left edge joins its tabs instead
  const content = await front(reader).elementHandle();
  await carry(page, await centre(chip(reader, b)), await inBand(entry, 'left'));
  await expect(reader.locator('.chip:not(.lifted)')).toHaveCount(1);
  await expect(entry.locator('.chip-gap')).toHaveCount(1);
  await expect(page.locator('.landing')).toBeHidden();
  await page.mouse.up();
  await expect(panes(page)).toHaveCount(2);
  await expect(entry.locator('.chip-gap')).toHaveCount(0);
  await expect(entry.locator('.chip')).toHaveText([a, b]);
  await expect(entry.locator('.chip.front')).toHaveText(b);
  expect(await isSame(front(entry), content)).toBe(true);
  expect(await panesKept(page)).toBe(true);
});

test('text reflows once per move: not while a pane or a hairline is held, at most once on letting go', async ({ page }) => {
  const first = await openWord(page, 3);
  const entry = paneWith(page, first);
  const reader = readerPane(page);
  await page.evaluate(() => {
    window.resized = [];
    const watch = new ResizeObserver((entries) => { for (const e of entries) window.resized?.push(e.target); });
    for (const content of document.querySelectorAll('.tab-content')) watch.observe(content);
  });
  await settled(page);
  const forget = () => page.evaluate(() => { window.resized = []; });
  /** How many times the text was resized: in all, and the most for any one tab's text. */
  const count = () => page.evaluate(() => {
    const seen = window.resized ?? [];
    return { all: seen.length, most: Math.max(0, ...seen.map((el) => seen.filter((other) => other === el).length)) };
  });
  const widthOfReader = async () => (await boxOf(front(reader))).width;
  const readerWidth = await widthOfReader();

  // a pane moved to the reader's bottom: its width changes when it lands
  await forget();
  await carry(page, await centre(entry.locator('.grip')), await inBand(reader, 'bottom'));
  await settled(page);
  expect((await count()).all, 'while the pane is held').toBe(0);
  expect(await widthOfReader(), 'the text keeps the width it had').toBe(readerWidth);
  await page.mouse.up();
  await settled(page);
  expect((await count()).most, 'on letting go').toBeLessThanOrEqual(1);
  const landed = await count();
  await settled(page);
  expect(await count()).toEqual(landed);
  expect(await widthOfReader()).not.toBe(readerWidth);

  // the same for a hairline: the panes are stacked now, so the line runs across and moves up and down
  const line = page.locator('.hairline');
  const at = await centre(line);
  await forget();
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x, at.y - 60, { steps: 6 });
  await settled(page);
  expect((await count()).all, 'while the line is held').toBe(0);
  await page.mouse.up();
  await settled(page);
  expect((await count()).most, 'on letting go').toBeLessThanOrEqual(1);
});
