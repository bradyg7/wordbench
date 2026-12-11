import { expect, test, type Locator, type Page } from '@playwright/test';

// design/features/frame, ticket S1: the new window's skeleton (items F1, F2, F3, F6, F16, F22). The rules (which pane,
// which place, how many) are tested in ui/unit/workspace.test.ts; these only check the screen shows what the workspace
// decides, and that opening, switching and closing leave the reader's own text nodes alone. The shell is its own page and its test app is made-up words, no scripture.

const panes = (page: Page) => page.locator('.pane');
const chips = (pane: Locator) => pane.locator('.chip');
const front = (pane: Locator) => pane.locator('.tab-content.front');
const word = (page: Page, n: number) => page.locator('.reading .w').nth(n);

declare global {
  interface Window { keptReaderNodes?: Node[] }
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

async function openWord(page: Page, n: number): Promise<string> {
  const text = (await word(page, n).textContent()) ?? '';
  await word(page, n).click();
  return text;
}
const scrollTo = (tab: Locator, top: number) => tab.evaluate((el, y) => { el.scrollTop = y; return el.scrollTop; }, top);
const scrolled = (tab: Locator) => tab.evaluate((el) => el.scrollTop);

test.beforeEach(async ({ page }) => {
  await page.goto('/shell.html?test');
  await expect(panes(page)).toHaveCount(1);
});

test('a word opens its entry beside the reader, another as a tab, a link after it; the reader is not redrawn', async ({ page }) => {
  expect(await keepReaderNodes(page)).toBeGreaterThan(100);
  await expect(chips(panes(page).first())).toHaveCount(0);

  const first = await openWord(page, 3);
  const beside = panes(page).nth(1);
  await expect(front(beside)).toHaveAttribute('data-place', first);
  expect((await panes(page).nth(0).boundingBox())!.x).toBeLessThan((await beside.boundingBox())!.x);

  const second = await openWord(page, 8);
  expect(second).not.toBe(first);
  await expect(beside.locator('.chip.front')).toHaveText(second);
  await expect(beside.getByRole('tab', { name: first })).toBeVisible();

  // from a tab that is not the last in its pane, so appending at the end would be seen
  await beside.getByRole('tab', { name: first }).click();
  await expect(beside.locator('.chip.front')).toHaveText(first);
  const link = front(beside).locator('li', { hasText: 'A page:' }).getByRole('link');
  const linked = (await link.textContent()) ?? '';
  await link.click();
  await expect(beside.locator('.chip.front')).toHaveText(linked);
  await expect(chips(beside)).toHaveText([first, linked, second]);
  const back = beside.getByRole('button', { name: `Came from ${first}` });
  await expect(back).toBeVisible();
  await back.click();
  await expect(beside.locator('.chip.front')).toHaveText(first);

  expect(await readerNodesUntouched(page)).toBe(true);
});

test('a verse-style link, a page link and a word link each show their place in front', async ({ page }) => {
  await openWord(page, 3);
  const beside = panes(page).nth(1);
  for (const [kind, app] of [['In a reader:', 'reader'], ['A page:', 'notes'], ['A word:', 'entry']] as const) {
    const link = front(beside).locator('li', { hasText: kind }).getByRole('link');
    const place = (await link.textContent()) ?? '';
    await link.click();
    await expect(front(beside)).toHaveAttribute('data-app', app);
    await expect(front(beside)).toHaveAttribute('data-place', place);
    await beside.getByRole('button', { name: /^Came from / }).click();
  }
});

test('clicking a chip shows that tab at its own scroll spot, without redrawing the others', async ({ page }) => {
  await keepReaderNodes(page);
  const a = await openWord(page, 3);
  const b = await openWord(page, 8);
  const beside = panes(page).nth(1);
  await expect(beside.locator('.chip.front')).toHaveText(b);
  const spotB = await scrollTo(front(beside), 300);
  expect(spotB).toBeGreaterThan(0);

  await beside.getByRole('tab', { name: a }).click();
  await expect(beside.locator('.chip.front')).toHaveText(a);
  expect(await scrolled(front(beside))).toBe(0);
  const spotA = await scrollTo(front(beside), 120);

  await beside.getByRole('tab', { name: b }).click();
  await expect(beside.locator('.chip.front')).toHaveText(b);
  expect(await scrolled(front(beside))).toBe(spotB);
  await beside.getByRole('tab', { name: a }).click();
  expect(await scrolled(front(beside))).toBe(spotA);
  expect(await readerNodesUntouched(page)).toBe(true);
});

test('a chip\'s close removes that tab, and Ctrl+Shift+T brings it back in front, at its spot, with its origin', async ({ page }) => {
  await keepReaderNodes(page);
  await openWord(page, 3);
  const b = await openWord(page, 8);
  await openWord(page, 12);
  const beside = panes(page).nth(1);
  await beside.getByRole('tab', { name: b }).click();
  const spot = await scrollTo(front(beside), 250);

  await beside.getByRole('button', { name: `Close ${b}` }).click();
  await expect(beside.getByRole('tab', { name: b })).toHaveCount(0);
  expect(await readerNodesUntouched(page)).toBe(true);

  await page.keyboard.press('Control+Shift+T');
  await expect(beside.locator('.chip.front')).toHaveText(b);
  expect(await scrolled(front(beside))).toBe(spot);
  await expect(beside.getByRole('button', { name: /^Came from / })).toBeVisible();
  expect(await readerNodesUntouched(page)).toBe(true);
});

test('a tab closed while it was hidden comes back at the spot it was left at', async ({ page }) => {
  const a = await openWord(page, 3);
  const b = await openWord(page, 8);
  const beside = panes(page).nth(1);
  const spot = await scrollTo(front(beside), 280);
  expect(spot).toBeGreaterThan(0);
  await beside.getByRole('tab', { name: a }).click();
  await expect(beside.locator('.chip.front')).toHaveText(a);
  await expect(beside.locator(`.tab-content[data-place="${b}"]`)).toBeHidden();

  await beside.getByRole('button', { name: `Close ${b}` }).click();
  await expect(beside.getByRole('tab', { name: b })).toHaveCount(0);
  await page.keyboard.press('Control+Shift+T');
  await expect(beside.locator('.chip.front')).toHaveText(b);
  expect(await scrolled(front(beside))).toBe(spot);
});

test('a chip and its close are each at least 24 by 24 px', async ({ page }) => {
  await openWord(page, 3);
  const b = await openWord(page, 8);
  const beside = panes(page).nth(1);
  for (const target of [beside.getByRole('tab', { name: b }), beside.getByRole('button', { name: `Close ${b}` })]) {
    const box = (await target.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(24);
    expect(box.height).toBeGreaterThanOrEqual(24);
  }
});

test('the strip shows an app in front, "New one" shows another, and the menu closes on Esc and on a click away', async ({ page }) => {
  const notes = page.locator('.tab-content.front[data-app="notes"]');
  await page.getByRole('button', { name: 'Notes' }).click();
  await expect(notes).toHaveCount(1);
  await page.getByRole('button', { name: 'Reader' }).click();
  await expect(page.locator('.tab-content.front[data-app="reader"]')).toBeVisible();

  const item = page.getByRole('menuitem', { name: 'New one' });
  await page.getByRole('button', { name: 'Notes' }).click({ button: 'right' });
  await expect(item).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(item).toHaveCount(0);

  await page.getByRole('button', { name: 'Notes' }).click({ button: 'right' });
  await expect(item).toBeVisible();
  await panes(page).nth(0).click({ position: { x: 5, y: 60 } });
  await expect(item).toHaveCount(0);

  await page.getByRole('button', { name: 'Notes' }).click({ button: 'right' });
  await item.click();
  await expect(notes).toHaveCount(2);
});
