import { expect, test, type Locator, type Page } from '@playwright/test';

// design/features/frame, ticket S5: tabs as chips (items F11, F12). The rules (where a held chip lands and how far the
// others slide, where the tab list sits, what the workspace does with a reorder, what a drop on a tab's own row means) are
// tested in ui/unit/reorder.test.ts, ui/unit/listplan.test.ts, ui/unit/workspace.test.ts and ui/unit/drop.test.ts; these
// only check the screen is wired to them with real pointer moves: the chip follows the pointer sideways while the others
// slide aside, nothing else moves and no text is selected, the count shows only while the chips do not fit, its list opens
// inside the pane and stays inside it, a pick fronts the tab, and a drag in the list reorders it or moves the tab as F10.
// The shell is its own page and its test app is made-up words, no scripture. The chip journeys run in a 1000 by 800 window
// (two panes wide enough for several chips); the list journeys run at each project's own size, with enough tabs to crowd it.

const panes = (page: Page) => page.locator('.pane');
const front = (pane: Locator) => pane.locator('.tab-content.front');
const word = (page: Page, n: number) => page.locator('.reading .w').nth(n);
const paneWith = (page: Page, place: string) => panes(page).filter({ has: page.locator(`.tab-content[data-place="${place}"]`) });
const readerPane = (page: Page) => panes(page).filter({ has: page.locator('.tab-content[data-app="reader"]') });
const chip = (pane: Locator, place: string) => pane.getByRole('tab', { name: place, exact: true });
const chipTexts = (pane: Locator) => pane.locator('.chip-name').allTextContents();
const dragName = (page: Page) => page.locator('.drag-name');
const count = (pane: Locator) => pane.locator('.count');
const list = (pane: Locator) => pane.locator('.tab-list');
const items = (pane: Locator) => pane.locator('.tab-item');
const itemTexts = (pane: Locator) => items(pane).locator('.tab-item-name').allTextContents();

interface Point { x: number; y: number }

declare global {
  interface Window { keptReaderNodes?: Node[]; keptPanes?: Element[] }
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
/** Nothing is selected: no text, and no range at all. */
const nothingSelected = (page: Page) => page.evaluate(() => { const s = window.getSelection(); return !s || (s.toString() === '' && s.isCollapsed); });

const boxOf = async (target: Locator) => (await target.boundingBox())!;
const centre = async (target: Locator): Promise<Point> => {
  await target.scrollIntoViewIfNeeded();
  const b = await boxOf(target);
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
const isSame = (target: Locator, kept: Awaited<ReturnType<Locator['elementHandle']>>) => target.evaluate((el, other) => el === other, kept);
/** One animation frame has passed: only for claims that something did NOT happen, where there is nothing to poll for. */
const afterNextFrame = (page: Page) => page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => done())));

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
  const names: string[] = [];
  for (const i of picks) {
    names.push((await word(page, i).textContent()) ?? '');
    await word(page, i).click();
  }
  return names;
}

test.beforeEach(async ({ page }) => {
  await page.goto('/shell.html');
  await expect(panes(page)).toHaveCount(1);
});

test('a chip held and moved along its row follows the pointer sideways while the others slide aside, and lands in front', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 800 });
  await keepReaderNodes(page);
  const [a, b, c] = await openWords(page, 3);
  const entry = paneWith(page, c);
  const reader = readerPane(page);
  await expect(entry.locator('.chip')).toHaveCount(3);
  await expect(entry.locator('.chip.front')).toHaveText(c);
  await keepPanes(page);
  const contentA = await entry.locator(`.tab-content[data-place="${a}"]`).elementHandle();
  const chipA = await entry.locator('.chip').nth(0).elementHandle();
  const [first, second, third] = await Promise.all([0, 1, 2].map((i) => boxOf(entry.locator('.chip').nth(i))));
  const pane = { entry: await boxOf(entry), reader: await boxOf(reader) };

  const start = await centre(chip(entry, a));
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 30, start.y, { steps: 5 });
  // it follows the pointer sideways, its height stays, and a raised look shows; the others have not been passed yet
  const held = entry.locator('.chip').nth(0);
  await expect.poll(async () => Math.round((await boxOf(held)).x - first.x)).toBe(30);
  expect((await boxOf(held)).y).toBe(first.y);
  expect(await held.evaluate((el) => getComputedStyle(el).boxShadow)).not.toBe('none');
  expect((await boxOf(entry.locator('.chip').nth(1))).x).toBe(second.x);
  // past the second chip's centre, the second slides into the first's place; the third stays
  await page.mouse.move(start.x + (second.x + second.width / 2 - (first.x + first.width / 2)) + 10, start.y, { steps: 6 });
  await expect.poll(async () => Math.abs((await boxOf(entry.locator('.chip').nth(1))).x - (second.x - first.width - 4))).toBeLessThan(0.5);
  expect((await boxOf(entry.locator('.chip').nth(2))).x).toBe(third.x);
  expect(await entry.locator('.chip').nth(1).evaluate((el) => getComputedStyle(el).transitionDuration)).toBe('0.15s');
  // no name under the pointer, nothing lifted or tinted, no space opened; the pane, the tab's text and every other pane stay as they are
  await expect(dragName(page)).toHaveCount(0);
  await expect(page.locator('.lifted')).toHaveCount(0);
  await expect(page.locator('.chip-gap')).toHaveCount(0);
  await expect(page.locator('.landing')).toBeHidden();
  expect(await boxOf(entry)).toEqual(pane.entry);
  expect(await boxOf(reader)).toEqual(pane.reader);
  await expect(front(entry)).toHaveAttribute('data-place', c);
  expect(await isSame(entry.locator(`.tab-content[data-place="${a}"]`), contentA)).toBe(true);
  expect(await entry.locator(`.tab-content[data-place="${a}"]`).evaluate((el) => el.style.width)).toBe('');
  expect(await nothingSelected(page)).toBe(true);
  expect(await readerNodesUntouched(page)).toBe(true);
  await page.mouse.up();

  // it keeps its new place and is in front; the chip and the text are the same elements
  await expect.poll(() => chipTexts(entry)).toEqual([b, a, c]);
  await expect(entry.locator('.chip.front')).toHaveText(a);
  await expect(front(entry)).toHaveAttribute('data-place', a);
  await expect(entry).toHaveClass(/focus/);
  expect(await entry.locator('.chip').nth(1).evaluate((el, other) => el === other, chipA)).toBe(true);
  expect(await isSame(front(entry), contentA)).toBe(true);
  expect(await entry.locator('.chip').evaluateAll((els) => els.map((el) => (el as HTMLElement).style.transform))).toEqual(['', '', '']);
  expect(await nothingSelected(page)).toBe(true);
  expect(await panesKept(page)).toBe(true);
  expect(await readerNodesUntouched(page)).toBe(true);
  expect(await boxOf(entry)).toEqual(pane.entry);
});

test('a chip held and moved to the left lands before the chips it passes, and the others slide right', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 800 });
  const [a, b, c] = await openWords(page, 3);
  const entry = paneWith(page, c);
  await expect(entry.locator('.chip')).toHaveCount(3);
  const [first, second] = await Promise.all([0, 1].map((i) => boxOf(entry.locator('.chip').nth(i))));
  const last = await boxOf(entry.locator('.chip').nth(2));
  const row = await boxOf(entry.locator('.row'));
  const start = await centre(chip(entry, c));
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  // to the row's own left edge, left of the first chip: it is held at the first chip's left, and lands first
  await page.mouse.move(row.x + 2, start.y, { steps: 8 });
  expect(row.x + 2).toBeLessThan(first.x);
  await expect.poll(async () => Math.abs((await boxOf(entry.locator('.chip').nth(2))).x - first.x)).toBeLessThan(0.5);
  await expect.poll(async () => Math.abs((await boxOf(entry.locator('.chip').nth(0))).x - (first.x + last.width + 4))).toBeLessThan(0.5);
  await expect.poll(async () => Math.abs((await boxOf(entry.locator('.chip').nth(1))).x - (second.x + last.width + 4))).toBeLessThan(0.5);
  await page.mouse.up();
  await expect.poll(() => chipTexts(entry)).toEqual([c, a, b]);
  await expect(entry.locator('.chip.front')).toHaveText(c);
});

test('Esc during a reorder puts the chips back and changes nothing, and the click after it is not a click', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 800 });
  const [a, b, c] = await openWords(page, 3);
  const entry = paneWith(page, c);
  await expect(entry.locator('.chip')).toHaveCount(3);
  const before = await Promise.all([0, 1, 2].map((i) => boxOf(entry.locator('.chip').nth(i))));
  const start = await centre(chip(entry, a));
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + (before[1].x + before[1].width / 2 - (before[0].x + before[0].width / 2)) + 10, start.y, { steps: 6 });
  await expect.poll(async () => (await boxOf(entry.locator('.chip').nth(1))).x).toBeLessThan(before[1].x - 10);
  await page.keyboard.press('Escape');
  await expect.poll(async () => Promise.all([0, 1, 2].map(async (i) => (await boxOf(entry.locator('.chip').nth(i))).x))).toEqual(before.map((box) => box.x));
  expect(await chipTexts(entry)).toEqual([a, b, c]);
  await expect(entry.locator('.chip.front')).toHaveText(c);
  // let go over the chip it began on: the browser would send a click there, and nothing comes to the front
  await page.mouse.move(start.x, start.y, { steps: 4 });
  await page.mouse.up();
  await expect(entry.locator('.chip.front')).toHaveText(c);
  expect(await chipTexts(entry)).toEqual([a, b, c]);
  expect(await entry.locator('.chip').evaluateAll((els) => els.map((el) => (el as HTMLElement).style.transform))).toEqual(['', '', '']);
  // the next click is a click again
  await chip(entry, a).click();
  await expect(entry.locator('.chip.front')).toHaveText(a);
});

test('a chip that moves less than 4 px is a click; one that moves more is held, and lands in front even where it began', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 800 });
  const [a, b, c] = await openWords(page, 3);
  const entry = paneWith(page, c);
  await expect(entry.locator('.chip')).toHaveCount(3);
  const at = await boxOf(entry.locator('.chip').nth(0));
  const start = await centre(chip(entry, a));
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 3, start.y, { steps: 3 });
  expect((await boxOf(entry.locator('.chip').nth(0))).x).toBe(at.x);
  await page.mouse.up();
  await expect(entry.locator('.chip.front')).toHaveText(a);
  // held at 8 px, not past the second chip, the first is where it was; a drag is not a click, but it comes to the front too
  await chip(entry, c).click();
  await expect(entry.locator('.chip.front')).toHaveText(c);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 8, start.y, { steps: 4 });
  await expect.poll(async () => Math.round((await boxOf(entry.locator('.chip').nth(0))).x - at.x)).toBe(8);
  await page.mouse.up();
  expect(await chipTexts(entry)).toEqual([a, b, c]);
  await expect(entry.locator('.chip.front')).toHaveText(a);
  await expect(front(entry)).toHaveAttribute('data-place', a);
});

test('with less motion asked for, the others jump instead of sliding', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1000, height: 800 });
  const [a, , c] = await openWords(page, 3);
  const entry = paneWith(page, c);
  await expect(entry.locator('.chip')).toHaveCount(3);
  const start = await centre(chip(entry, a));
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 20, start.y, { steps: 4 });
  await expect(entry.locator('.chips')).toHaveClass(/sliding/);
  expect(await entry.locator('.chip').nth(1).evaluate((el) => getComputedStyle(el).transitionDuration)).toBe('0s');
  await page.mouse.up();
});

test('a chip pulled off its row is the drag of that tab with the chips put back, and its own row is a row like any other', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 800 });
  const [a, b, c] = await openWords(page, 3);
  const entry = paneWith(page, c);
  const reader = readerPane(page);
  await expect(entry.locator('.chip')).toHaveCount(3);
  const before = await Promise.all([0, 1, 2].map((i) => boxOf(entry.locator('.chip').nth(i))));
  const row = await boxOf(entry.locator('.row'));
  const start = await centre(chip(entry, a));
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 20, start.y, { steps: 4 });
  await expect(dragName(page)).toHaveCount(0);
  // out of the row's box, below it: the tab's own drag, with its name, and the chips are where they were
  await page.mouse.move(start.x + 20, row.y + row.height + 60, { steps: 6 });
  await expect(dragName(page)).toHaveText(a);
  await expect(entry.locator('.chip.lifted')).toHaveCount(1);
  await expect(entry.locator('.chips')).not.toHaveClass(/sliding/);
  expect(await entry.locator('.chip:not(.lifted)').evaluateAll((els) => els.map((el) => (el as HTMLElement).style.transform))).toEqual(['', '']);
  // back over its own row, past the last chip: a space opens at the end, as on any row, and letting go lands it there
  await page.mouse.move(before[2].x + before[2].width + 10, row.y + row.height / 2, { steps: 8 });
  await expect(entry.locator('.chip-gap')).toHaveCount(1);
  await expect(entry.locator('.chip-gap')).toBeVisible();
  await expect(entry.locator('.chips > :last-child')).toHaveClass(/chip-gap/);
  await page.mouse.up();
  await expect(dragName(page)).toHaveCount(0);
  await expect(entry.locator('.chip-gap')).toHaveCount(0);
  await expect.poll(() => chipTexts(entry)).toEqual([b, c, a]);
  await expect(entry.locator('.chip.front')).toHaveText(a);
  await expect(panes(page)).toHaveCount(2);
  expect(await boxOf(reader)).toBeTruthy();
});

test('the count shows only while the chips do not fit, checked as the row or its chips change', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 800 });
  const names = await openWords(page, 4);
  // the pane beside the reader is the second pane made
  const entry = panes(page).nth(1);
  await expect(entry.locator('.chip')).toHaveCount(4);
  await expect(count(entry)).toBeHidden();
  // a narrower row: the chips no longer fit, and the count shows the number of tabs
  await page.setViewportSize({ width: 420, height: 800 });
  await expect(count(entry)).toBeVisible();
  await expect(count(entry)).toHaveText('4 ▾');
  expect(await entry.locator('.chips').evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  // as wide as before: they fit again, and it goes
  await page.setViewportSize({ width: 1000, height: 800 });
  await expect(count(entry)).toBeHidden();
  // more chips than the row holds
  await openWords(page, 14);
  await expect(entry.locator('.chip')).toHaveCount(18);
  await expect(count(entry)).toBeVisible();
  // fewer again: it goes when they fit
  while ((await entry.locator('.chip').count()) > 2) await entry.locator('.chip.front .chip-x').click();
  await expect(count(entry)).toBeHidden();
  expect(await entry.locator('.chips').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test('the count is named, at least 24 by 24 px, and the front tab\'s chip is in view when it comes to the front', async ({ page }) => {
  const names = await openWords(page, 14);
  const entry = paneWith(page, names[13]);
  await expect(count(entry)).toBeVisible();
  await expect(count(entry)).toHaveText('14 ▾');
  await expect(count(entry)).toHaveAttribute('title', 'Every tab in this pane');
  await expect(count(entry)).toHaveAttribute('aria-label', 'Every tab in this pane (14)');
  await expect(entry.getByRole('button', { name: 'Every tab in this pane (14)' })).toHaveCount(1);
  const size = await boxOf(count(entry));
  expect(size.width).toBeGreaterThanOrEqual(24);
  expect(size.height).toBeGreaterThanOrEqual(24);
  // the last tab opened is in front, and its chip is in view in the row
  const inView = async (name: string) => {
    const [chipBox, rowBox] = await Promise.all([boxOf(chip(entry, name)), boxOf(entry.locator('.chips'))]);
    // all of it in view, or its start when the row is narrower than the chip
    return chipBox.x >= rowBox.x - 1 && (chipBox.x + chipBox.width <= rowBox.x + rowBox.width + 1 || chipBox.width > rowBox.width);
  };
  await expect(entry.locator('.chip.front')).toHaveText(names[13]);
  await expect.poll(() => inView(names[13])).toBe(true);
  // another chip pressed, then the first: each is scrolled into view as it comes to the front
  await chip(entry, names[0]).click();
  await expect(entry.locator('.chip.front')).toHaveText(names[0]);
  await expect.poll(() => inView(names[0])).toBe(true);
});

test('the count opens the list inside the pane under its row, as wide as the pane; a pick fronts the tab and closes it', async ({ page }) => {
  const names = await openWords(page, 14);
  const entry = paneWith(page, names[13]);
  await chip(entry, names[6]).click();
  await expect(entry.locator('.chip.front')).toHaveText(names[6]);
  await count(entry).click();
  await expect(list(entry)).toBeVisible();
  const pane = await boxOf(entry);
  const row = await boxOf(entry.locator('.row'));
  const open = await boxOf(list(entry));
  // inside the pane, from its left edge to its right, right under its row
  expect(Math.abs(open.x - pane.x)).toBeLessThan(1);
  expect(Math.abs(open.width - pane.width)).toBeLessThan(1);
  expect(Math.abs(open.y - (row.y + row.height))).toBeLessThan(1);
  expect(open.y + open.height).toBeLessThanOrEqual(pane.y + pane.height + 1);
  // one item per tab in the row's order, the front tab's marked and holding the focus; each at least 24 by 24 px
  expect(await itemTexts(entry)).toEqual(names);
  await expect(items(entry)).toHaveCount(14);
  await expect(entry.locator('.tab-item.front')).toHaveText(names[6]);
  await expect(entry.locator('.tab-item.front')).toBeFocused();
  for (const box of await items(entry).evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return [r.width, r.height]; }))) {
    expect(box[0]).toBeGreaterThanOrEqual(24);
    expect(box[1]).toBeGreaterThanOrEqual(24);
  }
  await expect(entry.locator('.tab-item.front')).toHaveCSS('border-left-color', await entry.locator('.chip.front').evaluate((el) => getComputedStyle(el).borderColor));
  await expect(items(entry).nth(0)).toHaveAttribute('title', names[0]);
  // the arrows move, Enter picks: that tab is in front, its chip in view, the list closed, the focus on the tab
  await page.keyboard.press('ArrowDown');
  await expect(items(entry).nth(7)).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(items(entry).nth(5)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(list(entry)).toHaveCount(0);
  await expect(entry.locator('.chip.front')).toHaveText(names[5]);
  await expect(front(entry)).toHaveAttribute('data-place', names[5]);
  await expect(front(entry)).toBeFocused();
  // a click on an item picks it too, and the first chip scrolls into view
  await count(entry).click();
  await items(entry).nth(0).click();
  await expect(list(entry)).toHaveCount(0);
  await expect(entry.locator('.chip.front')).toHaveText(names[0]);
  await expect.poll(async () => (await boxOf(chip(entry, names[0]))).x - (await boxOf(entry.locator('.chips'))).x).toBeGreaterThanOrEqual(-1);
  await expect(front(entry)).toBeFocused();
});

test('Esc closes the list and gives the focus back to the count; Tab, a click elsewhere, the count again and a resize close it too', async ({ page }) => {
  const names = await openWords(page, 14);
  const entry = paneWith(page, names[13]);
  const reader = readerPane(page);
  const opener = count(entry);
  await opener.click();
  await expect(list(entry)).toBeVisible();
  await expect(opener).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(list(entry)).toHaveCount(0);
  await expect(opener).toBeFocused();
  await expect(opener).toHaveAttribute('aria-expanded', 'false');
  await expect(entry.locator('.chip.front')).toHaveText(names[13]);

  await opener.click();
  await expect(list(entry)).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(list(entry)).toHaveCount(0);

  await opener.click();
  await expect(list(entry)).toBeVisible();
  await reader.locator('.reading h2').click();
  await expect(list(entry)).toHaveCount(0);
  await expect(entry.locator('.chip.front')).toHaveText(names[13]);

  // the count again only closes: the press that closed it is not also the click that opens it
  await opener.click();
  await expect(list(entry)).toBeVisible();
  await opener.click();
  await expect(list(entry)).toHaveCount(0);
  await afterNextFrame(page);
  await expect(list(entry)).toHaveCount(0);
  await opener.click();
  await expect(list(entry)).toBeVisible();

  // any change to the arrangement closes it: here, the window resizes
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: size.width - 40, height: size.height });
  await expect(list(entry)).toHaveCount(0);
});

test('in a small pane the list is wholly inside it and scrolls', async ({ page }) => {
  const names = await openWords(page, 14);
  const entry = paneWith(page, names[13]);
  // two panes 172 wide and 120 tall, about the smallest a pane may be
  await page.setViewportSize({ width: 390, height: 120 });
  await expect(count(entry)).toBeVisible();
  await count(entry).click();
  await expect(list(entry)).toBeVisible();
  const pane = await boxOf(entry);
  const row = await boxOf(entry.locator('.row'));
  const open = await boxOf(list(entry));
  expect(pane.height).toBeLessThanOrEqual(121);
  expect(open.x).toBeGreaterThanOrEqual(pane.x - 0.5);
  expect(open.x + open.width).toBeLessThanOrEqual(pane.x + pane.width + 0.5);
  expect(Math.abs(open.y - (row.y + row.height))).toBeLessThan(1);
  expect(open.y + open.height).toBeLessThanOrEqual(pane.y + pane.height + 0.5);
  // as tall as the body of the pane, with more items than that holds
  expect(Math.abs(open.y + open.height - (pane.y + pane.height))).toBeLessThan(1);
  expect(await list(entry).evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  // scrolling inside it reaches the last tab, and nothing else scrolls
  // (mobile WebKit has no mouse wheel, so the list is scrolled by its own scroll position there)
  await list(entry).evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await expect.poll(() => list(entry).evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await expect.poll(async () => {
    const [last, box] = await Promise.all([boxOf(items(entry).nth(13)), boxOf(list(entry))]);
    return last.y + last.height <= box.y + box.height + 1;
  }).toBe(true);
  expect(await page.evaluate(() => document.scrollingElement?.scrollTop ?? 0)).toBe(0);
  const after = await boxOf(entry);
  expect(after).toEqual(pane);
});

test('a drag in the list reorders it up and down, and the list stays open in the new order, the tab in front', async ({ page }) => {
  const names = await openWords(page, 14);
  const entry = paneWith(page, names[13]);
  await keepPanes(page);
  const contents = await entry.locator('.tab-content').elementHandles();
  await count(entry).click();
  await expect(list(entry)).toBeVisible();
  const tall = await boxOf(items(entry).nth(0));
  const target = items(entry).nth(4);
  const start = await centre(target);
  const at = await boxOf(target);
  const below = await boxOf(items(entry).nth(5));
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x, start.y + 2 * tall.height + 6, { steps: 8 });
  // it follows the pointer down (and not sideways); the two it passed slide up; no name under the pointer
  await expect.poll(async () => Math.round((await boxOf(target)).y - at.y)).toBe(Math.round(2 * tall.height + 6));
  expect((await boxOf(target)).x).toBe(at.x);
  await expect.poll(async () => Math.round(below.y - (await boxOf(items(entry).nth(5))).y)).toBe(Math.round(tall.height));
  await expect(dragName(page)).toHaveCount(0);
  await expect(list(entry)).toBeVisible();
  expect(await nothingSelected(page)).toBe(true);
  await page.mouse.up();
  const moved = [...names.slice(0, 4), ...names.slice(5, 7), names[4], ...names.slice(7)];
  await expect.poll(() => itemTexts(entry)).toEqual(moved);
  await expect(list(entry)).toBeVisible();
  await expect.poll(() => chipTexts(entry)).toEqual(moved);
  await expect(entry.locator('.tab-item.front')).toHaveText(names[4]);
  await expect(entry.locator('.chip.front')).toHaveText(names[4]);
  await expect(front(entry)).toHaveAttribute('data-place', names[4]);
  await expect(entry.locator('.tab-item.front')).toBeFocused();
  expect(await panesKept(page)).toBe(true);
  expect(await entry.locator('.tab-content').evaluateAll((els, kept) => kept.every((k) => els.includes(k as Element)), contents)).toBe(true);
  // and back up: the tab pulled above the ones before it
  const up = items(entry).nth(6);
  const from = await centre(up);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x, from.y - 3 * tall.height - 6, { steps: 8 });
  await page.mouse.up();
  const upTo = [...moved.slice(0, 3), names[4], ...moved.slice(3, 6), ...moved.slice(7)];
  await expect.poll(() => itemTexts(entry)).toEqual(upTo);
  await expect(list(entry)).toBeVisible();
});

test('a drag out of the list moves the tab as from a row: the list closes, the name follows, and Esc puts everything back', async ({ page }) => {
  const names = await openWords(page, 14);
  const entry = paneWith(page, names[13]);
  const reader = readerPane(page);
  const pane = { entry: await boxOf(entry), reader: await boxOf(reader) };
  await count(entry).click();
  await expect(list(entry)).toBeVisible();
  const target = items(entry).nth(2);
  const start = await centre(target);
  const bottom = await (async () => {
    const b = await boxOf(reader);
    return { x: b.x + b.width / 2, y: b.y + b.height - 40 };
  })();
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(bottom.x, bottom.y, { steps: 10 });
  await expect(list(entry)).toHaveCount(0);
  await expect(dragName(page)).toHaveText(names[2]);
  await expect(page.locator('.landing')).toBeVisible();
  // Esc puts everything back
  await page.keyboard.press('Escape');
  await expect(dragName(page)).toHaveCount(0);
  await expect(page.locator('.landing')).toBeHidden();
  expect(await boxOf(entry)).toEqual(pane.entry);
  expect(await boxOf(reader)).toEqual(pane.reader);
  await page.mouse.up();
  await expect(panes(page)).toHaveCount(2);
  expect(await chipTexts(entry)).toEqual(names);

  // and let go on the reader's bottom edge: the tab is a pane of its own there, the same text, as F10
  await keepPanes(page);
  const content = await entry.locator(`.tab-content[data-place="${names[2]}"]`).elementHandle();
  await count(entry).click();
  await expect(list(entry)).toBeVisible();
  const again = await centre(items(entry).nth(2));
  await page.mouse.move(again.x, again.y);
  await page.mouse.down();
  await page.mouse.move(bottom.x, bottom.y, { steps: 10 });
  await expect(dragName(page)).toHaveText(names[2]);
  await page.mouse.up();
  await expect(panes(page)).toHaveCount(3);
  const mine = paneWith(page, names[2]);
  expect(await isSame(front(mine), content)).toBe(true);
  expect((await boxOf(mine)).y).toBeGreaterThan((await boxOf(reader)).y);
  await expect(list(entry)).toHaveCount(0);
  await expect(entry.locator('.chip')).toHaveCount(13);
  expect(await panesKept(page)).toBe(true);
});

test('Esc during a reorder held in the list puts the items back; the list stays open, in its old order', async ({ page }) => {
  const names = await openWords(page, 14);
  const entry = paneWith(page, names[13]);
  await count(entry).click();
  await expect(list(entry)).toBeVisible();
  const tall = await boxOf(items(entry).nth(0));
  const at = await boxOf(items(entry).nth(4));
  const start = await centre(items(entry).nth(4));
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x, start.y + 2 * tall.height + 6, { steps: 8 });
  await expect.poll(async () => Math.round((await boxOf(items(entry).nth(4))).y - at.y)).toBe(Math.round(2 * tall.height + 6));
  await page.keyboard.press('Escape');
  // everything is back where it was, the list is still there, and nothing was reordered
  await expect.poll(async () => (await boxOf(items(entry).nth(4))).y).toBe(at.y);
  expect(await items(entry).evaluateAll((els) => els.map((el) => (el as HTMLElement).style.transform))).toEqual(Array(14).fill(''));
  await expect(list(entry)).toBeVisible();
  await expect(count(entry)).toHaveAttribute('aria-expanded', 'true');
  await expect(count(entry)).not.toBeFocused();
  await page.mouse.up();
  await expect(list(entry)).toBeVisible();
  expect(await itemTexts(entry)).toEqual(names);
  expect(await chipTexts(entry)).toEqual(names);
  await expect(entry.locator('.chip.front')).toHaveText(names[13]);
  // the press that Esc took back is not a click: nothing was picked
  await expect(list(entry)).toBeVisible();
});

test('text selected in a tab is cleared when a chip is held to reorder, and stays clear', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 800 });
  const [a, , c] = await openWords(page, 3);
  const entry = paneWith(page, c);
  await expect(entry.locator('.chip')).toHaveCount(3);
  await front(entry).locator('p').nth(1).evaluate((p) => {
    const range = document.createRange();
    range.selectNodeContents(p);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
  });
  expect(await nothingSelected(page)).toBe(false);
  const start = await centre(chip(entry, a));
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 30, start.y, { steps: 5 });
  await expect.poll(() => nothingSelected(page)).toBe(true);
  await page.mouse.move(start.x + 60, start.y, { steps: 5 });
  expect(await nothingSelected(page)).toBe(true);
  await page.mouse.up();
});
