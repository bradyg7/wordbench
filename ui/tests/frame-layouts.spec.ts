import { expect, test, type Locator, type Page } from '@playwright/test';

// design/features/frame, ticket S4: the layouts and Send to (items F9, F14). The rules (what each layout and box does, which
// layouts fit, what each place of the picture is named, where the pointer means a box) are tested in ui/unit/workspace.test.ts,
// ui/unit/drop.test.ts, ui/unit/layoutpicture.test.ts and ui/unit/sendplan.test.ts; these only check the screen is wired to
// them with real pointer moves, that the box lit is the box it lands in, and that what is moved is the same element after (the
// reader's text nodes too). The shell is its own page and its test app is made-up words, no scripture. Each test holds at
// desktop and at phone width: three panes in a row, then "halves" (two columns) lands everywhere.

const panes = (page: Page) => page.locator('.pane');
const front = (pane: Locator) => pane.locator('.tab-content.front');
const word = (page: Page, n: number) => page.locator('.reading .w').nth(n);
const readerPane = (page: Page) => panes(page).filter({ has: page.locator('.tab-content[data-app="reader"]') });
const notesPane = (page: Page) => panes(page).filter({ has: page.locator('.tab-content[data-app="notes"]') });
const entryPane = (page: Page) => panes(page).filter({ has: page.locator('.tab-content[data-app="entry"]') });
const layouts = (page: Page) => page.locator('.layouts');
const box = (page: Page, layout: string, n: number) => page.locator(`.layouts i[data-layout="${layout}"][data-box="${n}"]`);
const send = (page: Page) => page.locator('.send');
const sendIcon = (pane: Locator) => pane.locator('[data-send]');

interface Point { x: number; y: number }

declare global {
  interface Window { keptReaderNodes?: Node[]; keptPanes?: Element[]; resized?: string[] }
}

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
const panesKept = (page: Page) => page.evaluate(() => (window.keptPanes ?? []).every((pane) => pane.isConnected));

const boxOf = async (target: Locator) => (await target.boundingBox())!;
const centre = async (target: Locator): Promise<Point> => {
  await target.scrollIntoViewIfNeeded();
  const b = await boxOf(target);
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
/** Presses at a point, and carries the pointer to another in several moves; the button stays down. */
async function carry(page: Page, from: Point, to: Point) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
}
/** The grid's top edge, in the page, at its horizontal middle: inside the 12 px band that shows the layouts. */
const topEdge = async (page: Page): Promise<Point> => {
  const g = await boxOf(page.locator('.grid'));
  return { x: g.x + g.width / 2, y: g.y + 3 };
};
const scrollTo = (tab: Locator, top: number) => tab.evaluate((el, y) => { el.scrollTop = y; return el.scrollTop; }, top);
const scrolled = (tab: Locator) => tab.evaluate((el) => el.scrollTop);
/** One animation frame has passed: only for claims that something did NOT happen, where there is nothing to poll for. */
const afterNextFrame = (page: Page) => page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => done())));
const sizes = async (page: Page) => Promise.all([readerPane(page), entryPane(page), notesPane(page)].map(boxOf));

/** The reader, its entry beside it, and a Notes page beside that: three panes, the Notes pane focused. */
async function three(page: Page) {
  await word(page, 3).click();
  await expect(panes(page)).toHaveCount(2);
  await page.getByRole('button', { name: 'Notes' }).click();
  await expect(panes(page)).toHaveCount(3);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/shell.html');
  await expect(panes(page)).toHaveCount(1);
});

test('a pane held at the grid\'s top edge shows the layouts; the box pointed at lights, the grid shows it, and letting go lands it there', async ({ page }) => {
  await keepReaderNodes(page);
  await three(page);
  await keepPanes(page);
  const notes = notesPane(page);
  const before = await sizes(page);
  await expect(layouts(page)).toHaveCount(0);

  await carry(page, await centre(notes.locator('.grip')), await topEdge(page));
  await expect(layouts(page)).toBeVisible();
  await expect(page.locator('.layouts .lo')).toHaveCount(5);
  await expect(page.locator('.layouts .lo').nth(0)).toHaveAttribute('data-layout', 'halves');
  await expect(page.locator('.layouts i.lit')).toHaveCount(0);
  await expect(page.locator('.drag-name')).toHaveText('Index');
  await expect(front(notes)).toBeHidden();
  expect(await sizes(page)).toEqual(before);

  await page.mouse.move((await centre(box(page, 'halves', 0))).x, (await centre(box(page, 'halves', 0))).y, { steps: 6 });
  await expect(page.locator('.layouts i.lit')).toHaveCount(1);
  await expect(box(page, 'halves', 0)).toHaveClass(/lit/);
  await expect(page.locator('.landing')).toBeVisible();
  // the grid shows the arrangement the box means: the first box of halves is the left column, so the space it will land in is on the left
  const grid = await boxOf(page.locator('.grid'));
  const landing = await boxOf(page.locator('.landing'));
  expect(landing.x + landing.width / 2).toBeLessThan(grid.x + grid.width / 2);

  await page.mouse.up();
  await expect(layouts(page)).toHaveCount(0);
  await expect(page.locator('.landing')).toBeHidden();
  // it lands in the box that was lit: the left column; the other two fill the right column, one above the other
  const [r, e, n] = await sizes(page);
  const middleX = (b: { x: number; width: number }) => b.x + b.width / 2;
  expect(middleX(n)).toBeLessThan(grid.x + grid.width / 2);
  expect(middleX(r)).toBeGreaterThan(grid.x + grid.width / 2);
  expect(middleX(e)).toBeGreaterThan(grid.x + grid.width / 2);
  expect(Math.abs(r.y - e.y)).toBeGreaterThan(100);
  await expect(notes).toHaveClass(/focus/);
  await expect(front(notes)).toBeVisible();
  expect(await panesKept(page)).toBe(true);
  expect(await readerNodesUntouched(page)).toBe(true);
});

test('a tab pulled off its row and held at the top edge lands as a pane of its own in the box pointed at', async ({ page }) => {
  await keepReaderNodes(page);
  await word(page, 3).click();
  await word(page, 8).click();
  const entry = entryPane(page);
  await expect(entry.locator('.chip')).toHaveCount(2);
  const second = entry.locator('.chip.front');
  const label = (await second.textContent()) ?? '';
  const content = await front(entry).elementHandle();
  await keepPanes(page);

  await carry(page, await centre(second.locator('.chip-name')), await topEdge(page));
  await expect(layouts(page)).toBeVisible();
  const target = box(page, 'halves', 1);
  await page.mouse.move((await centre(target)).x, (await centre(target)).y, { steps: 6 });
  await expect(target).toHaveClass(/lit/);
  await page.mouse.up();

  await expect(panes(page)).toHaveCount(3);
  const mine = panes(page).filter({ has: page.locator(`.tab-content[data-place="${label}"]`) });
  await expect(front(mine)).toBeVisible();
  expect(await front(mine).evaluate((el, other) => el === other, content)).toBe(true);
  await expect(mine).toHaveClass(/focus/);
  expect((await boxOf(mine)).x).toBeGreaterThan((await boxOf(readerPane(page))).x);
  expect(await panesKept(page)).toBe(true);
  expect(await readerNodesUntouched(page)).toBe(true);
});

test('over the picture but on no box, or away from the band and the picture, a release changes nothing and the layouts go', async ({ page }) => {
  await three(page);
  const notes = notesPane(page);
  const before = await sizes(page);

  await carry(page, await centre(notes.locator('.grip')), await topEdge(page));
  await expect(layouts(page)).toBeVisible();
  // the picture's own margin: still the layouts, no box, no drop
  const picture = await boxOf(layouts(page));
  await page.mouse.move(picture.x + 2, picture.y + picture.height - 2, { steps: 4 });
  await expect(layouts(page)).toBeVisible();
  await expect(page.locator('.layouts i.lit')).toHaveCount(0);
  await expect(page.locator('.landing')).toBeHidden();
  expect(await sizes(page)).toEqual(before);
  await page.mouse.up();
  await expect(layouts(page)).toHaveCount(0);
  expect(await sizes(page)).toEqual(before);

  await carry(page, await centre(notes.locator('.grip')), await topEdge(page));
  await expect(layouts(page)).toBeVisible();
  const g = await boxOf(page.locator('.grid'));
  await page.mouse.move(g.x + g.width / 2, g.y + g.height - 6, { steps: 8 });
  await expect(layouts(page)).toHaveCount(0);
  await page.mouse.up();
  await expect(page.locator('.drag-name')).toHaveCount(0);
  await expect(panes(page)).toHaveCount(3);
});

test('the layouts open when the pointer comes straight up from the own row of the held pane, where nothing was aimed at before', async ({ page }) => {
  await three(page);
  const notes = notesPane(page);
  const grip = await centre(notes.locator('.grip'));
  const grid = await boxOf(page.locator('.grid'));
  await carry(page, grip, { x: grip.x, y: grid.y + 3 });
  await expect(page.locator('.drag-name')).toHaveCount(1);
  await expect(layouts(page)).toBeVisible();
  await page.mouse.move(grip.x, grid.y + 300, { steps: 8 });
  await expect(layouts(page)).toHaveCount(0);
  await page.mouse.move(grip.x, grid.y + 3, { steps: 8 });
  await expect(layouts(page)).toBeVisible();
  await page.mouse.up();
  await expect(layouts(page)).toHaveCount(0);
});

test('a layout that would leave a pane under the smallest is dimmed and lights nothing', async ({ page }) => {
  await page.setViewportSize({ width: 520, height: 700 });
  await three(page);
  const notes = notesPane(page);
  const before = await sizes(page);

  await carry(page, await centre(notes.locator('.grip')), await topEdge(page));
  await expect(layouts(page)).toBeVisible();
  await expect(page.locator('.layouts .lo[data-layout="wide"]')).toHaveClass(/dim/);
  await expect(page.locator('.layouts .lo[data-layout="halves"]')).not.toHaveClass(/dim/);
  await page.mouse.move((await centre(box(page, 'wide', 0))).x, (await centre(box(page, 'wide', 0))).y, { steps: 6 });
  await expect(page.locator('.layouts i.lit')).toHaveCount(0);
  await expect(page.locator('.landing')).toBeHidden();
  await page.mouse.up();
  expect(await sizes(page)).toEqual(before);
});

test('Send to shows only while there is another pane; its picture opens under the icon with each place named, and a click moves the pane there', async ({ page }) => {
  await keepReaderNodes(page);
  await expect(sendIcon(readerPane(page))).toBeHidden();
  const first = (await word(page, 3).textContent()) ?? '';
  await word(page, 3).click();
  await expect(panes(page)).toHaveCount(2);
  const reader = readerPane(page);
  const entry = entryPane(page);
  await expect(sendIcon(reader)).toBeVisible();
  await expect(sendIcon(entry)).toBeVisible();
  await expect(sendIcon(entry)).toHaveAttribute('aria-label', 'Send to');
  await keepPanes(page);

  await sendIcon(entry).click();
  await expect(send(page)).toBeVisible();
  const zones = send(page).locator('.send-zone');
  await expect(zones).toHaveCount(5);
  await expect(zones.nth(3)).toHaveAttribute('aria-label', 'Below Orrin 1:1');
  await expect(zones.nth(3)).toHaveAttribute('title', 'Below Orrin 1:1');
  await expect(zones.first()).toBeFocused();
  // under its icon, inside the window
  const icon = await boxOf(sendIcon(entry));
  const dialog = await boxOf(send(page));
  const win = page.viewportSize()!;
  expect(dialog.y).toBeGreaterThanOrEqual(icon.y + icon.height);
  expect(dialog.y).toBeLessThan(icon.y + icon.height + 12);
  expect(dialog.x).toBeGreaterThanOrEqual(0);
  expect(dialog.x + dialog.width).toBeLessThanOrEqual(win.width);

  await zones.nth(3).click();
  await expect(send(page)).toHaveCount(0);
  const [r, e] = [await boxOf(reader), await boxOf(entry)];
  expect(e.y).toBeGreaterThan(r.y + r.height - 1);
  await expect(entry).toHaveClass(/focus/);
  await expect(front(entry)).toHaveAttribute('data-place', first);
  await expect(front(entry)).toBeFocused();
  expect(await panesKept(page)).toBe(true);
  expect(await readerNodesUntouched(page)).toBe(true);
});

test('at desktop width every place of Send to is at least 24 by 24 px, with two panes and with three', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await word(page, 3).click();
  await expect(panes(page)).toHaveCount(2);
  const small = async () => {
    const zones = send(page).locator('.send-zone');
    const count = await zones.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      const b = await boxOf(zones.nth(i));
      expect(b.width, `place ${i} wide`).toBeGreaterThanOrEqual(24);
      expect(b.height, `place ${i} high`).toBeGreaterThanOrEqual(24);
    }
  };
  await sendIcon(entryPane(page)).click();
  await small();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Notes' }).click();
  await expect(panes(page)).toHaveCount(3);
  await sendIcon(notesPane(page)).click();
  await expect(send(page).locator('.send-zone')).toHaveCount(10);
  await small();
});

test('Send to closes on Esc, which gives the focus back to the icon, on a click anywhere else, and on its own icon', async ({ page }) => {
  await word(page, 3).click();
  const entry = entryPane(page);
  const icon = sendIcon(entry);
  const before = [await boxOf(readerPane(page)), await boxOf(entry)];

  await icon.click();
  await expect(send(page).locator('.send-zone').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(send(page)).toHaveCount(0);
  await expect(icon).toBeFocused();

  await icon.click();
  await expect(send(page)).toBeVisible();
  await readerPane(page).locator('h2').click();
  await expect(send(page)).toHaveCount(0);

  await icon.click();
  await expect(send(page)).toBeVisible();
  await icon.click();
  await expect(send(page)).toHaveCount(0);
  expect([await boxOf(readerPane(page)), await boxOf(entry)]).toEqual(before);
});

test('Send to puts a pane with all its tabs where the picture said, and the panes not touched keep their nodes', async ({ page }) => {
  // wide enough for Send to to have room in its row (rowplan.ts)
  await page.setViewportSize({ width: 900, height: 700 });
  await keepReaderNodes(page);
  await word(page, 3).click();
  await word(page, 8).click();
  const entry = entryPane(page);
  await expect(entry.locator('.chip')).toHaveCount(2);
  const labels = await entry.locator('.chip').allTextContents();
  const content = await front(entry).elementHandle();
  await keepPanes(page);

  await sendIcon(entry).click();
  await send(page).getByRole('button', { name: 'Above Orrin 1:1' }).click();
  await expect(entry.locator('.chip')).toHaveText(labels);
  expect(await front(entry).evaluate((el, other) => el === other, content)).toBe(true);
  expect((await boxOf(entry)).y).toBeLessThan((await boxOf(readerPane(page))).y);
  await expect(panes(page)).toHaveCount(2);
  expect(await panesKept(page)).toBe(true);
  expect(await readerNodesUntouched(page)).toBe(true);
});

test('Send to names an edge "With" where the pane is too small to split, and a click there joins its tabs', async ({ page }) => {
  await page.setViewportSize({ width: 520, height: 700 });
  await three(page);
  const entry = entryPane(page);
  const entryName = (await front(entry).getAttribute('data-place')) ?? '';
  await sendIcon(notesPane(page)).click();
  const zones = send(page).locator('.send-zone');
  // the Notes pane is not in the picture's way, so the Entry pane would be as wide as the Reader's: half of that is under the smallest
  await expect(send(page).getByRole('button', { name: `Left of ${entryName}` })).toHaveCount(0);
  await expect(send(page).getByRole('button', { name: `With ${entryName}` })).toHaveCount(3);
  await expect(send(page).getByRole('button', { name: `Above ${entryName}` })).toHaveCount(1);
  // the Reader's picture comes first, so the Entry pane's left edge is the sixth place
  await expect(zones.nth(5)).toHaveAttribute('aria-label', `With ${entryName}`);
  await zones.nth(5).click();
  await expect(panes(page)).toHaveCount(2);
  await expect(entry.locator('.chip')).toHaveCount(2);
  await expect(entry.locator('.chip.front')).toHaveText('Index');
  await expect(entry).toHaveClass(/focus/);
});

test('a tab\'s scroll spot survives Send to, and the icon goes when the panes are one again', async ({ page }) => {
  // short, so the text still overflows when the pane is as wide as the window
  await page.setViewportSize({ width: 900, height: 420 });
  await word(page, 3).click();
  const entry = entryPane(page);
  const spot = await scrollTo(front(entry), 120);
  expect(spot).toBe(120);
  await expect(sendIcon(readerPane(page))).toBeVisible();

  await sendIcon(entry).click();
  await send(page).getByRole('button', { name: 'With Orrin 1:1' }).click();
  await expect(panes(page)).toHaveCount(1);
  const only = panes(page);
  await expect(only.locator('.chip')).toHaveCount(2);
  await expect(only.locator('.chip.front')).toHaveText(/./);
  await expect(only.locator('.tab-content.front')).toHaveAttribute('data-app', 'entry');
  expect(await scrolled(front(only))).toBe(spot);
  await expect(only.locator('[data-send]')).toBeHidden();
});

test('Esc while the layouts show puts everything back and closes them', async ({ page }) => {
  await three(page);
  const notes = notesPane(page);
  const before = await sizes(page);

  await carry(page, await centre(notes.locator('.grip')), await topEdge(page));
  const target = box(page, 'halves', 0);
  await page.mouse.move((await centre(target)).x, (await centre(target)).y, { steps: 6 });
  await expect(target).toHaveClass(/lit/);
  await expect(page.locator('.landing')).toBeVisible();
  expect(await sizes(page)).not.toEqual(before);

  await page.keyboard.press('Escape');
  await expect(layouts(page)).toHaveCount(0);
  await expect(page.locator('.drag-name')).toHaveCount(0);
  await expect(page.locator('.landing')).toBeHidden();
  await expect(front(notes)).toBeVisible();
  expect(await sizes(page)).toEqual(before);
  await page.mouse.up();
  expect(await sizes(page)).toEqual(before);
  await expect(panes(page)).toHaveCount(3);
});

test('text reflows once on a layout drop: never while the layouts are held, once after it lands', async ({ page }) => {
  await three(page);
  const notes = notesPane(page);
  const tabs = await Promise.all([readerPane(page), entryPane(page), notes].map(async (pane) => (await front(pane).getAttribute('data-tab')) ?? ''));
  await page.evaluate(() => {
    window.resized = [];
    const watch = new ResizeObserver((entries) => { for (const e of entries) window.resized?.push((e.target as HTMLElement).dataset.tab ?? ''); });
    for (const content of document.querySelectorAll('.tab-content')) watch.observe(content);
  });
  // an observer's first notification is its start; it is over when all three tabs have reported
  await expect.poll(() => page.evaluate(() => window.resized?.length ?? 0)).toBe(3);
  await page.evaluate(() => { window.resized = []; });
  const count = (tab: string) => page.evaluate((id) => (window.resized ?? []).filter((seen) => seen === id).length, tab);

  await carry(page, await centre(notes.locator('.grip')), await topEdge(page));
  const target = box(page, 'halves', 0);
  await page.mouse.move((await centre(target)).x, (await centre(target)).y, { steps: 6 });
  await expect(target).toHaveClass(/lit/);
  await afterNextFrame(page);
  for (const tab of tabs) expect(await count(tab), 'while the layouts are held').toBe(0);
  await page.mouse.up();
  for (const tab of tabs) await expect.poll(() => count(tab), { message: 'after it lands' }).toBe(1);
  await afterNextFrame(page);
  for (const tab of tabs) expect(await count(tab)).toBe(1);
});
