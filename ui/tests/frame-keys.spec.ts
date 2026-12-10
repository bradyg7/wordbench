import { expect, test, type Locator, type Page } from '@playwright/test';

// design/features/frame, ticket S9: keys for tabs and panes (item F25). Which press means what is tested in
// ui/unit/keys.test.ts, what each line does in ui/unit/lines.test.ts and where an arrow goes in ui/unit/sendplan.test.ts; these
// only check the screen is wired to them: each key changes the arrangement, the keyboard focus ends on the front tab of the
// focused pane with a ring to be seen, an open layer closes before the key acts, Send to takes the arrows, and every button
// reached with Tab shows its ring. The shell is its own page and its test app is made-up words, no scripture.

declare global {
  interface Window { lastKey?: KeyboardEvent }
}

const panes = (page: Page) => page.locator('.pane');
const front = (pane: Locator) => pane.locator('.tab-content.front');
const word = (page: Page, n: number) => page.locator('.reading .w').nth(n);
const readerPane = (page: Page) => panes(page).filter({ has: page.locator('.tab-content[data-app="reader"]') });
const entryPane = (page: Page) => panes(page).filter({ has: page.locator('.tab-content[data-app="entry"]') });
const chip = (pane: Locator, place: string) => pane.getByRole('tab', { name: place, exact: true });
const chipTexts = (pane: Locator) => pane.locator('.chip-name').allTextContents();
const frontName = (pane: Locator) => front(pane).locator('h2');
const grid = (page: Page) => page.locator('.grid');
const send = (page: Page) => page.locator('.send');
const zone = (page: Page, name: string) => send(page).getByRole('button', { name, exact: true });

/** The ring the shell draws: a solid 2 px outline on the element that has the focus (the browser's own ring is not solid). */
const ringed = (target: Locator) => expect.poll(() => target.evaluate((el) => {
  const style = getComputedStyle(el);
  return document.activeElement === el && style.outlineStyle === 'solid' && parseFloat(style.outlineWidth) >= 2;
})).toBe(true);

/** The keyboard is on the front tab of this pane, with its ring, and the pane carries the focused tint. */
async function keyboardIsOn(pane: Locator): Promise<void> {
  await expect(pane).toHaveClass(/\bfocus\b/);
  await ringed(front(pane));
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
  for (const i of picks) await word(page, i).click();
  return chipTexts(entryPane(page));
}

/** Three entry tabs beside the reader, the first of them in front and the keyboard last used by a click in its text. */
async function threeTabs(page: Page): Promise<string[]> {
  const names = await openWords(page, 3);
  await chip(entryPane(page), names[0]).click();
  await frontName(entryPane(page)).click();
  return names;
}

test.beforeEach(async ({ page }) => {
  await page.goto('/shell.html?test');
  await expect(panes(page)).toHaveCount(1);
});

test('Ctrl+Tab and Ctrl+Shift+Tab bring the next or last tab forward, round the ends, with the keyboard on it', async ({ page }) => {
  const [a, b, c] = await threeTabs(page);
  const pane = entryPane(page);
  await page.keyboard.press('Control+Tab');
  await expect(frontName(pane)).toHaveText(b);
  await keyboardIsOn(pane);
  await page.keyboard.press('Control+Shift+Tab');
  await expect(frontName(pane)).toHaveText(a);
  await page.keyboard.press('Control+Shift+Tab');
  await expect(frontName(pane)).toHaveText(c);
  await keyboardIsOn(pane);
  // the ring is the keyboard's: clicking away and back into the same text leaves none
  await frontName(readerPane(page)).click();
  await frontName(pane).click();
  await expect(front(pane)).toBeFocused();
  await expect(front(pane)).toHaveCSS('outline-style', 'none');
});

test('Ctrl+Shift+PgDn and PgUp move the front tab one place, stop at the end, and show where the keyboard is', async ({ page }) => {
  const [a, b, c] = await threeTabs(page);
  const pane = entryPane(page);
  await page.keyboard.press('ControlOrMeta+Shift+PageDown');
  await expect.poll(() => chipTexts(pane)).toEqual([b, a, c]);
  // the tab was clicked in just before, so its element already has the focus: the ring has to appear for the key all the same
  await keyboardIsOn(pane);
  await page.keyboard.press('ControlOrMeta+Shift+PageDown');
  await page.keyboard.press('ControlOrMeta+Shift+PageDown');
  await expect.poll(() => chipTexts(pane)).toEqual([b, c, a]);
  await page.keyboard.press('ControlOrMeta+Shift+PageUp');
  await expect.poll(() => chipTexts(pane)).toEqual([b, a, c]);
});

test('Ctrl+W closes the front tab, Ctrl+Shift+T brings it back, and the last reader stays', async ({ page }) => {
  const [a, b, c] = await threeTabs(page);
  const pane = entryPane(page);
  await page.keyboard.press('ControlOrMeta+w');
  await expect.poll(() => chipTexts(pane)).toEqual([b, c]);
  await keyboardIsOn(pane);
  await page.keyboard.press('ControlOrMeta+Shift+T');
  await expect.poll(() => chipTexts(pane)).toEqual([a, b, c]);
  await frontName(readerPane(page)).click();
  await page.keyboard.press('ControlOrMeta+w');
  await expect(readerPane(page)).toHaveCount(1);
  await keyboardIsOn(readerPane(page));
});

test('F6 and Shift+F6 move the keyboard between the panes, ending full screen first', async ({ page }) => {
  await openWords(page, 1);
  await frontName(readerPane(page)).click();
  await page.keyboard.press('F6');
  await keyboardIsOn(entryPane(page));
  await expect(readerPane(page)).not.toHaveClass(/\bfocus\b/);
  await page.keyboard.press('Shift+F6');
  await keyboardIsOn(readerPane(page));
  await page.keyboard.press('ControlOrMeta+Enter');
  await expect(grid(page)).toHaveClass(/full/);
  await page.keyboard.press('F6');
  await expect(grid(page)).not.toHaveClass(/full/);
  await keyboardIsOn(entryPane(page));
});

test('Alt+Left and Alt+Right step the front tab back and forward', async ({ page }) => {
  const pane = readerPane(page);
  await front(pane).getByRole('link', { name: 'Tavish 2:1' }).click();
  await expect(frontName(pane)).toHaveText('Tavish 2:1');
  await page.keyboard.press('Alt+ArrowLeft');
  await expect(frontName(pane)).toHaveText('Orrin 1:1');
  await keyboardIsOn(pane);
  await page.keyboard.press('Alt+ArrowRight');
  await expect(frontName(pane)).toHaveText('Tavish 2:1');
  await keyboardIsOn(pane);
});

test('the frame takes its keys from the browser', async ({ page }) => {
  await threeTabs(page);
  await page.evaluate(() => addEventListener('keydown', (e) => {
    if (e.key === 'Control' || e.key === 'Shift' || e.key === 'Alt' || e.key === 'Meta') return;
    document.body.dataset.taken = `${document.body.dataset.taken ?? ''}${e.defaultPrevented ? 'y' : 'n'}`;
  }));
  for (const key of ['Control+Tab', 'Control+Shift+Tab', 'ControlOrMeta+Shift+PageDown', 'ControlOrMeta+Shift+PageUp', 'F6', 'Shift+F6', 'Alt+ArrowLeft', 'Alt+ArrowRight', 'ControlOrMeta+w']) {
    await page.keyboard.press(key);
  }
  await expect(page.locator('body')).toHaveAttribute('data-taken', 'yyyyyyyyy');
});

test('an open menu, Send-to picture, trail list or "Close all?" box closes for a key, which then acts', async ({ page }) => {
  const [a, b, c] = await threeTabs(page);
  const pane = entryPane(page);

  await page.getByRole('button', { name: 'Reader', exact: true }).click({ button: 'right' });
  await expect(page.locator('.menu')).toBeVisible();
  await page.keyboard.press('Control+Tab');
  await expect(page.locator('.menu')).toHaveCount(0);
  await expect(frontName(pane)).toHaveText(b);
  await keyboardIsOn(pane);

  await pane.locator('[data-send]').click();
  await expect(send(page)).toBeVisible();
  await page.keyboard.press('Control+Tab');
  await expect(send(page)).toHaveCount(0);
  await expect(frontName(pane)).toHaveText(c);
  await keyboardIsOn(pane);

  await pane.locator('[data-close-pane]').click();
  await expect(page.locator('.ask')).toBeVisible();
  await page.keyboard.press('Control+Tab');
  await expect(page.locator('.ask')).toHaveCount(0);
  await expect(frontName(pane)).toHaveText(a);
  await keyboardIsOn(pane);

  await page.getByRole('button', { name: 'Trail', exact: true }).click();
  await expect(page.locator('.trail')).toBeVisible();
  await page.keyboard.press('F6');
  await expect(page.locator('.trail')).toHaveCount(0);
  await keyboardIsOn(readerPane(page));
});

test('an open tab list closes for a key, which then acts, and Ctrl+Enter does not open it again', async ({ page }) => {
  const names = await openWords(page, 14);
  const pane = entryPane(page);
  await chip(pane, names[0]).click();
  await pane.locator('.count').click();
  await expect(pane.locator('.tab-list')).toBeVisible();
  await page.keyboard.press('Control+Tab');
  await expect(pane.locator('.tab-list')).toHaveCount(0);
  await expect(frontName(pane)).toHaveText(names[1]);
  await keyboardIsOn(pane);

  // an Esc that closes the list is taken: it does nothing further, so it cannot also end full screen
  await pane.locator('.count').click();
  await expect(pane.locator('.tab-list')).toBeVisible();
  await page.evaluate(() => addEventListener('keydown', (e) => {
    if (e.key === 'Escape') document.body.dataset.esc = String(e.defaultPrevented);
  }));
  await page.keyboard.press('Escape');
  await expect(pane.locator('.tab-list')).toHaveCount(0);
  await expect(page.locator('body')).toHaveAttribute('data-esc', 'true');

  await pane.locator('.count').click();
  await expect(pane.locator('.tab-list')).toBeVisible();
  // the count has the focus again by then: a real Ctrl+Enter left to the browser would press it (a driven one does not)
  await page.evaluate(() => addEventListener('keydown', (e) => {
    if (e.key === 'Enter') document.body.dataset.taken = String(e.defaultPrevented);
  }));
  await page.keyboard.press('ControlOrMeta+Enter');
  await expect(page.locator('body')).toHaveAttribute('data-taken', 'true');
  await expect(grid(page)).toHaveClass(/full/);
  await expect(pane.locator('.tab-list')).toHaveCount(0);
});

test('with a pane, a chip or a hairline in hand the keys do nothing; Esc still takes a drag back', async ({ page }) => {
  const [a, b, c] = await threeTabs(page);
  const pane = entryPane(page);
  // one closed tab, so that Ctrl+Shift+T would have something to bring back
  await chip(pane, c).click();
  await page.keyboard.press('ControlOrMeta+w');
  await expect.poll(() => chipTexts(pane)).toEqual([a, b]);
  const middle = async (target: Locator) => {
    const box = (await target.boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const pressAll = async () => {
    for (const key of ['ControlOrMeta+w', 'ControlOrMeta+Shift+T', 'Control+Tab', 'ControlOrMeta+Shift+PageDown', 'F6', 'ControlOrMeta+Enter']) await page.keyboard.press(key);
  };
  const unchanged = async (what: string) => {
    expect(await chipTexts(pane), what).toEqual([a, b]);
    await expect(grid(page), what).not.toHaveClass(/full/);
    await expect(pane, what).toHaveClass(/\bfocus\b/);
    await expect(frontName(pane), what).toHaveText(b);
  };

  const grip = await middle(pane.locator('.grip'));
  const over = await middle(readerPane(page));
  await page.mouse.move(grip.x, grip.y);
  await page.mouse.down();
  await page.mouse.move(over.x, over.y, { steps: 8 });
  await expect(page.locator('.drag-name')).toBeVisible();
  await pressAll();
  await expect(page.locator('.drag-name')).toBeVisible();
  // and the browser does not get them either (several are its own keys)
  await page.evaluate(() => addEventListener('keydown', (e) => { window.lastKey = e; }, true));
  await page.keyboard.press('F6');
  expect(await page.evaluate(() => window.lastKey?.defaultPrevented)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.locator('.drag-name')).toHaveCount(0);
  await page.mouse.up();
  await unchanged('a pane in the air');

  const held = await middle(chip(pane, b));
  await page.mouse.move(held.x, held.y);
  await page.mouse.down();
  await page.mouse.move(held.x - 8, held.y, { steps: 3 });
  await pressAll();
  await unchanged('a chip held in its row');
  await page.keyboard.press('Escape');
  await page.mouse.up();

  const line = await middle(page.locator('.hairline'));
  await page.mouse.move(line.x, line.y);
  await page.mouse.down();
  await page.mouse.move(line.x - 20, line.y, { steps: 3 });
  await pressAll();
  await unchanged('a hairline in hand');
  await page.mouse.up();

  // with the pointer free the keys act again
  await page.keyboard.press('ControlOrMeta+w');
  await expect(pane.locator('.tab-content')).toHaveCount(1);
});

test('Send to takes the arrows, Home and End, and Enter or Space picks', async ({ page }) => {
  await openWords(page, 1);
  const name = await frontName(entryPane(page)).textContent();
  const reader = readerPane(page);
  const icon = reader.locator('[data-send]');
  await icon.focus();
  await page.keyboard.press('Enter');
  await ringed(zone(page, `Left of ${name}`));
  await page.keyboard.press('ArrowRight');
  await expect(zone(page, `With ${name}`)).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(zone(page, `Above ${name}`)).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(zone(page, `Below ${name}`)).toBeFocused();
  await page.keyboard.press('Home');
  await expect(zone(page, `Left of ${name}`)).toBeFocused();
  await page.keyboard.press('End');
  await expect(zone(page, `With ${name}`)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(send(page)).toHaveCount(0);
  await expect(icon).toBeFocused();

  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(send(page)).toHaveCount(0);
  await ringed(front(reader));
  await expect.poll(async () => (await reader.boundingBox())!.y - (await entryPane(page).boundingBox())!.y).toBeGreaterThan(100);

  await icon.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  await expect(send(page)).toHaveCount(0);
  await expect.poll(async () => (await entryPane(page).boundingBox())!.x - (await reader.boundingBox())!.x).toBeGreaterThan(100);
});

test('every button reached with Tab shows a ring', async ({ page }) => {
  await openWords(page, 14);
  await front(readerPane(page)).getByRole('link', { name: 'Tavish 2:1' }).click();
  await frontName(entryPane(page)).click();
  const seen = new Set<string>();
  for (let i = 0; i < 90; i++) {
    await page.keyboard.press('Tab');
    const at = await page.evaluate(() => {
      const el = document.activeElement;
      if (!(el instanceof HTMLButtonElement)) return null;
      const style = getComputedStyle(el);
      return { kind: el.className.split(' ')[0], ring: style.outlineStyle === 'solid' && parseFloat(style.outlineWidth) >= 2 };
    });
    if (!at) continue;
    expect(at.ring, `a ring on ${at.kind}`).toBe(true);
    seen.add(at.kind);
  }
  // the tab text is not a Tab stop: the keys above put the keyboard on it, and their tests see its ring
  expect([...seen].sort()).toEqual(expect.arrayContaining(['app', 'chip-name', 'chip-x', 'count', 'ib']));
});
