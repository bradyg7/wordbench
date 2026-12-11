import { expect, test, type Locator, type Page } from '@playwright/test';

// design/features/frame, ticket S7: the trail (items F18, F19, F20). The rules (the closed list, reopening a given entry, a
// closed entry's move, the new tab of a list item, the trail as a tab, where Send to's picture sits beside the list) are
// tested in ui/unit/workspace.test.ts and ui/unit/sendbeside.test.ts; these only check the screen is wired to them: the strip's
// button and the list beside it, one test for each way to reopen (a click, Send to, a drag), the trail as a tab, one "Go to"
// item dragged in, and that the panes not touched are never redrawn. The shell is its own page and its test app is made-up
// words, no scripture.

const panes = (page: Page) => page.locator('.pane');
const front = (pane: Locator) => pane.locator('.tab-content.front');
const word = (page: Page, n: number) => page.locator('.reading .w').nth(n);
const paneWith = (page: Page, place: string) => panes(page).filter({ has: page.locator(`.tab-content[data-place="${place}"]`) });
const readerPane = (page: Page) => panes(page).filter({ has: page.locator('.tab-content[data-app="reader"]') });
const entryPane = (page: Page) => panes(page).filter({ has: page.locator('.tab-content[data-app="entry"]') });
const trailButton = (page: Page) => page.locator('[data-trail-button]');
const list = (page: Page) => page.locator('.trail');
const entries = (scope: Locator) => scope.locator('.trail-entry');
const names = (scope: Locator) => scope.locator('.trail-entry .trail-name').allTextContents();
const send = (page: Page) => page.locator('.send');
const dragName = (page: Page) => page.locator('.drag-name');
const chipNames = (pane: Locator) => pane.getByRole('tab').allTextContents();
const closeChip = (page: Page, label: string) => page.getByRole('button', { name: `Close ${label}`, exact: true }).click();

interface Point { x: number; y: number }

declare global {
  interface Window { keptReaderNodes?: Node[]; mutations?: number; watcher?: MutationObserver }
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
/** Counts every change made inside a pane (attributes, children, text) from now on. */
const watch = (pane: Locator) => pane.evaluate((el) => {
  window.mutations = 0;
  window.watcher = new MutationObserver((records) => { window.mutations = (window.mutations ?? 0) + records.length; });
  window.watcher.observe(el, { attributes: true, childList: true, subtree: true, characterData: true });
});
const mutations = (page: Page) => page.evaluate(() => (window.watcher?.takeRecords().length ?? 0) + (window.mutations ?? 0));
const boxOf = async (target: Locator) => (await target.boundingBox())!;
const centre = async (target: Locator): Promise<Point> => {
  const box = await boxOf(target);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
/** A point well inside a pane's body, 24 px from the named side (clear of the window's own band). */
async function inBand(pane: Locator, side: 'left' | 'right'): Promise<Point> {
  const b = await boxOf(pane);
  return { x: side === 'left' ? b.x + 24 : b.x + b.width - 40, y: b.y + 34 + (b.height - 34) / 2 };
}
/** Presses at a point, and carries the pointer to another in several moves; the button stays down. */
async function carry(page: Page, from: Point, to: Point) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
}

/** Opens n different words of the reader, each as a tab of the pane beside it; their names, in the order they opened. */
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
  const opened: string[] = [];
  for (const i of picks) {
    opened.push((await word(page, i).textContent()) ?? '');
    await word(page, i).click();
  }
  return opened;
}

/** The reader and an entry pane of three tabs, the first two closed (the second newest): the trail lists [second, first]. */
async function withTrail(page: Page): Promise<string[]> {
  const words = await openWords(page, 3);
  await closeChip(page, words[0]);
  await closeChip(page, words[1]);
  await expect(chipNames(entryPane(page))).resolves.toEqual([]);
  return words;
}

test.beforeEach(async ({ page }) => {
  await page.goto('/shell.html?test');
  await expect(panes(page)).toHaveCount(1);
});

test('the Trail button opens the list beside the strip, newest first, and says Nothing closed yet when nothing was closed (F18)', async ({ page }) => {
  const button = trailButton(page);
  await expect(button).toHaveAttribute('aria-label', 'Trail');
  await expect(button).toHaveAttribute('title', 'Trail');
  await button.click();
  await expect(list(page)).toBeVisible();
  await expect(list(page)).toContainText('Nothing closed yet');
  const strip = await boxOf(page.locator('.strip'));
  const grid = await boxOf(page.locator('.grid'));
  const box = await boxOf(list(page));
  expect(box.x).toBe(strip.x + strip.width);
  expect(box.y).toBe(grid.y);
  expect(box.width).toBe(280);
  await button.click();
  await expect(list(page)).toBeHidden();
  // the trail is not an app with places: a right-click on it opens no menu
  await button.click({ button: 'right' });
  await expect(page.locator('.menu')).toHaveCount(0);

  const words = await withTrail(page);
  await button.click();
  expect(await names(list(page))).toEqual([words[1], words[0]]);
  for (const row of await entries(list(page)).all()) expect((await boxOf(row)).height).toBeGreaterThanOrEqual(24);
  await expect(list(page).locator('.trail-send').first()).toBeVisible();
  await expect(list(page).locator('.trail-open').first()).toHaveAttribute('title', words[1]);
  await expect(list(page).locator('.trail-open').first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(list(page).locator('.trail-open').nth(1)).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(list(page).locator('.trail-open').first()).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(list(page).locator('.trail-open').nth(1)).toBeFocused();
  await page.keyboard.press('Home');
  await expect(list(page).locator('.trail-open').first()).toBeFocused();
  await page.keyboard.press('End');
  await expect(list(page).locator('.trail-open').nth(1)).toBeFocused();
  // the list changes while it is open: Ctrl+Shift+T takes the newest entry, and the focus stays in the list
  await page.keyboard.press('ControlOrMeta+Shift+T');
  await expect.poll(() => names(list(page))).toEqual([words[0]]);
  await expect(list(page).locator('.trail-open').first()).toBeFocused();
  await expect(paneWith(page, words[1])).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(list(page)).toBeHidden();
  await expect(button).toBeFocused();
  await button.click();
  await expect(list(page)).toBeVisible();
  await word(page, 5).hover();
  await page.locator('.reading').click({ position: { x: 20, y: 400 } });
  await expect(list(page)).toBeHidden();
});

test('a click on an entry reopens that tab where it was, not only the newest, and the list closes; the panes not touched are not redrawn (F18)', async ({ page }) => {
  expect(await keepReaderNodes(page)).toBeGreaterThan(100);
  const words = await withTrail(page);
  const reader = readerPane(page);
  await watch(reader);
  await trailButton(page).click();
  // the older entry, the second one in the list
  await entries(list(page)).nth(1).locator('.trail-open').click();
  await expect(list(page)).toBeHidden();
  const where = paneWith(page, words[0]);
  await expect(panes(page)).toHaveCount(2);
  await expect.poll(() => chipNames(where)).toEqual([words[0], words[2]]);
  await expect(front(where)).toHaveAttribute('data-place', words[0]);
  await expect(front(where)).toBeFocused();
  await trailButton(page).click();
  expect(await names(list(page))).toEqual([words[1]]);
  await page.keyboard.press('Escape');
  expect(await mutations(page), 'the reader\'s pane was never touched').toBe(0);
  expect(await readerNodesUntouched(page)).toBe(true);
  // Ctrl+Shift+T still takes the newest entry
  await page.keyboard.press('ControlOrMeta+Shift+T');
  await expect.poll(() => chipNames(where)).toEqual([words[1], words[0], words[2]]);
});

test('Send to beside the list: the picture opens to its right level with the entry, the list stays until a place is picked, and Esc closes the picture first (F18)', async ({ page }) => {
  expect(await keepReaderNodes(page)).toBeGreaterThan(100);
  const words = await withTrail(page);
  await trailButton(page).click();
  const row = entries(list(page)).first();
  const icon = row.locator('.trail-send');
  await expect(icon).toBeVisible();
  await icon.click();
  await expect(send(page)).toBeVisible();
  const picture = await boxOf(send(page));
  const box = await boxOf(list(page));
  const level = await boxOf(row);
  expect(picture.x).toBeCloseTo(box.x + box.width + 4, 0);
  expect(picture.y).toBeCloseTo(level.y, 0);
  // every pane is a target, none is the entry's own: 5 places in each of the 2 panes
  await expect(send(page).locator('.send-zone')).toHaveCount(10);
  await expect(send(page).locator('.send-pane.me')).toHaveCount(0);
  await expect(list(page)).toBeVisible();
  await expect(send(page).locator('.send-zone').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(send(page)).toBeHidden();
  await expect(list(page)).toBeVisible();
  await expect(icon).toBeFocused();
  await icon.click();
  await send(page).getByRole('button', { name: 'Below Orrin 1:1' }).click();
  await expect(send(page)).toBeHidden();
  await expect(list(page)).toBeHidden();
  const reopened = paneWith(page, words[1]);
  await expect(panes(page)).toHaveCount(3);
  const under = await boxOf(reopened);
  const above = await boxOf(readerPane(page));
  expect(under.x).toBe(above.x);
  expect(under.y).toBeGreaterThan(above.y + above.height - 1);
  await expect(front(reopened)).toBeFocused();
  expect(await readerNodesUntouched(page)).toBe(true);
  // a second Esc is what closes a list; the picture was the first
  await trailButton(page).click();
  await entries(list(page)).first().locator('.trail-send').click();
  await page.keyboard.press('Escape');
  await expect(list(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(list(page)).toBeHidden();
});

test('dragging an entry fades the list, shows its name under the pointer, and a drop lands it there; Esc and a drop on nothing change nothing (F18)', async ({ page }) => {
  expect(await keepReaderNodes(page)).toBeGreaterThan(100);
  const words = await withTrail(page);
  const reader = readerPane(page);
  await trailButton(page).click();
  const row = entries(list(page)).first();
  const target = await inBand(reader, 'right');

  // Esc puts everything back: the entry stays in the list, which is shown again
  await carry(page, await centre(row), target);
  await expect(dragName(page)).toHaveText(words[1]);
  await expect(list(page)).toHaveCSS('pointer-events', 'none');
  await expect.poll(() => list(page).evaluate((el) => Number(getComputedStyle(el).opacity))).toBeLessThan(1);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(dragName(page)).toHaveCount(0);
  await expect(list(page)).toHaveCSS('pointer-events', 'auto');
  await expect(list(page)).toHaveCSS('opacity', '1');
  expect(await names(list(page))).toEqual([words[1], words[0]]);
  await expect(panes(page)).toHaveCount(2);

  // letting go where there is no drop (over the strip) changes nothing either
  await carry(page, await centre(row), { x: 20, y: 300 });
  await page.mouse.up();
  await expect(list(page)).toHaveCSS('opacity', '1');
  expect(await names(list(page))).toEqual([words[1], words[0]]);
  await expect(panes(page)).toHaveCount(2);

  // a drop on a pane's edge makes the tab there, and the list closes
  await carry(page, await centre(row), target);
  await page.mouse.up();
  await expect(list(page)).toBeHidden();
  await expect(panes(page)).toHaveCount(3);
  const made = paneWith(page, words[1]);
  await expect(front(made)).toBeFocused();
  // right of the reader's pane and left of the entry pane: the reader's right edge split
  const xs = [await boxOf(readerPane(page)), await boxOf(made), await boxOf(entryPane(page).filter({ hasNot: page.locator(`.tab-content[data-place="${words[1]}"]`) }))].map((b) => b.x);
  expect(xs[0]).toBeLessThan(xs[1]);
  expect(xs[1]).toBeLessThan(xs[2]);
  expect(await readerNodesUntouched(page)).toBe(true);
  await trailButton(page).click();
  expect(await names(list(page))).toEqual([words[0]]);
});

test('Send to from the list works with one pane: the picture shows and the five places of that pane are the targets (F18)', async ({ page }) => {
  const [name] = await openWords(page, 1);
  await entryPane(page).locator('[data-close-pane]').click();
  await expect(panes(page)).toHaveCount(1);
  await trailButton(page).click();
  expect(await names(list(page))).toEqual([name]);
  await list(page).locator('.trail-send').click();
  await expect(send(page)).toBeVisible();
  await expect(send(page).locator('.send-zone')).toHaveCount(5);
  // the window drawing again (a resize) does not close an entry's picture for want of a second pane
  await page.setViewportSize({ width: 1300, height: 880 });
  await expect(send(page)).toBeVisible();
  await send(page).getByRole('button', { name: 'Right of Orrin 1:1' }).click();
  await expect(panes(page)).toHaveCount(2);
  await expect(paneWith(page, name)).toHaveCount(1);
  await expect(list(page)).toBeHidden();
});

test('a drag from the list ends full screen when it starts, so every pane is in reach (F18)', async ({ page }) => {
  const words = await withTrail(page);
  await openWords(page, 1);
  await expect(panes(page)).toHaveCount(2);
  await entryPane(page).locator('[data-full]').click();
  await expect(page.locator('.grid')).toHaveClass(/full/);
  await trailButton(page).click();
  await carry(page, await centre(entries(list(page)).first()), { x: 700, y: 500 });
  await expect(page.locator('.grid')).not.toHaveClass(/full/);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(page.locator('.grid')).not.toHaveClass(/full/);
  expect(await names(list(page))).toEqual([words[1], words[0]]);
});

test('the list\'s tab icon opens the trail as a tab after the focused pane\'s front tab, which acts as the list: a click reopens and the tab stays, Send to opens beside it, an entry drags in (F19)', async ({ page }) => {
  expect(await keepReaderNodes(page)).toBeGreaterThan(100);
  const words = await withTrail(page);
  const reader = readerPane(page);
  const where = panes(page).filter({ has: page.locator('.tab-content[data-app="trail"]') });
  await trailButton(page).click();
  const asTab = list(page).locator('.trail-astab');
  await expect(asTab).toHaveAttribute('title', 'Open as a tab');
  await expect(asTab).toHaveAttribute('aria-label', 'Open as a tab');
  await asTab.click();
  await expect(list(page)).toBeHidden();
  await expect.poll(() => chipNames(where)).toEqual([words[2], 'Trail']);
  const tab = where.locator('.tab-content[data-app="trail"]');
  await expect(front(where)).toHaveAttribute('data-app', 'trail');
  await expect(tab).toBeFocused();
  expect(await names(tab)).toEqual([words[1], words[0]]);
  await page.keyboard.press('ArrowDown');
  await expect(tab.locator('.trail-open').first()).toBeFocused();
  // no places: no ← →
  await expect(where.locator('[data-step]:visible')).toHaveCount(0);

  // a click reopens, the tab stays, and the tab lists what is left
  await tab.locator('.trail-open').nth(1).click();
  await expect.poll(() => chipNames(where)).toEqual([words[0], words[2], 'Trail']);
  await expect(tab).toHaveCount(1);
  expect(await names(tab)).toEqual([words[1]]);
  await page.getByRole('tab', { name: 'Trail' }).click();
  await expect(tab).toBeVisible();

  // Send to opens beside the tab: its pane is the rightmost, so on its left, level with the entry
  await tab.locator('.trail-send').first().click();
  await expect(send(page)).toBeVisible();
  const picture = await boxOf(send(page));
  const pane = await boxOf(where);
  const level = await boxOf(tab.locator('.trail-entry').first());
  expect(picture.x + picture.width).toBeCloseTo(pane.x - 4, 0);
  expect(picture.y).toBeCloseTo(level.y, 0);
  await send(page).getByRole('button', { name: 'Above Orrin 1:1' }).click();
  await expect(send(page)).toBeHidden();
  await expect(panes(page)).toHaveCount(3);
  await expect(tab).toBeVisible();
  expect(await names(tab)).toEqual([]);
  await expect(tab).toContainText('Nothing closed yet');

  // closed again, the trail tab is brought forward where it is when asked for twice
  await closeChip(page, words[0]);
  await page.getByRole('tab', { name: words[2] }).click();
  await expect(tab).toBeHidden();
  const before = await chipNames(where);
  await trailButton(page).click();
  await list(page).locator('.trail-astab').click();
  await expect(tab).toBeVisible();
  expect(await chipNames(where)).toEqual(before);
  await expect(panes(page)).toHaveCount(3);

  // an entry drags out of the tab into the grid
  await carry(page, await centre(tab.locator('.trail-entry').first()), await inBand(reader, 'left'));
  await expect(dragName(page)).toHaveText(words[0]);
  await page.mouse.up();
  await expect(panes(page)).toHaveCount(4);
  await expect(paneWith(page, words[0])).toHaveCount(1);
  await expect(panes(page)).toHaveCount(4);
  expect(await names(tab)).toEqual([]);
  expect(await readerNodesUntouched(page)).toBe(true);
});

test('a Go to item still goes in place on a click, and dragged into the grid it opens there as a new tab at the top, with ↖ to its tab; Esc and a drop on nothing change nothing (F20)', async ({ page }) => {
  expect(await keepReaderNodes(page)).toBeGreaterThan(100);
  await openWords(page, 1);
  const reader = readerPane(page);
  const readerFront = page.locator('.tab-content[data-tab="1"]');
  const item = readerFront.locator('.goto a[data-go="Tavish 2:1"]');
  await readerFront.evaluate((el) => { el.scrollTop = 300; });
  await expect.poll(() => readerFront.evaluate((el) => el.scrollTop)).toBeGreaterThan(200);
  await page.locator('.strip').hover();
  const target = await inBand(reader, 'right');

  // Esc, and letting go over the strip, change nothing
  await carry(page, await centre(item), target);
  await expect(dragName(page)).toHaveText('Tavish 2:1');
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(panes(page)).toHaveCount(2);
  await expect(readerFront).toHaveAttribute('data-place', 'Orrin 1:1');
  await carry(page, await centre(item), { x: 20, y: 300 });
  await page.mouse.up();
  await expect(panes(page)).toHaveCount(2);
  await expect(readerFront).toHaveAttribute('data-place', 'Orrin 1:1');

  // a drop on a pane's edge opens it there
  await carry(page, await centre(item), target);
  await page.mouse.up();
  await expect(panes(page)).toHaveCount(3);
  const made = paneWith(page, 'Tavish 2:1');
  await expect(front(made)).toHaveAttribute('data-app', 'reader');
  expect(await front(made).evaluate((el) => el.scrollTop)).toBe(0);
  await expect(made).toHaveClass(/focus/);
  const cameFrom = made.locator('[data-back]');
  await expect(cameFrom).toBeVisible();
  await expect(cameFrom).toHaveAttribute('aria-label', 'Came from Orrin 1:1');
  await expect(readerFront).toHaveAttribute('data-place', 'Orrin 1:1');
  expect(await readerNodesUntouched(page)).toBe(true);

  // a click still goes there in place
  await readerFront.locator('.goto a[data-go="Elmar 3:4"]').click();
  await expect(readerFront).toHaveAttribute('data-place', 'Elmar 3:4');
  await expect(panes(page)).toHaveCount(3);
});

test('a Go to drag from a full-screen tab ends full screen when it starts (F20)', async ({ page }) => {
  await openWords(page, 1);
  const where = entryPane(page);
  await where.locator('[data-full]').click();
  await expect(page.locator('.grid')).toHaveClass(/full/);
  await carry(page, await centre(front(where).locator('.goto a[data-go="dorlu"]')), { x: 600, y: 500 });
  await expect(page.locator('.grid')).not.toHaveClass(/full/);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(panes(page)).toHaveCount(2);
});

// ---- the lead's review fixes for S7 (2026-12-08) ----

/**
 * A click made in the page, with no pointer press before it. A real press anywhere outside the list closes it (by design), so a
 * tab that closes while the list is open is closed this way: it is the only way the list can change under an open list.
 */
const clickInPage = (target: Locator) => target.evaluate((el) => (el as HTMLElement).click());
const closeChipInPage = (page: Page, label: string) => clickInPage(page.getByRole('button', { name: `Close ${label}`, exact: true }));
const sendZone = (page: Page, name: string) => send(page).getByRole('button', { name });
const full = (page: Page) => page.locator('.grid');

test('Ctrl+Enter with the list open closes it first, then starts full screen, and does not press the entry that has the focus (F18, S6)', async ({ page }) => {
  const words = await withTrail(page);
  await trailButton(page).click();
  await expect(entries(list(page)).first().locator('.trail-open')).toBeFocused();
  await page.keyboard.press('ControlOrMeta+Enter');
  await expect(list(page)).toBeHidden();
  await expect(full(page)).toHaveClass(/full/);
  await trailButton(page).click();
  expect(await names(list(page)), 'Enter did not reopen the entry').toEqual([words[1], words[0]]);

  // with Send to's picture open beside the list: the picture and the list both close, and full screen ends (one press, one toggle)
  await entries(list(page)).first().locator('.trail-send').click();
  await expect(send(page)).toBeVisible();
  await page.keyboard.press('ControlOrMeta+Enter');
  await expect(send(page)).toBeHidden();
  await expect(list(page)).toBeHidden();
  await expect(full(page)).not.toHaveClass(/full/);
});

test('Ctrl+Enter with a strip menu open closes the menu, does not press its New one, and then toggles full screen (S6)', async ({ page }) => {
  await openWords(page, 1);
  await page.locator('.strip [data-app="reader"]').click({ button: 'right' });
  await expect(page.locator('.menu')).toBeVisible();
  await page.keyboard.press('ControlOrMeta+Enter');
  await expect(page.locator('.menu')).toHaveCount(0);
  await expect(page.locator('.tab-content')).toHaveCount(2);
  await expect(full(page)).toHaveClass(/full/);
});

test('the list changes while it is open: a tab that closes appears at the top, in place of the empty note (F18)', async ({ page }) => {
  const words = await openWords(page, 2);
  await trailButton(page).click();
  await expect(list(page)).toContainText('Nothing closed yet');
  await closeChipInPage(page, words[0]);
  await expect.poll(() => names(list(page))).toEqual([words[0]]);
  await expect(list(page)).not.toContainText('Nothing closed yet');
  await entryPane(page).locator('[data-close-pane]').evaluate((el) => (el as HTMLElement).click());
  await expect.poll(() => names(list(page))).toEqual([words[1], words[0]]);
});

test('the list is at most the grid\'s height and scrolls inside, its head staying put (F18)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 400 });
  const words = await openWords(page, 16);
  for (const word of words.slice(0, 15)) await closeChip(page, word);
  await trailButton(page).click();
  await expect(entries(list(page))).toHaveCount(15);
  const grid = await boxOf(page.locator('.grid'));
  expect(grid.height).toBe(400);
  const box = await boxOf(list(page));
  expect(box.height, 'as tall as the grid and no more').toBe(400);
  expect(box.width).toBe(280);
  const body = list(page).locator('.trail-entries');
  const sizes = await body.evaluate((el) => ({ scroll: el.scrollHeight, shown: el.clientHeight }));
  expect(sizes.scroll).toBeGreaterThan(sizes.shown);
  expect(sizes.shown).toBe(400 - 34 - 1);
  const head = await boxOf(list(page).locator('.trail-head'));
  await body.hover();
  await page.mouse.wheel(0, 200);
  await expect.poll(() => body.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  expect((await boxOf(list(page).locator('.trail-head'))).y).toBe(head.y);
  expect((await boxOf(list(page))).height).toBe(400);
});

test('Tab reaches each entry\'s Send-to icon, between one entry and the next (F18)', async ({ page }) => {
  await withTrail(page);
  await trailButton(page).click();
  const rows = entries(list(page));
  await expect(rows.first().locator('.trail-open')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(rows.first().locator('.trail-send')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(rows.nth(1).locator('.trail-open')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(rows.nth(1).locator('.trail-send')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(send(page)).toBeVisible();
});

test('a redraw while the list is open keeps the focus on the same entry, on its row or its Send icon; if it is gone, on the newest (F18)', async ({ page }) => {
  const words = await openWords(page, 5);
  await closeChip(page, words[0]);
  await closeChip(page, words[1]);
  await trailButton(page).click();
  const rows = entries(list(page));
  await page.keyboard.press('ArrowDown');
  await expect(rows.nth(1).locator('.trail-open')).toBeFocused();
  await closeChipInPage(page, words[4]);
  await expect.poll(() => names(list(page))).toEqual([words[4], words[1], words[0]]);
  await expect(rows.nth(2).locator('.trail-open'), 'the same entry, now third').toBeFocused();
  await page.keyboard.press('Tab');
  await expect(rows.nth(2).locator('.trail-send')).toBeFocused();
  await closeChipInPage(page, words[3]);
  await expect.poll(() => names(list(page))).toEqual([words[3], words[4], words[1], words[0]]);
  await expect(rows.nth(3).locator('.trail-send'), 'the same icon, now fourth').toBeFocused();
  // the entry that has the focus is reopened (and so gone from the list): the focus goes to the newest
  await page.keyboard.press('Home');
  await expect(rows.first().locator('.trail-open')).toBeFocused();
  await page.keyboard.press('ControlOrMeta+Shift+T');
  await expect.poll(() => names(list(page))).toEqual([words[4], words[1], words[0]]);
  await expect(rows.first().locator('.trail-open')).toBeFocused();
});

test('Send to across a redraw: the picture stays with its entry and Esc returns the focus to that entry\'s new icon; if the entry is gone, the picture closes (F18)', async ({ page }) => {
  const words = await openWords(page, 4);
  await closeChip(page, words[0]);
  await closeChip(page, words[1]);
  await trailButton(page).click();
  await entries(list(page)).first().locator('.trail-send').click();
  await expect(send(page)).toBeVisible();
  await closeChipInPage(page, words[3]);
  await expect.poll(() => names(list(page))).toEqual([words[3], words[1], words[0]]);
  await expect(send(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(send(page)).toBeHidden();
  await expect(list(page)).toBeVisible();
  await expect(entries(list(page)).nth(1).locator('.trail-send'), 'the icon of the rebuilt row').toBeFocused();

  // the entry the picture belongs to is reopened by Ctrl+Shift+T: it is gone, and so is the picture; the list stays
  await entries(list(page)).first().locator('.trail-send').click();
  await expect(send(page)).toBeVisible();
  await page.keyboard.press('ControlOrMeta+Shift+T');
  await expect.poll(() => names(list(page))).toEqual([words[1], words[0]]);
  await expect(send(page)).toBeHidden();
  await expect(list(page)).toBeVisible();
});

test('a Send to pick that cannot land changes nothing: the picture closes, the entry stays listed and its icon has the focus (F18)', async ({ page }) => {
  const words = await openWords(page, 2);
  await closeChip(page, words[0]);
  await trailButton(page).click();
  await entries(list(page)).first().locator('.trail-send').click();
  await expect(send(page)).toBeVisible();
  // the entry pane closes under the open picture, so the place the picture names is gone
  await entryPane(page).locator('[data-close-pane]').evaluate((el) => (el as HTMLElement).click());
  await expect.poll(() => names(list(page))).toEqual([words[1], words[0]]);
  await expect(panes(page)).toHaveCount(1);
  await sendZone(page, `Below ${words[1]}`).click();
  await expect(send(page)).toBeHidden();
  await expect(list(page)).toBeVisible();
  expect(await names(list(page))).toEqual([words[1], words[0]]);
  await expect(panes(page)).toHaveCount(1);
  await expect(entries(list(page)).nth(1).locator('.trail-send')).toBeFocused();
});

test('the trail is not an app: a link or a dragged list item that names it opens nothing (F19, F20)', async ({ page }) => {
  const reading = page.locator('.tab-content.front');
  await reading.evaluate((el) => {
    const link = document.createElement('a');
    link.href = '#';
    link.id = 'trail-link';
    link.dataset.app = 'trail';
    link.dataset.place = '';
    link.textContent = 'a made-up link to the trail';
    const item = document.createElement('span');
    item.id = 'trail-item';
    item.setAttribute('data-drag-app', 'trail');
    item.setAttribute('data-drag-place', '');
    item.textContent = 'a made-up item that opens the trail';
    el.prepend(link, item);
  });
  await page.locator('#trail-link').click();
  await expect(page.locator('.tab-content')).toHaveCount(1);
  await carry(page, await centre(page.locator('#trail-item')), { x: 700, y: 500 });
  await expect(dragName(page)).toHaveCount(0);
  await page.mouse.up();
  await expect(page.locator('.tab-content')).toHaveCount(1);
  await expect(panes(page)).toHaveCount(1);
});

test('the trail tab\'s heading is for a screen reader only: it is a heading, and not drawn (F19)', async ({ page }) => {
  await withTrail(page);
  await trailButton(page).click();
  await list(page).locator('.trail-astab').click();
  const tab = page.locator('.tab-content[data-app="trail"]');
  const heading = tab.getByRole('heading', { name: 'Trail' });
  await expect(heading).toHaveCount(1);
  const box = await boxOf(heading);
  expect([box.width, box.height]).toEqual([1, 1]);
});
