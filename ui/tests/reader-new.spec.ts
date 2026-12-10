import { expect, test, type Page } from '@playwright/test';

// design/features/reader, items 1 to 4: choosing the new window, its strip, and its reader's one column. The text comes
// from fixtures generated from the database; no scripture is typed here. What the column holds around a place and how a
// chapter is drawn are unit tested (ui/unit/column.test.ts, verses.test.ts); these check the screen is wired to them.

const reader = (page: Page) => page.locator('.tab-content.front[data-app="reader"]');
const chapter = (page: Page, code: string, number: number) => reader(page).locator(`.bible-chapter[data-code="${code}"][data-chapter="${number}"]`);
const strip = (page: Page, name: string) => page.locator(`.strip [aria-label="${name}"]`);
const newWindowSwitch = (page: Page) => page.getByRole('switch', { name: 'Try the new window' });
const oldRow = (page: Page) => page.locator('.set-row', { hasText: 'Try the new window' }).locator('input');

/** How far the top of an element is below the top of the view it scrolls in, in pixels. */
const below = async (page: Page, view: string, element: string) => {
  await page.locator(element).waitFor({ state: 'attached' });
  return page.evaluate(([v, e]) =>
    Math.round(document.querySelector(e)!.getBoundingClientRect().top - document.querySelector(v)!.getBoundingClientRect().top), [view, element]);
};
const NEW_VIEW = '.tab-content.front[data-app="reader"]';
const verseIn = (code: string, number: number, verse: number) => `${NEW_VIEW} .bible-chapter[data-code="${code}"][data-chapter="${number}"] [data-v="${verse}"]`;

/** The new window with its reader at a place, as it is when just chosen on that verse. */
async function openAt(page: Page, code: string, number: number, verse = 1) {
  await page.goto('/shell.html');
  await page.evaluate((place) => {
    localStorage.setItem('wb.place.v1', JSON.stringify(place));
    localStorage.setItem('wb.switch', '1');
  }, { code, chapter: number, verse });
  await page.reload();
  await expect(chapter(page, code, number)).toBeVisible();
}

test('the setting switches to the new window at the verse and back again, and the verse is kept', async ({ page }) => {
  await page.goto('/index.html?at=PSA.119.40');
  // the first page a fresh dev server serves can take longer than the usual five seconds
  await expect(page.locator('#reader .vn[data-v="40"]')).toBeVisible({ timeout: 15_000 });
  await page.keyboard.press('Control+,');
  const chose = page.waitForRequest((r) => r.url().includes('/fixtures/wb/settings-window-new.json'));
  await oldRow(page).click();
  await chose;

  await page.waitForURL(/shell\.html$/);
  await expect(reader(page)).toHaveAttribute('data-place', 'PSA.119.40');
  await expect.poll(() => below(page, NEW_VIEW, verseIn('PSA', 119, 40))).toBeLessThan(4);

  // read on: the place told to the window follows the verse at the top
  await reader(page).evaluate((el, selector) => {
    el.scrollTop += document.querySelector(selector)!.getBoundingClientRect().top - el.getBoundingClientRect().top;
  }, verseIn('PSA', 119, 45));
  await expect(reader(page)).toHaveAttribute('data-place', 'PSA.119.45');

  await page.reload();
  await expect(reader(page)).toHaveAttribute('data-place', 'PSA.119.45');
  await expect.poll(async () => Math.abs(await below(page, NEW_VIEW, verseIn('PSA', 119, 45)))).toBeLessThan(4);

  // Settings opens beside the reader, which gets narrower and keeps its verse
  const wide = (await reader(page).boundingBox())!.width;
  await strip(page, 'Settings').click();
  await expect(newWindowSwitch(page)).toBeChecked();
  await expect.poll(async () => (await page.locator('.tab-content[data-app="reader"]').boundingBox())!.width).toBeLessThan(wide);
  const narrow = '.tab-content[data-app="reader"]';
  await expect.poll(async () => Math.abs(await below(page, narrow, `${narrow} [data-chapter="119"] [data-v="45"]`))).toBeLessThan(4);

  const back = page.waitForRequest((r) => r.url().includes('/fixtures/wb/settings-window-old.json'));
  await newWindowSwitch(page).click();
  await back;
  await page.waitForURL(/index\.html$/);
  await expect(oldRow(page)).toHaveCount(0);
  await expect.poll(() => below(page, '#scroller', '#reader .vn[data-v="45"]')).toBeGreaterThanOrEqual(0);
  await expect.poll(() => below(page, '#scroller', '#reader .vn[data-v="45"]')).toBeLessThan(40);
});

test('a new window with nothing arranged yet opens at the verse the old one was on', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wb.place.v1', JSON.stringify({ code: 'PSA', chapter: 119, verse: 40 })));
  await page.goto('/shell.html');
  await expect(reader(page)).toHaveAttribute('data-place', 'PSA.119.40');
  await expect.poll(async () => Math.abs(await below(page, NEW_VIEW, verseIn('PSA', 119, 40)))).toBeLessThan(4);
});

test('a window that cannot start says what to do and goes back to the old one', async ({ page }) => {
  await page.route('**/fixtures/books.json', (route) => route.abort());
  await page.goto('/shell.html');
  await expect(page.getByRole('alert')).toContainText('run "wb settings window old"');
  await expect(page.locator('.failed .meta')).toContainText('Error');
  await page.unroute('**/fixtures/books.json');
  await page.route('**/fixtures/wb/settings-window-old.json', (route) => route.fulfill({ status: 404 }));
  await page.getByRole('button', { name: 'Go back to the old window' }).click();
  await expect(page.locator('.failed .meta')).toContainText('Not in the app: wb settings window old');
  await page.unroute('**/fixtures/wb/settings-window-old.json');
  const back = page.waitForRequest((r) => r.url().includes('/fixtures/wb/settings-window-old.json'));
  await page.getByRole('button', { name: 'Go back to the old window' }).click();
  await back;
  await page.waitForURL(/index\.html$/);
});

test('a chapter that cannot be read says what to do', async ({ page }) => {
  await page.route('**/fixtures/NUM.25.json', (route) => route.abort());
  await page.goto('/shell.html');
  await expect(reader(page).locator('.bible-column')).toContainText('turn off "Try the new window" in Settings');
});

test('a wider pane keeps a verse that was read partway through, which narrower gets back', async ({ page }) => {
  await page.setViewportSize({ width: 300, height: 700 });
  await openAt(page, 'PSA', 119, 40);
  const verse = verseIn('PSA', 119, 40);
  const height = await page.locator(verse).evaluate((el) => el.getBoundingClientRect().height);
  expect(height).toBeGreaterThan(120);
  await reader(page).evaluate((el, by) => { el.scrollTop += by; }, Math.round(height) - 15);
  await expect.poll(() => below(page, NEW_VIEW, verse)).toBeLessThan(-50);

  await page.setViewportSize({ width: 1200, height: 700 });
  await expect.poll(async () => (await page.locator(verse).evaluate((el) => el.getBoundingClientRect().height))).toBeLessThan(height - 50);
  await expect.poll(() => below(page, NEW_VIEW, verse)).toBeLessThan(0);
  await expect.poll(() => below(page, NEW_VIEW, verse)).toBeGreaterThan(50 - height);
  await expect(reader(page)).toHaveAttribute('data-place', 'PSA.119.40');
});

test('the old window keeps the verse it was put at when the scroll lands a pixel short of it', async ({ page }) => {
  await page.goto('/index.html?at=PSA.119.40');
  await expect(page.locator('#reader .vn[data-v="40"]')).toBeVisible();
  await page.evaluate(() => {
    const verse = document.querySelector<HTMLElement>('#reader .vn[data-v="40"]')!;
    document.querySelector('#scroller')!.scrollTop = document.querySelector<HTMLElement>('#reader')!.offsetTop + verse.offsetTop - 13;
  });
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('wb.place.v1') ?? 'null'))).toMatchObject({ verse: 40, offset: -1 });
});

test('the column is not drawn before its type has arrived, so no line moves under the reader', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((done) => { release = done; });
  await page.route('**/literata-*.woff*', async (route) => { await held; await route.continue(); });
  await page.addInitScript(() => new MutationObserver((_, observer) => {
    if (!document.querySelector('.bible-chapter')) return;
    document.documentElement.dataset.typeThere = String(document.fonts.check('400 1em Literata') && document.fonts.check('italic 400 1em Literata'));
    observer.disconnect();
  }).observe(document, { childList: true, subtree: true }));
  await page.goto('/shell.html', { waitUntil: 'commit' });
  await expect(strip(page, 'Bible')).toBeVisible();
  // as long as the column would take to read its chapter if it did not wait
  await page.evaluate(() => fetch('fixtures/NUM.25.json').then((r) => r.json()));
  release();
  await expect(page.locator('html')).toHaveAttribute('data-type-there', 'true');
});

test('type that cannot be loaded does not keep the chapter from being read', async ({ page }) => {
  await page.route('**/literata-*.woff*', (route) => route.abort());
  await page.goto('/shell.html');
  await expect(chapter(page, 'NUM', 25)).toBeVisible();
});

test('the strip names Bible, Legend, Settings and the trail, and nothing is made up', async ({ page }) => {
  await page.goto('/shell.html');
  await expect(page).toHaveTitle('Bible Workbench');
  await expect(page.locator('.strip .app')).toHaveCount(4);
  expect(await page.locator('.strip .app').evaluateAll((buttons) => buttons.map((b) => b.getAttribute('aria-label')))).toEqual(['Bible', 'Legend', 'Settings', 'Trail']);
  await expect(chapter(page, 'NUM', 25)).toBeVisible();
  await strip(page, 'Legend').click();
  await expect(page.locator('.tab-content[data-app="legend"]')).toHaveText('Legend');
  await expect(page.locator('.tab-content')).toHaveCount(2);
  await expect(page.locator('.links')).toHaveCount(0);
});

/**
 * Scrolls the reader in steps until `until` is drawn and scrolled to, checking at every step that `held` moved by exactly
 * the step: whatever was added or dropped meanwhile did not make the text jump. Returns the furthest it strayed.
 */
function scrollWatching(page: Page, held: string, until: string, step: number) {
  return reader(page).evaluate(async (el, a) => {
    const frames = () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
    const watched = document.querySelector(a.held)!;
    const arrived = () => {
      const target = document.querySelector(a.until);
      return !!target && target.getBoundingClientRect().top >= el.getBoundingClientRect().top - Math.abs(a.step) && target.getBoundingClientRect().top <= el.getBoundingClientRect().top + Math.abs(a.step);
    };
    let strayed = 0;
    for (let n = 0; n < 400 && !arrived() && watched.isConnected; n++) {
      const top = watched.getBoundingClientRect().top;
      const was = el.scrollTop;
      el.scrollTop += a.step;
      const moved = el.scrollTop - was;
      await frames();
      if (watched.isConnected) strayed = Math.max(strayed, Math.abs(watched.getBoundingClientRect().top - (top - moved)));
    }
    return { strayed, arrived: arrived() };
  }, { held, until, step });
}

test('scrolling runs on into the chapter before and the next book without a jump', async ({ page }) => {
  // up, across a chapter: the chapter before the ones first drawn is added while the person scrolls towards it
  await openAt(page, 'NUM', 26);
  const up = await scrollWatching(page, verseIn('NUM', 25, 18), verseIn('NUM', 24, 1), -150);
  expect(up.arrived).toBe(true);
  expect(up.strayed).toBeLessThan(2);
  await expect(reader(page)).toHaveAttribute('data-place', /^NUM\.24\./);

  // down, across books
  await openAt(page, '2JN', 1);
  await expect(chapter(page, '1JN', 5)).toBeAttached();
  await expect.poll(() => below(page, NEW_VIEW, `${NEW_VIEW} [data-code="2JN"]`)).toBeLessThan(4);
  const down = await scrollWatching(page, verseIn('2JN', 1, 13), verseIn('JUD', 1, 1), 150);
  expect(down.arrived).toBe(true);
  expect(down.strayed).toBeLessThan(2);
  await expect(reader(page)).toHaveAttribute('data-place', /^(3JN|JUD)\.1\./);
});

test('one verse to a line, with italics, small capitals, the words of Jesus and a psalm title', async ({ page }) => {
  await openAt(page, 'PSA', 3);
  const psalm = chapter(page, 'PSA', 3);
  await expect(psalm.locator('.bible-sub')).not.toBeEmpty();
  await expect(psalm.locator('.bible-verse')).toHaveCount(8);
  const lines = await psalm.locator('.bible-verse').evaluateAll((verses) => verses.map((v) => v.getBoundingClientRect()).map((r) => [r.top, r.bottom]));
  for (let i = 1; i < lines.length; i++) expect(Math.abs(lines[i][0] - lines[i - 1][1])).toBeLessThan(1);
  await expect(psalm.locator('.w.nd').first()).toHaveCSS('font-variant-caps', 'small-caps');
  await expect(psalm.locator('.w.it').first()).toHaveCSS('font-style', 'italic');
  await expect(reader(page).locator('.para, br')).toHaveCount(0);

  await openAt(page, 'JHN', 3);
  const colour = (selector: string) => chapter(page, 'JHN', 3).locator(selector).first().evaluate((w) => getComputedStyle(w).color);
  expect(await colour('.w.wj')).not.toBe(await colour('.w:not(.wj):not(.it)'));

  // a long chapter is there whole the moment it is there at all
  await openAt(page, 'PSA', 119);
  expect(await chapter(page, 'PSA', 119).locator('.bible-verse').count()).toBe(176);
});
