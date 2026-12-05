import { expect, test, type Locator, type Page } from '@playwright/test';

// design/features/frame, ticket S1: the new window's skeleton (items F1, F2, F3, F6, F16, F22). The rules are tested in
// ui/unit/workspace.test.ts; these only check the screen is wired to them, and that opening, switching and closing
// leave the reader's own text nodes alone. The shell is its own page and its test app is made-up words, no scripture.

const panes = (page: Page) => page.locator('.pane');
const chips = (pane: Locator) => pane.locator('.chip');
const front = (pane: Locator) => pane.locator('.tab-content.front');
const word = (page: Page, n: number) => page.locator('.reading .w').nth(n);

/** Keeps every text node of the reader, to show later that the same nodes are still in the page. */
const keepReaderNodes = (page: Page) => page.evaluate(() => {
  const walk = document.createTreeWalker(document.querySelector('.reading')!, NodeFilter.SHOW_TEXT);
  const kept: Node[] = [];
  for (let n = walk.nextNode(); n; n = walk.nextNode()) kept.push(n);
  (window as unknown as { kept: Node[] }).kept = kept;
  return kept.length;
});
const readerNodesUntouched = (page: Page) => page.evaluate(() => {
  const kept = (window as unknown as { kept: Node[] }).kept;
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
  await page.goto('/shell.html');
  await expect(panes(page)).toHaveCount(1);
});

test('a word opens its entry beside the reader, another word as a tab, and a link as a tab after its origin; the reader is not redrawn', async ({ page }) => {
  expect(await keepReaderNodes(page)).toBeGreaterThan(100);
  await expect(chips(panes(page).first())).toHaveCount(0);

  const first = await openWord(page, 3);
  await expect(panes(page)).toHaveCount(2);
  const beside = panes(page).nth(1);
  await expect(front(beside)).toHaveAttribute('data-place', first);
  await expect(chips(beside)).toHaveCount(0);
  expect((await panes(page).nth(0).boundingBox())!.x).toBeLessThan((await beside.boundingBox())!.x);

  const second = await openWord(page, 8);
  expect(second).not.toBe(first);
  await expect(panes(page)).toHaveCount(2);
  await expect(chips(beside)).toHaveCount(2);
  await expect(beside.locator('.chip.front')).toHaveText(second);
  await expect(beside.getByRole('tab', { name: first })).toBeVisible();

  await openWord(page, 8);
  await expect(chips(beside)).toHaveCount(3);

  // a link opens just after the tab it came from, in front, and ↖ goes back to it
  await beside.getByRole('tab', { name: first }).click();
  await expect(beside.locator('.chip.front')).toHaveText(first);
  const link = front(beside).locator('li', { hasText: 'A page:' }).getByRole('link');
  const page2 = (await link.textContent()) ?? '';
  await link.click();
  await expect(chips(beside)).toHaveCount(4);
  await expect(chips(beside).nth(1)).toHaveText(page2);
  await expect(beside.locator('.chip.front')).toHaveText(page2);
  const back = beside.getByRole('button', { name: `Came from ${first}` });
  await expect(back).toBeVisible();
  await back.click();
  await expect(beside.locator('.chip.front')).toHaveText(first);

  expect(await readerNodesUntouched(page)).toBe(true);
});

test('a verse-style link, a page link and a word link each open as a new tab in the same pane', async ({ page }) => {
  await openWord(page, 3);
  const beside = panes(page).nth(1);
  for (const [kind, app] of [['In a reader:', 'reader'], ['A page:', 'notes'], ['A word:', 'entry']] as const) {
    await front(beside).locator('li', { hasText: kind }).getByRole('link').click();
    await expect(front(beside)).toHaveAttribute('data-app', app);
    await expect(panes(page)).toHaveCount(2);
    await beside.getByRole('button', { name: /^Came from / }).click();
    await expect(front(beside)).toHaveAttribute('data-app', 'entry');
  }
  await expect(chips(beside)).toHaveCount(4);
});

test('clicking a chip puts that tab in front at its own scroll spot, without redrawing the others', async ({ page }) => {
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

test('a chip\'s close removes that tab, and Ctrl+Shift+T brings it back where it was, at its spot, with its origin', async ({ page }) => {
  await keepReaderNodes(page);
  const a = await openWord(page, 3);
  const b = await openWord(page, 8);
  await openWord(page, 12);
  const beside = panes(page).nth(1);
  await expect(chips(beside)).toHaveCount(3);
  await beside.getByRole('tab', { name: b }).click();
  const spot = await scrollTo(front(beside), 250);

  await beside.getByRole('button', { name: `Close ${b}` }).click();
  await expect(chips(beside)).toHaveCount(2);
  await expect(beside.getByRole('tab', { name: b })).toHaveCount(0);
  expect(await readerNodesUntouched(page)).toBe(true);

  await page.keyboard.press('Control+Shift+T');
  await expect(chips(beside)).toHaveCount(3);
  await expect(chips(beside).nth(1)).toHaveText(b);
  await expect(beside.locator('.chip.front')).toHaveText(b);
  expect(await scrolled(front(beside))).toBe(spot);
  await expect(beside.getByRole('button', { name: /^Came from / })).toBeVisible();
  expect(a).not.toBe(b);
  expect(await readerNodesUntouched(page)).toBe(true);
});

test('a pane left with one tab shows no chips, and no close is offered anywhere', async ({ page }) => {
  const a = await openWord(page, 3);
  await openWord(page, 8);
  const beside = panes(page).nth(1);
  await beside.getByRole('button', { name: `Close ${a}` }).click();
  await expect(chips(beside)).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Close / })).toHaveCount(0);
});

test('the strip fronts an app that is open and opens one beside the focused pane that is not; "New one" always opens another', async ({ page }) => {
  await page.getByRole('button', { name: 'Notes' }).click();
  await expect(panes(page)).toHaveCount(2);
  await expect(front(panes(page).nth(1))).toHaveAttribute('data-app', 'notes');
  await expect(panes(page).nth(1)).toHaveClass(/focus/);

  await page.getByRole('button', { name: 'Reader' }).click();
  await expect(panes(page)).toHaveCount(2);
  await expect(panes(page).nth(0)).toHaveClass(/focus/);

  await page.getByRole('button', { name: 'Notes' }).click();
  await expect(panes(page)).toHaveCount(2);
  await expect(panes(page).nth(1)).toHaveClass(/focus/);

  await page.getByRole('button', { name: 'Notes' }).click({ button: 'right' });
  const item = page.getByRole('menuitem', { name: 'New one' });
  await expect(item).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(item).toHaveCount(0);

  await page.getByRole('button', { name: 'Notes' }).click({ button: 'right' });
  await expect(item).toBeVisible();
  await panes(page).nth(0).click({ position: { x: 5, y: 60 } });
  await expect(item).toHaveCount(0);
  await expect(panes(page)).toHaveCount(2);

  await page.getByRole('button', { name: 'Notes' }).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'New one' }).click();
  await expect(panes(page)).toHaveCount(3);
  await expect(front(panes(page).nth(1))).toHaveAttribute('data-app', 'notes');
});
