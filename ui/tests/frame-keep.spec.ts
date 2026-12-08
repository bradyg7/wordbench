import { expect, test, type Locator, type Page } from '@playwright/test';

// design/features/frame, ticket S8: keeping the arrangement (item F23). What is kept, what is dropped and mended, and every
// way a stored copy can be read are tested in ui/unit/keep.test.ts; these check the window is wired to it: one window
// arranged in several ways, closed, and opened again in the same browser context as it was left (the same context is the
// same computer's storage), the spots kept about a second after scrolling stops and when the page hides, a copy that cannot
// be read opening as a first run, and a storage that refuses leaving the window working. The shell is its own page and its test
// app is made-up words, no scripture. Nothing here touches the study folder.

const KEY = 'wb.shell.arrangement';
const panes = (page: Page) => page.locator('.pane');
const front = (pane: Locator) => pane.locator('.tab-content.front');
const word = (page: Page, n: number) => page.locator('.reading .w').nth(n);
const readerPane = (page: Page) => panes(page).filter({ has: page.locator('.tab-content[data-app="reader"]') });
const entryPane = (page: Page) => panes(page).filter({ has: page.locator('.tab-content[data-app="entry"]') });
const notesPane = (page: Page) => panes(page).filter({ has: page.locator('.tab-content[data-app="notes"]') });
const chip = (pane: Locator, place: string) => pane.getByRole('tab', { name: place, exact: true });
const chipNames = (pane: Locator) => pane.locator('.chip-name').allTextContents();
const closeIcon = (pane: Locator) => pane.locator('[data-close-pane]');
const fullIcon = (pane: Locator) => pane.locator('[data-full]');
const ask = (page: Page) => page.locator('.ask');
const trailButton = (page: Page) => page.locator('[data-trail-button]');
const trailNames = (page: Page) => page.locator('.trail .trail-entry .trail-name').allTextContents();
const boxOf = async (target: Locator) => (await target.boundingBox())!;
const scrollTo = (tab: Locator, top: number) => tab.evaluate((el, y) => { el.scrollTop = y; return el.scrollTop; }, top);
const scrolled = (tab: Locator) => tab.evaluate((el) => el.scrollTop);
/** The scroll events a scrolled tab has sent are in: they are sent on the next frames. */
const scrollSettled = (page: Page) => page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
/** A tab's scroll spot as the window has stored it, or null when nothing is stored. */
const storedSpot = (page: Page, tab: number) => page.evaluate(([key, id]) => {
  const text = localStorage.getItem(key as string);
  return text === null ? null : (JSON.parse(text).arrangement.tabs.find((t: { id: number }) => t.id === id)?.spot ?? null);
}, [KEY, tab]);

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

/** Everything a person sees of the arrangement: each pane's box, tabs, front tab, focus, steps and ↖, and the grid's full-screen state. */
const looks = (page: Page) => page.evaluate(() => ({
  full: document.querySelector('.grid')?.classList.contains('full') ?? false,
  panes: [...document.querySelectorAll<HTMLElement>('.pane')].map((pane) => {
    const box = pane.getBoundingClientRect();
    const label = (selector: string) => [...pane.querySelectorAll<HTMLElement>(selector)].map((el) => el.getAttribute('aria-label') ?? '');
    return {
      box: [Math.round(box.x), Math.round(box.y), Math.round(box.width), Math.round(box.height)],
      tabs: [...pane.querySelectorAll<HTMLElement>('.tab-content')].map((tab) => `${tab.dataset.app}:${tab.dataset.place}`),
      chips: [...pane.querySelectorAll('.chip-name')].map((el) => el.textContent ?? ''),
      front: pane.querySelector<HTMLElement>('.tab-content.front')?.dataset.place ?? '',
      focused: pane.classList.contains('focus'),
      steps: label('[data-step]'),
      cameFrom: label('[data-back]'),
    };
  }),
}));

async function closeWindow(page: Page): Promise<Page> {
  const context = page.context();
  await page.close();
  const next = await context.newPage();
  await next.goto('/shell.html');
  return next;
}

test.beforeEach(async ({ page }) => {
  await page.goto('/shell.html');
  await expect(panes(page)).toHaveCount(1);
});

test('the window opens exactly as it was left: grid, tabs in their order, front, focus, spots, steps, the trail\'s list and the setting, with full screen ended', async ({ page }) => {
  // a long walk through every part of the arrangement, twice the usual time
  test.setTimeout(60_000);
  // a crowded pane beside the reader, "Don't ask again" ticked through a Close all that is then undone
  const [a, b, c] = await openWords(page, 3);
  await closeIcon(entryPane(page)).click();
  await ask(page).getByLabel("Don't ask again").check();
  await ask(page).getByRole('button', { name: 'Close all', exact: true }).click();
  await expect(panes(page)).toHaveCount(1);
  for (let i = 0; i < 3; i++) await page.keyboard.press('ControlOrMeta+Shift+T');
  await expect.poll(() => chipNames(entryPane(page))).toEqual([a, b, c]);

  // a third pane, and the line between the first two moved
  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await expect(panes(page)).toHaveCount(3);
  const line = page.locator('.hairline').first();
  const at = await boxOf(line);
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await page.mouse.down();
  await page.mouse.move(at.x - 300, at.y + at.height / 2, { steps: 6 });
  await page.mouse.up();

  // the first chip dragged past the second (in front, so it takes the steps below), a tab scrolled while another is in front
  const entry = entryPane(page);
  const first = await boxOf(chip(entry, a));
  const second = await boxOf(chip(entry, b));
  await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
  await page.mouse.down();
  await page.mouse.move(first.x + first.width / 2 + 30, first.y + first.height / 2, { steps: 5 });
  await page.mouse.move(second.x + second.width / 2 + 10, first.y + first.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect.poll(() => chipNames(entry)).toEqual([b, a, c]);
  await chip(entry, b).click();
  expect(await scrollTo(front(entry), 80)).toBe(80);
  await scrollSettled(page);
  await chip(entry, a).click();

  // ← and → steps and a spot on the front tab: it went somewhere and came back, so → has a place to go to
  expect(await scrollTo(front(entry), 150)).toBe(150);
  await scrollSettled(page);
  await entry.getByRole('navigation', { name: 'Go to' }).getByRole('link', { name: 'bamiro' }).click();
  await expect(front(entry)).toHaveAttribute('data-place', 'bamiro');
  expect(await scrollTo(front(entry), 90)).toBe(90);
  await scrollSettled(page);
  await entry.getByRole('button', { name: `Back to ${a}` }).click();
  await expect(front(entry)).toHaveAttribute('data-place', a);
  await expect.poll(() => scrolled(front(entry))).toBe(150);

  // a scrolled reader, a closed tab, the focus on the crowded pane
  expect(await scrollTo(front(readerPane(page)), 220)).toBe(220);
  await scrollSettled(page);
  await entry.getByRole('button', { name: `Close ${c}`, exact: true }).click();
  await expect.poll(() => chipNames(entry)).toEqual([b, a]);
  await chip(entry, a).click();
  await expect(entry).toHaveClass(/focus/);
  const arranged = await looks(page);
  expect(arranged.panes.map((p) => p.chips.length)).toEqual([0, 2, 0]);
  await trailButton(page).click();
  const closedList = await trailNames(page);
  expect(closedList).toEqual([c]);
  await page.keyboard.press('Escape');

  // full screen on, then the window closed and opened again
  await fullIcon(entry).click();
  await expect(page.locator('.grid')).toHaveClass(/full/);
  const next = await closeWindow(page);

  await expect(panes(next)).toHaveCount(3);
  await expect.poll(async () => (await looks(next)).full).toBe(false);
  await expect.poll(() => looks(next)).toEqual(arranged);
  await expect.poll(() => scrolled(front(readerPane(next)))).toBe(220);
  await expect.poll(() => scrolled(front(entryPane(next)))).toBe(150);
  await expect(entryPane(next).getByRole('button', { name: 'Forward to bamiro' })).toBeVisible();
  await chip(entryPane(next), b).click();
  await expect.poll(() => scrolled(front(entryPane(next)))).toBe(80);
  await trailButton(next).click();
  expect(await trailNames(next)).toEqual(closedList);
  await next.keyboard.press('Escape');

  // the closed tab comes back where it was, and "Don't ask again" is still on: the pane closes with no question
  await next.keyboard.press('ControlOrMeta+Shift+T');
  await expect.poll(() => chipNames(entryPane(next))).toEqual([b, a, c]);
  await closeIcon(entryPane(next)).click();
  await expect(ask(next)).toHaveCount(0);
  await expect(panes(next)).toHaveCount(2);
  expect(await notesPane(next).count()).toBe(1);
});

test('a scroll spot is kept about a second after the scrolling stops, with the page still open', async ({ page }) => {
  await word(page, 3).click();
  await expect(panes(page)).toHaveCount(2);
  expect(await storedSpot(page, 1)).toBe(0);
  expect(await scrollTo(front(readerPane(page)), 200)).toBe(200);
  await expect.poll(() => storedSpot(page, 1)).toBe(200);
});

test('the spots are kept when the page hides, however it is told: pagehide, and the page turning hidden', async ({ page }) => {
  await word(page, 3).click();
  await expect(panes(page)).toHaveCount(2);
  const spots = await page.evaluate(async (key) => {
    const stored = () => JSON.parse(localStorage.getItem(key)!).arrangement.tabs.find((t: { id: number }) => t.id === 1).spot as number;
    const reader = document.querySelector<HTMLElement>('.tab-content[data-app="reader"].front')!;
    const scrollTo = async (top: number) => {
      const sent = new Promise((done) => reader.addEventListener('scroll', done, { once: true }));
      reader.scrollTop = top;
      await sent;
    };
    const out: number[] = [stored()];
    await scrollTo(120);
    out.push(stored());
    window.dispatchEvent(new Event('pagehide'));
    out.push(stored());
    await scrollTo(240);
    out.push(stored());
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    out.push(stored());
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    out.push(stored());
    return out;
  }, KEY);
  expect(spots, 'stored before, after a scroll, after pagehide, after another scroll, still visible, then hidden').toEqual([0, 0, 120, 120, 120, 240]);
});

test('closing the window right after a scroll keeps the spot', async ({ page }) => {
  await word(page, 3).click();
  await expect(panes(page)).toHaveCount(2);
  expect(await scrollTo(front(readerPane(page)), 260)).toBe(260);
  await scrollSettled(page);
  const next = await closeWindow(page);
  await expect(panes(next)).toHaveCount(2);
  await expect.poll(() => scrolled(front(readerPane(next)))).toBe(260);
});

test('a copy that cannot be read is set aside: the window opens as on a first run, and the next change replaces it', async ({ page }) => {
  await page.evaluate((key) => localStorage.setItem(key, '{"version":1,"arrangement":{"root":'), KEY);
  await page.reload();
  await expect(panes(page)).toHaveCount(1);
  await expect(front(panes(page)).first()).toHaveAttribute('data-place', 'Orrin 1:1');
  await word(page, 3).click();
  await expect(panes(page)).toHaveCount(2);
  const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), KEY);
  expect(stored.version).toBe(1);
  expect(stored.arrangement.panes).toHaveLength(2);
  expect(stored.settings).toEqual({ askBeforeClosingPane: true });
});

test('a storage that refuses to read or to keep leaves the window working as it is', async ({ browser }) => {
  const context = await browser.newContext();
  await context.addInitScript(() => {
    Storage.prototype.getItem = () => { throw new Error('storage is switched off'); };
    Storage.prototype.setItem = () => { throw new Error('storage is full'); };
  });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/shell.html');
  await expect(panes(page)).toHaveCount(1);
  await word(page, 3).click();
  await expect(panes(page)).toHaveCount(2);
  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await expect(panes(page)).toHaveCount(3);
  expect(errors).toEqual([]);
  await context.close();
});
