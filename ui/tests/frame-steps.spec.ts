import { expect, test, type Locator, type Page } from '@playwright/test';

// design/features/frame, ticket S2: going in place with ← → to the exact spot, and the right-click menu (items F4, F5).
// The rules (which steps, which choices, words or icons, where the menu sits) are tested in ui/unit/workspace.test.ts and
// ui/unit/menuplan.test.ts; these only check the screen shows and wires what they decide, and that the panes not touched
// are never redrawn. The shell is its own page and its test app is made-up words, no scripture.

const panes = (page: Page) => page.locator('.pane');
const chips = (pane: Locator) => pane.locator('.chip');
const front = (pane: Locator) => pane.locator('.tab-content.front');
const word = (page: Page, n: number) => page.locator('.reading .w').nth(n);
const menu = (page: Page) => page.getByRole('menu');
/** The pane whose front tab is at this place. */
const paneAt = (page: Page, place: string) => panes(page).filter({ has: page.locator(`.tab-content.front[data-place="${place}"]`) });
const linkOf = (pane: Locator, kind: string) => front(pane).locator('li', { hasText: kind }).getByRole('link');

declare global {
  interface Window { keptReaderNodes?: Node[]; menuDefaultPrevented?: boolean }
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

/** `inner` is wholly inside `outer`, within half a pixel. */
async function expectInside(inner: Locator, outer: Locator) {
  const a = (await inner.boundingBox())!;
  const b = (await outer.boundingBox())!;
  expect(a.x).toBeGreaterThanOrEqual(b.x - 0.5);
  expect(a.y).toBeGreaterThanOrEqual(b.y - 0.5);
  expect(a.x + a.width).toBeLessThanOrEqual(b.x + b.width + 0.5);
  expect(a.y + a.height).toBeLessThanOrEqual(b.y + b.height + 0.5);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/shell.html?test');
  await expect(panes(page)).toHaveCount(1);
});

test('going somewhere in place from a scrolled tab: ← returns to its exact spot, → goes forward at its own; no other pane is redrawn', async ({ page }) => {
  await keepReaderNodes(page);
  const first = await openWord(page, 3);
  const beside = panes(page).nth(1);
  await expect(front(beside)).toHaveAttribute('data-place', first);
  const spotFirst = await scrollTo(front(beside), 300);
  expect(spotFirst).toBeGreaterThan(0);
  await expect(beside.getByRole('button', { name: /^(Back|Forward) to / })).toHaveCount(0);
  const oldContent = await front(beside).elementHandle();

  await beside.getByRole('navigation', { name: 'Go to' }).getByRole('link', { name: 'bamiro' }).click();
  await expect(front(beside)).toHaveAttribute('data-place', 'bamiro');
  expect(await scrolled(front(beside))).toBe(0);
  expect(await oldContent!.evaluate((el) => el.isConnected), 'the new place is a fresh element, the old one is gone').toBe(false);
  await expect(chips(beside)).toHaveCount(0);
  await expect(beside.getByRole('button', { name: /^Forward to / })).toHaveCount(0);
  const spotSecond = await scrollTo(front(beside), 150);

  await beside.getByRole('button', { name: `Back to ${first}` }).click();
  await expect(front(beside)).toHaveAttribute('data-place', first);
  expect(await scrolled(front(beside))).toBe(spotFirst);
  await expect(beside.getByRole('button', { name: /^Back to / })).toHaveCount(0);

  await beside.getByRole('button', { name: 'Forward to bamiro' }).click();
  await expect(front(beside)).toHaveAttribute('data-place', 'bamiro');
  expect(await scrolled(front(beside))).toBe(spotSecond);
  await expect(beside.getByRole('button', { name: /^Forward to / })).toHaveCount(0);
  await expect(beside.getByRole('button', { name: `Back to ${first}` })).toBeVisible();
  expect(await readerNodesUntouched(page)).toBe(true);
});

test('the reader goes to another place in place, and ← brings back the same spot; a name on ← and → says where it goes', async ({ page }) => {
  const spot = await scrollTo(front(panes(page).first()), 220);
  expect(spot).toBeGreaterThan(0);
  await panes(page).first().getByRole('link', { name: 'Tavish 2:1' }).click();
  await expect(front(panes(page).first())).toHaveAttribute('data-place', 'Tavish 2:1');
  await expect(front(panes(page).first())).toHaveAttribute('data-app', 'reader');
  const back = panes(page).first().getByRole('button', { name: 'Back to Orrin 1:1' });
  await expect(back).toHaveAttribute('title', 'Back to Orrin 1:1');
  await back.click();
  await expect(front(panes(page).first())).toHaveAttribute('data-place', 'Orrin 1:1');
  expect(await scrolled(front(panes(page).first()))).toBe(spot);
});

test('a link and a word each open a menu inside their pane; the first choice has the focus, the arrows move it and Enter picks', async ({ page }) => {
  await openWord(page, 3);
  const beside = panes(page).nth(1);
  const place = (await linkOf(beside, 'A page:').textContent()) ?? '';
  await linkOf(beside, 'A page:').click({ button: 'right' });
  await expect(menu(page)).toBeVisible();
  await expectInside(menu(page), beside);
  await expect(menu(page).getByRole('menuitem')).toHaveText(['New tab', 'Beside', 'New pane']);
  await expect(menu(page).getByRole('menuitem', { name: 'New tab' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(menu(page).getByRole('menuitem', { name: 'Beside' })).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(menu(page).getByRole('menuitem', { name: 'New tab' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(menu(page)).toHaveCount(0);
  await expect(beside.locator('.chip.front')).toHaveText(place);
  await expect(beside.getByRole('button', { name: /^Came from / })).toBeVisible();
  await expect(front(beside)).toBeFocused();

  // a reader's word is an entry, so it offers no Here; a place in a reader is called a reader
  await linkOf(beside, 'In a reader:').click({ button: 'right' });
  await expect(menu(page).getByRole('menuitem')).toHaveText(['New tab', 'Beside', 'New reader']);
  await page.keyboard.press('Escape');
  await word(page, 5).click({ button: 'right' });
  await expect(menu(page).getByRole('menuitem')).toHaveText(['New tab', 'Beside', 'New pane']);
  await page.keyboard.press('Escape');
});

test('Esc closes the menu and gives the focus back to the thing right-clicked, else to the tab; Tab closes it too; a right-click on it shows no browser menu', async ({ page }) => {
  await openWord(page, 3);
  const beside = panes(page).nth(1);
  const link = linkOf(beside, 'A page:');

  await link.click({ button: 'right' });
  await expect(menu(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu(page)).toHaveCount(0);
  await expect(link).toBeFocused();

  // a word cannot take the focus, so the tab's own content does
  await word(page, 5).click({ button: 'right' });
  await expect(menu(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu(page)).toHaveCount(0);
  await expect(front(panes(page).first())).toBeFocused();

  await link.click({ button: 'right' });
  await expect(menu(page)).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(menu(page)).toHaveCount(0);

  await page.evaluate(() => document.addEventListener('contextmenu', (e) => { window.menuDefaultPrevented = e.defaultPrevented; }));
  await link.click({ button: 'right' });
  await menu(page).getByRole('menuitem', { name: 'Beside' }).click({ button: 'right' });
  await expect(menu(page)).toBeVisible();
  expect(await page.evaluate(() => window.menuDefaultPrevented)).toBe(true);
  await page.keyboard.press('Escape');

  // the click away closes it, and a right-click on nothing an app marks as openable leaves the browser's own menu
  await link.click({ button: 'right' });
  await expect(menu(page)).toBeVisible();
  await panes(page).nth(0).click({ position: { x: 5, y: 60 } });
  await expect(menu(page)).toHaveCount(0);
  await front(beside).locator('.meta').click({ button: 'right' });
  await expect(menu(page)).toHaveCount(0);
});

test('each choice lands where it says: here in place, beside, and a new pane right of this one', async ({ page }) => {
  await keepReaderNodes(page);
  const first = await openWord(page, 3);
  const entryPane = panes(page).nth(1);
  const entryX = (await entryPane.boundingBox())!.x;

  // New tab was proven with the keys above; Here replaces the place in this tab, with ← to come back
  const here = (await linkOf(entryPane, 'A word:').textContent()) ?? '';
  expect(here).not.toBe(first);
  await linkOf(entryPane, 'A word:').click({ button: 'right' });
  await expect(menu(page).getByRole('menuitem')).toHaveText(['New tab', 'Here', 'Beside', 'New pane']);
  await menu(page).getByRole('menuitem', { name: 'Here' }).click();
  await expect(front(entryPane)).toHaveAttribute('data-place', here);
  await expect(chips(entryPane)).toHaveCount(0);
  await expect(entryPane.getByRole('button', { name: `Back to ${first}` })).toBeVisible();

  // Beside: the pane beside this one, made once, to its right
  const note = (await linkOf(entryPane, 'A page:').textContent()) ?? '';
  await linkOf(entryPane, 'A page:').click({ button: 'right' });
  await menu(page).getByRole('menuitem', { name: 'Beside' }).click();
  await expect(panes(page)).toHaveCount(3);
  const beside = paneAt(page, note);
  expect((await beside.boundingBox())!.x).toBeGreaterThan(entryX);
  await expect(beside.getByRole('button', { name: /^Came from / })).toBeVisible();

  // New reader: always a new pane, right of this one (between it and the pane beside)
  const reader = (await linkOf(entryPane, 'In a reader:').textContent()) ?? '';
  await linkOf(entryPane, 'In a reader:').click({ button: 'right' });
  await menu(page).getByRole('menuitem', { name: 'New reader' }).click();
  await expect(panes(page)).toHaveCount(4);
  const made = paneAt(page, reader);
  await expect(front(made)).toHaveAttribute('data-app', 'reader');
  const madeX = (await made.boundingBox())!.x;
  expect(madeX).toBeGreaterThan(entryX);
  expect(madeX).toBeLessThan((await beside.boundingBox())!.x);
  expect(await readerNodesUntouched(page)).toBe(true);
});

test('a right-click on ← opens that step as a new tab at its spot, with ↖ to the tab and no steps of its own', async ({ page }) => {
  await openWord(page, 3);
  const entryPane = panes(page).nth(1);
  const first = (await front(entryPane).getAttribute('data-place')) ?? '';
  const spot = await scrollTo(front(entryPane), 260);
  await entryPane.getByRole('link', { name: 'dorlu' }).click();
  await expect(front(entryPane)).toHaveAttribute('data-place', 'dorlu');

  await entryPane.getByRole('button', { name: `Back to ${first}` }).click({ button: 'right' });
  await expectInside(menu(page), entryPane);
  await expect(menu(page).getByRole('menuitem')).toHaveText(['New tab', 'Beside', 'New pane']);
  await menu(page).getByRole('menuitem', { name: 'New tab' }).click();
  await expect(chips(entryPane)).toHaveText(['dorlu', first]);
  await expect(entryPane.locator('.chip.front')).toHaveText(first);
  expect(await scrolled(front(entryPane))).toBe(spot);
  await expect(entryPane.getByRole('button', { name: 'Came from dorlu' })).toBeVisible();
  await expect(entryPane.getByRole('button', { name: /^(Back|Forward) to / })).toHaveCount(0);

  // the tab it came from still has its own ←, and ↖ brings it forward as it is now
  await entryPane.getByRole('button', { name: 'Came from dorlu' }).click();
  await expect(entryPane.locator('.chip.front')).toHaveText('dorlu');
  await expect(entryPane.getByRole('button', { name: `Back to ${first}` })).toBeVisible();
});

test('in a small pane the menu is one row of icons, each named, and wholly inside the pane', async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 130 });
  await expect(panes(page).first()).toHaveCSS('height', '130px');
  await page.getByRole('button', { name: 'Notes' }).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'New one' }).click();
  await expect(panes(page)).toHaveCount(2);
  const small = panes(page).nth(1);
  await expect(small).toHaveCSS('height', '130px');
  const width = (await small.boundingBox())!.width;
  expect(width).toBeGreaterThanOrEqual(170);
  expect(width).toBeLessThanOrEqual(190);

  await linkOf(small, 'A page:').click({ button: 'right' });
  await expect(menu(page)).toBeVisible();
  const items = menu(page).getByRole('menuitem');
  await expect(items).toHaveCount(4);
  for (const name of ['New tab', 'Here', 'Beside', 'New pane']) {
    const item = menu(page).getByRole('menuitem', { name, exact: true });
    await expect(item).toHaveAttribute('title', name);
    await expect(item).toHaveText('');
    const box = (await item.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(24);
    expect(box.height).toBeGreaterThanOrEqual(24);
  }
  await expectInside(menu(page), small);
  await menu(page).getByRole('menuitem', { name: 'Beside', exact: true }).click();
  await expect(panes(page)).toHaveCount(3);
});
