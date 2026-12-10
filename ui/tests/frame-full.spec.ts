import { expect, test, type Locator, type Page } from '@playwright/test';

// design/features/frame, ticket S6: full screen and closing a pane (items F15, F17). The rules (what the workspace does with
// full screen and with closing a pane, when a pane asks) are tested in ui/unit/workspace.test.ts and ui/unit/closeplan.test.ts;
// these only check the screen is wired to them: one tab fills the grid and everything comes back exactly (the same nodes, boxes
// and scroll spots, the other panes never touched), an app clicked ends it first, Esc takes what is open before it, a pane's ✕
// closes a one-tab pane at once and asks "Close all?" inside a pane of several, and an open Send-to picture goes with its
// pane. The shell is its own page and its test app is made-up words, no scripture.

const panes = (page: Page) => page.locator('.pane');
const front = (pane: Locator) => pane.locator('.tab-content.front');
const word = (page: Page, n: number) => page.locator('.reading .w').nth(n);
const readerPane = (page: Page) => panes(page).filter({ has: page.locator('.tab-content[data-app="reader"]') });
const entryPane = (page: Page) => panes(page).filter({ has: page.locator('.tab-content[data-app="entry"]') });
const fullIcon = (pane: Locator) => pane.locator('[data-full]');
const closeIcon = (pane: Locator) => pane.locator('[data-close-pane]');
const sendIcon = (pane: Locator) => pane.locator('[data-send]');
const ask = (page: Page) => page.locator('.ask');
const send = (page: Page) => page.locator('.send');
const grid = (page: Page) => page.locator('.grid');
const KEY = 'ControlOrMeta+Enter';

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
const scrolled = (tab: Locator) => tab.evaluate((el) => el.scrollTop);
const activeIn = (page: Page, selector: string) => page.evaluate((s) => !!document.activeElement?.closest(s), selector);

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
  await page.goto('/shell.html?test');
  await expect(panes(page)).toHaveCount(1);
});

test('the full-screen icon shows only with two panes, is named for what a click does, and Ctrl+Enter does nothing with one pane', async ({ page }) => {
  await expect(fullIcon(panes(page).first())).toBeHidden();
  await page.locator('.reading').click();
  await page.keyboard.press(KEY);
  await expect(grid(page)).not.toHaveClass(/full/);
  await openWords(page, 1);
  await expect(panes(page)).toHaveCount(2);
  const icon = fullIcon(entryPane(page));
  await expect(icon).toBeVisible();
  await expect(icon).toHaveAttribute('aria-label', 'Full screen');
  await expect(icon).toHaveAttribute('title', 'Full screen');
  await icon.click();
  await expect(grid(page)).toHaveClass(/full/);
  await expect(icon).toHaveAttribute('aria-label', 'Back from full screen (Esc)');
  await expect(icon).toHaveAttribute('title', 'Back from full screen (Esc)');
  await icon.click();
  await expect(grid(page)).not.toHaveClass(/full/);
  await expect(icon).toHaveAttribute('aria-label', 'Full screen');
});

test('full screen fills the grid with the strip kept and a row of only ← → ↖ and the way back; Esc puts everything back exactly', async ({ page }) => {
  expect(await keepReaderNodes(page)).toBeGreaterThan(100);
  const first = await openWords(page, 1);
  const reader = readerPane(page);
  const entry = entryPane(page);
  await word(page, 20).hover();
  const readerFront = front(reader);
  // scrolled to its end, which a pane that wide cannot keep: the spot has to come back exactly
  await readerFront.evaluate((el) => { el.scrollTop = el.scrollHeight; });
  const spot = await scrolled(readerFront);
  expect(spot).toBeGreaterThan(300);
  const before = { reader: await boxOf(reader), entry: await boxOf(entry), grid: await boxOf(grid(page)) };
  // the reader's pane is the focused one, so the entry pane is not touched by taking the focus
  await reader.locator('.row').click({ position: { x: 100, y: 10 } });
  await expect(reader).toHaveClass(/focus/);
  await watch(entry);

  await fullIcon(reader).click();
  await expect(grid(page)).toHaveClass(/full/);
  expect(await boxOf(reader)).toEqual(before.grid);
  await expect(entry).toBeHidden();
  await expect(front(entry)).toBeHidden();
  await expect(page.locator('.strip')).toBeVisible();
  await expect(page.locator('.hairline')).toHaveCount(1);
  await expect(page.locator('.hairline')).toBeHidden();
  await expect(front(reader)).toBeFocused();
  // the row: no grip, no count, no Send to, no ✕; the way back stays
  const row = reader.locator('.row');
  await expect(row.locator('.grip')).toBeHidden();
  await expect(sendIcon(reader)).toBeHidden();
  await expect(closeIcon(reader)).toBeHidden();
  await expect(row.locator('.count')).toBeHidden();
  await expect(fullIcon(reader)).toBeVisible();
  // text reflowed to the wider pane, so the end is nearer than it was
  await expect.poll(() => scrolled(readerFront)).toBeLessThan(spot);

  await page.keyboard.press('Escape');
  await expect(grid(page)).not.toHaveClass(/full/);
  expect(await boxOf(reader)).toEqual(before.reader);
  expect(await boxOf(entry)).toEqual(before.entry);
  await expect(front(entry)).toHaveAttribute('data-place', first[0]);
  await expect(front(reader)).toBeFocused();
  await expect.poll(() => scrolled(readerFront)).toBe(spot);
  expect(await readerNodesUntouched(page)).toBe(true);
  expect(await mutations(page), 'the pane that was hidden was never touched').toBe(0);
});

test('closing a tab or going back in full screen keeps the spot it had on the way in', async ({ page }) => {
  await openWords(page, 1);
  const entry = entryPane(page);
  const toEnd = async () => {
    await front(entry).evaluate((el) => { el.scrollTop = el.scrollHeight; });
    return scrolled(front(entry));
  };
  /** Full screen on the entry pane, wide enough that the end comes nearer: what the screen says is then not the spot. */
  const fill = async (spot: number) => {
    await fullIcon(entry).click();
    await expect(grid(page)).toHaveClass(/full/);
    await expect.poll(() => scrolled(front(entry))).toBeLessThan(spot);
  };
  const spot = await toEnd();
  expect(spot).toBeGreaterThan(100);
  await fill(spot);
  await page.keyboard.press('ControlOrMeta+w');
  await expect(panes(page)).toHaveCount(1);
  await page.keyboard.press('ControlOrMeta+Shift+T');
  await expect(panes(page)).toHaveCount(2);
  await expect.poll(() => scrolled(front(entry))).toBe(spot);

  await front(entry).locator('a[data-go]').first().click();
  const second = await toEnd();
  expect(second).toBeGreaterThan(100);
  await fill(second);
  await entry.locator('[data-step="back"]').click();
  await page.keyboard.press('Alt+ArrowRight');
  await page.keyboard.press('Escape');
  await expect(grid(page)).not.toHaveClass(/full/);
  await expect.poll(() => scrolled(front(entry))).toBe(second);
});

test('a place first reached in full screen keeps the spot it is scrolled to there', async ({ page }) => {
  // short, so that an entry has somewhere to scroll even across the whole width
  await page.setViewportSize({ width: 900, height: 240 });
  await openWords(page, 1);
  const entry = entryPane(page);
  await fullIcon(entry).click();
  await expect(grid(page)).toHaveClass(/full/);
  const goto = front(entry).locator('a[data-go]').first();
  const place = (await goto.textContent()) ?? '';
  await goto.click();
  await expect(front(entry)).toHaveAttribute('data-place', place);
  await front(entry).evaluate((el) => { el.scrollTop = 40; });
  const spot = await scrolled(front(entry));
  expect(spot).toBeGreaterThan(0);
  await page.keyboard.press('Alt+ArrowLeft');
  await page.keyboard.press('Alt+ArrowRight');
  await expect(front(entry)).toHaveAttribute('data-place', place);
  await expect.poll(() => scrolled(front(entry))).toBe(spot);
});

test('Ctrl+Enter, or ⌘+Enter, takes the front tab of the focused pane full screen, with no chips in its row, and brings it back', async ({ page }) => {
  await openWords(page, 2);
  const entry = entryPane(page);
  await expect(entry.locator('.chip')).toHaveCount(2);
  await entry.locator('.row').click({ position: { x: 100, y: 10 } });
  await page.keyboard.press(KEY);
  await expect(grid(page)).toHaveClass(/full/);
  expect(await boxOf(entry)).toEqual(await boxOf(grid(page)));
  await expect(entry.locator('.chip').first()).toBeHidden();
  await expect(closeIcon(entry)).toBeHidden();
  await page.keyboard.press(KEY);
  await expect(grid(page)).not.toHaveClass(/full/);
  await expect(readerPane(page)).toBeVisible();
  await expect(entry.locator('.chip').first()).toBeVisible();
});

test('going in place keeps full screen; an app clicked in the strip ends it first and then opens beside', async ({ page }) => {
  await openWords(page, 1);
  const entry = entryPane(page);
  await fullIcon(entry).click();
  await expect(grid(page)).toHaveClass(/full/);
  const goto = front(entry).locator('a[data-go]').first();
  const place = (await goto.textContent()) ?? '';
  await goto.click();
  await expect(front(entry)).toHaveAttribute('data-place', place);
  await expect(grid(page)).toHaveClass(/full/);
  await entry.locator('[data-step="back"]').click();
  await expect(front(entry)).not.toHaveAttribute('data-place', place);
  await expect(grid(page)).toHaveClass(/full/);

  await page.getByRole('button', { name: 'Notes' }).click();
  await expect(grid(page)).not.toHaveClass(/full/);
  await expect(panes(page)).toHaveCount(3);
  await expect(readerPane(page)).toBeVisible();
  await expect(front(panes(page).nth(2))).toHaveAttribute('data-app', 'notes');
});

test('↖ in full screen ends it and brings the tab it came from forward', async ({ page }) => {
  await openWords(page, 1);
  const entry = entryPane(page);
  await fullIcon(entry).click();
  await expect(grid(page)).toHaveClass(/full/);
  await entry.getByRole('button', { name: /^Came from/ }).click();
  await expect(grid(page)).not.toHaveClass(/full/);
  await expect(readerPane(page)).toHaveClass(/focus/);
});

test('Esc closes a right-click menu or the strip\'s menu first; only an Esc with nothing open ends full screen', async ({ page }) => {
  await openWords(page, 1);
  const entry = entryPane(page);
  await fullIcon(entry).click();
  await expect(grid(page)).toHaveClass(/full/);

  await front(entry).locator('.links a').first().click({ button: 'right' });
  await expect(entry.locator('.menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(entry.locator('.menu')).toHaveCount(0);
  await expect(grid(page)).toHaveClass(/full/);

  await page.getByRole('button', { name: 'Notes' }).click({ button: 'right' });
  await expect(page.getByRole('menuitem', { name: 'New one' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menuitem', { name: 'New one' })).toHaveCount(0);
  await expect(grid(page)).toHaveClass(/full/);

  await page.keyboard.press('Escape');
  await expect(grid(page)).not.toHaveClass(/full/);
});

test('Ctrl+Enter closes an open Send-to picture first, without picking a place, and then starts full screen; Esc ends it', async ({ page }) => {
  await openWords(page, 1);
  const entry = entryPane(page);
  const before = await boxOf(entry);
  await sendIcon(entry).click();
  await expect(send(page)).toBeVisible();
  await page.keyboard.press(KEY);
  await expect(send(page)).toHaveCount(0);
  await expect(grid(page)).toHaveClass(/full/);
  await page.keyboard.press('Escape');
  await expect(grid(page)).not.toHaveClass(/full/);
  expect(await boxOf(entry), 'the focused place of the picture was not picked').toEqual(before);
});

test('Ctrl+Enter closes the "Close all?" box first, and then starts full screen; Esc ends it with both panes still there', async ({ page }) => {
  await openWords(page, 2);
  const entry = entryPane(page);
  await closeIcon(entry).click();
  await expect(ask(page)).toBeVisible();
  await page.keyboard.press(KEY);
  await expect(ask(page)).toHaveCount(0);
  await expect(grid(page)).toHaveClass(/full/);
  await page.keyboard.press('Escape');
  await expect(grid(page)).not.toHaveClass(/full/);
  await expect(panes(page)).toHaveCount(2);
});

test('Ctrl+Enter closes an open right-click menu first, without picking, and then starts full screen', async ({ page }) => {
  await openWords(page, 2);
  const entry = entryPane(page);
  await front(entry).locator('.links a').first().click({ button: 'right' });
  await expect(entry.locator('.menu')).toBeVisible();
  await page.keyboard.press(KEY);
  await expect(entry.locator('.menu')).toHaveCount(0);
  await expect(grid(page)).toHaveClass(/full/);
  await expect(panes(page)).toHaveCount(2);
});

test('Ctrl+Enter closes an open tab list first, without picking, and then starts full screen', async ({ page }) => {
  const names = await openWords(page, 14);
  const entry = entryPane(page);
  await entry.locator('.count').click();
  await expect(entry.locator('.tab-list')).toBeVisible();
  // the focus is on another item, which Enter would pick
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press(KEY);
  await expect(entry.locator('.tab-list')).toHaveCount(0);
  await expect(grid(page)).toHaveClass(/full/);
  await expect(front(entry)).toHaveAttribute('data-place', names[13]);
});

test('the last reader pane loses its ✕ when the other reader pane closes', async ({ page }) => {
  await page.getByRole('button', { name: 'Reader' }).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'New one' }).click();
  await expect(panes(page)).toHaveCount(2);
  await expect(closeIcon(panes(page).first())).toBeVisible();
  await expect(closeIcon(panes(page).last())).toBeVisible();
  await closeIcon(panes(page).last()).click();
  await expect(panes(page)).toHaveCount(1);
  await expect(closeIcon(panes(page).first())).toBeHidden();
});

test('a pane of one tab closes at once with its ✕ and its neighbour takes the space; the pane holding the last reader has none', async ({ page }) => {
  await keepReaderNodes(page);
  const first = await openWords(page, 1);
  const reader = readerPane(page);
  const entry = entryPane(page);
  await expect(closeIcon(reader)).toBeHidden();
  await expect(closeIcon(entry)).toBeVisible();
  await expect(closeIcon(entry)).toHaveAttribute('aria-label', 'Close pane');
  await expect(closeIcon(entry)).toHaveAttribute('title', 'Close pane');
  const gridBox = await boxOf(grid(page));

  await closeIcon(entry).click();
  await expect(ask(page)).toHaveCount(0);
  await expect(panes(page)).toHaveCount(1);
  const only = await boxOf(panes(page).first());
  expect(only.x).toBeCloseTo(gridBox.x, 0);
  expect(only.width).toBeCloseTo(gridBox.width, 0);
  await expect(front(reader)).toBeFocused();
  expect(await readerNodesUntouched(page)).toBe(true);

  await page.keyboard.press('ControlOrMeta+Shift+T');
  await expect(panes(page)).toHaveCount(2);
  await expect(front(entryPane(page))).toHaveAttribute('data-place', first[0]);
});

test('a pane of several tabs asks "Close all?" inside the pane; Cancel, Esc, a click elsewhere and a change of tabs each cancel it', async ({ page }) => {
  const names = await openWords(page, 3);
  const entry = entryPane(page);
  const reader = readerPane(page);
  const icon = closeIcon(entry);
  await icon.click();
  await expect(ask(page)).toBeVisible();
  await expect(ask(page).getByText('Close all?', { exact: true })).toBeVisible();
  await expect(ask(page).getByLabel("Don't ask again")).not.toBeChecked();
  await expect(ask(page).getByRole('button', { name: 'Close all', exact: true })).toBeFocused();
  // inside the pane, right under its row, as wide as the pane
  const pane = await boxOf(entry);
  const row = await boxOf(entry.locator('.row'));
  const box = await boxOf(ask(page));
  expect(Math.abs(box.y - (row.y + row.height))).toBeLessThan(1);
  expect(Math.abs(box.x - pane.x)).toBeLessThan(1);
  expect(Math.abs(box.width - pane.width)).toBeLessThan(1);
  expect(box.y + box.height).toBeLessThanOrEqual(pane.y + pane.height + 0.5);

  await ask(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(ask(page)).toHaveCount(0);
  await expect(icon).toBeFocused();
  await expect(panes(page)).toHaveCount(2);

  await icon.click();
  await expect(ask(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(ask(page)).toHaveCount(0);
  await expect(icon).toBeFocused();
  await expect(grid(page)).not.toHaveClass(/full/);

  await icon.click();
  await expect(ask(page)).toBeVisible();
  await reader.locator('.row').click({ position: { x: 100, y: 10 } });
  await expect(ask(page)).toHaveCount(0);

  // a change to the arrangement with no click: a closed tab comes back into this pane
  await entry.getByRole('tab', { name: names[1] }).hover();
  await entry.getByRole('button', { name: `Close ${names[1]}` }).click();
  await icon.click();
  await expect(ask(page)).toBeVisible();
  await page.keyboard.press('ControlOrMeta+Shift+T');
  await expect(entry.locator('.chip')).toHaveCount(3);
  await expect(ask(page)).toHaveCount(0);
});

test('Close all closes the pane, and Ctrl+Shift+T brings its tabs back one by one in their order', async ({ page }) => {
  const names = await openWords(page, 3);
  await closeIcon(entryPane(page)).click();
  await ask(page).getByRole('button', { name: 'Close all', exact: true }).click();
  await expect(panes(page)).toHaveCount(1);
  await expect(front(readerPane(page))).toBeFocused();

  await page.keyboard.press('ControlOrMeta+Shift+T');
  await expect(panes(page)).toHaveCount(2);
  await expect(entryPane(page).locator('.tab-content')).toHaveCount(1);
  await expect(front(entryPane(page))).toHaveAttribute('data-place', names[0]);
  await page.keyboard.press('ControlOrMeta+Shift+T');
  await page.keyboard.press('ControlOrMeta+Shift+T');
  await expect(entryPane(page).locator('.chip-name')).toHaveText(names);
});

test('"Don\'t ask again" counts with Close all and not with Cancel, and stays off after the window is reloaded (S8)', async ({ page }) => {
  const names = await openWords(page, 2);
  const entry = entryPane(page);
  await closeIcon(entry).click();
  await ask(page).getByLabel("Don't ask again").check();
  await ask(page).getByRole('button', { name: 'Cancel' }).click();
  await closeIcon(entry).click();
  await expect(ask(page)).toBeVisible();
  await expect(ask(page).getByLabel("Don't ask again")).not.toBeChecked();

  await ask(page).getByLabel("Don't ask again").check();
  await ask(page).getByRole('button', { name: 'Close all', exact: true }).click();
  await expect(panes(page)).toHaveCount(1);
  await page.keyboard.press('ControlOrMeta+Shift+T');
  await page.keyboard.press('ControlOrMeta+Shift+T');
  await expect(entryPane(page).locator('.chip-name')).toHaveText(names);
  await closeIcon(entryPane(page)).click();
  await expect(ask(page)).toHaveCount(0);
  await expect(panes(page)).toHaveCount(1);

  // S8 keeps the setting with the arrangement: a reload opens with asking still off, and the closed tabs still reopen
  await page.reload();
  await expect(panes(page)).toHaveCount(1);
  await page.keyboard.press('ControlOrMeta+Shift+T');
  await page.keyboard.press('ControlOrMeta+Shift+T');
  await expect(entryPane(page).locator('.chip-name')).toHaveText(names);
  await closeIcon(entryPane(page)).click();
  await expect(ask(page)).toHaveCount(0);
  await expect(panes(page)).toHaveCount(1);
});

test('in the smallest pane the box is wholly inside it with every target at least 24 by 24 px, and in a smaller one it scrolls', async ({ page }) => {
  await openWords(page, 3);
  const entry = entryPane(page);
  // two panes 172 wide and 120 tall, about the smallest a pane may be
  await page.setViewportSize({ width: 390, height: 120 });
  await expect.poll(async () => (await boxOf(entry)).height).toBeLessThanOrEqual(121);
  // the row, with its count and ↖, still holds the ✕ inside the pane
  expect(await entry.locator('.row').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await closeIcon(entry).click();
  await expect(ask(page)).toBeVisible();
  const pane = await boxOf(entry);
  const row = await boxOf(entry.locator('.row'));
  const open = await boxOf(ask(page));
  expect(open.x).toBeGreaterThanOrEqual(pane.x - 0.5);
  expect(open.x + open.width).toBeLessThanOrEqual(pane.x + pane.width + 0.5);
  expect(Math.abs(open.y - (row.y + row.height))).toBeLessThan(1);
  expect(open.y + open.height).toBeLessThanOrEqual(pane.y + pane.height + 0.5);
  for (const target of [ask(page).getByRole('button', { name: 'Close all', exact: true }), ask(page).getByRole('button', { name: 'Cancel' }), ask(page).getByLabel("Don't ask again")]) {
    const b = await boxOf(target);
    expect(b.height).toBeGreaterThanOrEqual(24);
    expect(b.width).toBeGreaterThanOrEqual(24);
    expect(b.x).toBeGreaterThanOrEqual(pane.x - 0.5);
    expect(b.x + b.width).toBeLessThanOrEqual(pane.x + pane.width + 0.5);
  }
  await ask(page).getByRole('button', { name: 'Cancel' }).click();

  await page.setViewportSize({ width: 390, height: 90 });
  await expect.poll(async () => (await boxOf(entry)).height).toBeLessThanOrEqual(91);
  await closeIcon(entry).click();
  await expect(ask(page)).toBeVisible();
  const small = await boxOf(entry);
  const tight = await boxOf(ask(page));
  expect(tight.y + tight.height).toBeLessThanOrEqual(small.y + small.height + 0.5);
  expect(await ask(page).evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
});

test('a pane 170 px wide showing ← → ↖ and the count keeps every row target inside it at 24 px or more, with Send to and full screen hidden; a wide pane shows them', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 300 });
  await openWords(page, 3);
  const entry = entryPane(page);
  await front(entry).locator('a[data-go]').nth(0).click();
  await front(entry).locator('a[data-go]').nth(1).click();
  await entry.getByRole('button', { name: /^Back to / }).click();
  await expect(entry.getByRole('button', { name: /^Forward to / })).toBeVisible();
  await expect(entry.getByRole('button', { name: /^Came from / })).toBeVisible();
  await expect(sendIcon(entry)).toBeVisible();
  await expect(fullIcon(entry)).toBeVisible();

  // the grid is the viewport less the strip: two panes, each about 170 px wide
  await page.setViewportSize({ width: 386, height: 300 });
  await expect.poll(async () => Math.round((await boxOf(entry)).width)).toBeLessThanOrEqual(172);
  expect((await boxOf(entry)).width).toBeGreaterThanOrEqual(168);
  await expect(entry.locator('[data-count]')).toBeVisible();
  await expect(entry.getByRole('button', { name: /^Back to / })).toBeVisible();
  await expect(entry.getByRole('button', { name: /^Forward to / })).toBeVisible();
  await expect(entry.getByRole('button', { name: /^Came from / })).toBeVisible();
  await expect(closeIcon(entry)).toBeVisible();
  await expect(sendIcon(entry)).toBeHidden();
  await expect(fullIcon(entry)).toBeHidden();
  const pane = await boxOf(entry);
  const targets = entry.locator('.row .grip, .row [data-count], .row .ib:visible');
  expect(await targets.count()).toBe(6);
  for (let i = 0; i < 6; i++) {
    const b = await boxOf(targets.nth(i));
    expect(b.width).toBeGreaterThanOrEqual(24);
    expect(b.height).toBeGreaterThanOrEqual(24);
    expect(b.x).toBeGreaterThanOrEqual(pane.x - 0.5);
    expect(b.x + b.width).toBeLessThanOrEqual(pane.x + pane.width + 0.5);
  }

  await page.setViewportSize({ width: 900, height: 300 });
  await expect(sendIcon(entry)).toBeVisible();
  await expect(fullIcon(entry)).toBeVisible();
});

test('an open Send-to picture closes with its pane, which closes from the keyboard; nothing is left focused in the picture', async ({ page }) => {
  await openWords(page, 1);
  await page.getByRole('button', { name: 'Notes' }).click();
  await expect(panes(page)).toHaveCount(3);
  const entry = entryPane(page);
  await sendIcon(entry).click();
  await expect(send(page)).toBeVisible();
  // the focus moves to the pane's ✕ without a pointer press, which would close the picture first
  await closeIcon(entry).focus();
  await expect(send(page)).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(panes(page)).toHaveCount(2);
  await expect(send(page)).toHaveCount(0);
  expect(await activeIn(page, '.send')).toBe(false);
  expect(await page.evaluate(() => document.activeElement?.closest('.tab-content') !== null)).toBe(true);
});
