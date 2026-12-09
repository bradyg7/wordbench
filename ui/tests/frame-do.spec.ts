import { expect, test, type Locator, type Page } from '@playwright/test';

// design/features/frame, ticket S9: `wb do` reaches the shell (items F25, F27). What each line does and prints is tested in
// ui/unit/lines.test.ts; these only check the wiring: inside the desktop app a line arrives as the "wb-do" event, the reply
// goes back with `do_done` and nothing else is asked of Rust, the keyboard follows a line that moved something, and the theme
// set by a line recolours the window and is kept. A stand-in takes the place of the Tauri bridge. Made-up words, no scripture.

interface Bridge {
  /** Every command the page asked of Rust, in order. */
  asked: string[];
  replies: Record<number, unknown>;
  listener?: (event: { event: string; id: number; payload: { id: number; line: string } }) => void;
  next: number;
}
declare global {
  interface Window { bridge?: Bridge; __TAURI_INTERNALS__?: unknown }
}

async function standIn(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const callbacks = new Map<number, unknown>();
    const bridge: Bridge = { asked: [], replies: {}, next: 1 };
    window.bridge = bridge;
    window.__TAURI_INTERNALS__ = {
      transformCallback(callback: unknown) { const id = callbacks.size + 1; callbacks.set(id, callback); return id; },
      invoke(command: string, args: { event?: string; handler?: number; id?: number; reply?: unknown }) {
        bridge.asked.push(command);
        if (command === 'plugin:event|listen' && args.event === 'wb-do') bridge.listener = callbacks.get(args.handler!) as Bridge['listener'];
        if (command === 'do_done') bridge.replies[args.id!] = args.reply;
        return Promise.resolve(1);
      },
    };
  });
}

/** What `wb do <line>` would print: sends the line as the app does and waits for the shell's reply. */
async function wbDo(page: Page, line: string): Promise<{ ok: boolean; said?: string; error?: string }> {
  const id = await page.evaluate((words) => {
    const bridge = window.bridge!;
    const call = bridge.next++;
    bridge.listener!({ event: 'wb-do', id: 1, payload: { id: call, line: words } });
    return call;
  }, line);
  const reply = () => page.evaluate((call) => window.bridge!.replies[call] ?? null, id);
  await expect.poll(reply).not.toBeNull();
  return (await reply()) as { ok: boolean; said?: string; error?: string };
}

const panes = (page: Page) => page.locator('.pane');
const readerPane = (page: Page) => panes(page).filter({ has: page.locator('.tab-content[data-app="reader"]') });
const entryPane = (page: Page) => panes(page).filter({ has: page.locator('.tab-content[data-app="entry"]') });
const front = (page: Page) => page.locator('.pane.focus .tab-content.front');
const root = (page: Page) => page.locator('html');
const keptTheme = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('wb.shell.arrangement') ?? '{}') as { settings?: { theme?: string } }).settings?.theme);
const paper = (page: Page) => panes(page).first().evaluate((el) => getComputedStyle(el).backgroundColor);

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await standIn(page);
  await page.goto('/shell.html');
  await expect(panes(page)).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => !!window.bridge!.listener)).toBe(true);
});

test('a line from `wb do` reaches the shell, which answers, and asks nothing else of Rust', async ({ page }) => {
  await page.locator('.reading .w').first().click();
  await expect(panes(page)).toHaveCount(2);
  const printed = await wbDo(page, 'window');
  expect(printed.ok).toBe(true);
  expect(printed.said).toContain('[reader]');
  expect(printed.said).toContain('closed tabs: 0');
  expect(await wbDo(page, 'strip left')).toEqual({ ok: false, error: expect.stringContaining('not a window command: "strip left"') });
  expect((await wbDo(page, 'pane close')).ok).toBe(true);
  await expect(panes(page)).toHaveCount(1);
  const asked = await page.evaluate(() => window.bridge!.asked);
  expect([...new Set(asked)].sort()).toEqual(['do_done', 'plugin:event|listen']);
});

test('the keyboard follows a line that moved something, and stays put for one that did not', async ({ page }) => {
  await page.locator('.reading .w').first().click();
  await expect(panes(page)).toHaveCount(2);
  const trail = page.getByRole('button', { name: 'Trail', exact: true });
  await trail.focus();
  for (const line of ['window', 'theme dark', ' Theme  Light ', 'move nowhere']) {
    await wbDo(page, line);
    await expect(trail, line).toBeFocused();
  }
  await page.locator('.reading h2').click();
  await expect(readerPane(page)).toHaveClass(/\bfocus\b/);
  await wbDo(page, 'pane next');
  await expect(entryPane(page)).toHaveClass(/\bfocus\b/);
  await expect(front(page)).toBeFocused();
  await expect(front(page)).toHaveCSS('outline-style', 'solid');
});

test('a theme line recolours the window at once, and the choice is kept', async ({ page }) => {
  await expect(root(page)).not.toHaveAttribute('data-theme');
  const light = await paper(page);
  // the scrollbars and the checkbox follow the choice too, not only the system's
  await expect(root(page)).toHaveCSS('color-scheme', 'light dark');
  expect((await wbDo(page, 'theme dark')).ok).toBe(true);
  await expect(root(page)).toHaveAttribute('data-theme', 'dark');
  await expect(root(page)).toHaveCSS('color-scheme', 'dark');
  expect(await paper(page)).not.toBe(light);
  // kept as it is chosen, not only when the window goes
  expect(await keptTheme(page)).toBe('dark');
  await page.reload();
  await expect(panes(page)).toHaveCount(1);
  await expect(root(page)).toHaveAttribute('data-theme', 'dark');
  expect(await paper(page)).not.toBe(light);
  await expect.poll(() => page.evaluate(() => !!window.bridge!.listener)).toBe(true);
  await wbDo(page, 'theme e-ink');
  await expect(root(page)).toHaveAttribute('data-theme', 'eink');
  await expect(root(page)).toHaveCSS('color-scheme', 'light');
  await wbDo(page, 'theme light');
  await expect(root(page)).toHaveCSS('color-scheme', 'light');
  await wbDo(page, 'theme system');
  await expect(root(page)).not.toHaveAttribute('data-theme');
  expect(await paper(page)).toBe(light);
});

test('a line that moves something closes what is open over the panes first; one that moves nothing leaves it', async ({ page }) => {
  const words = page.locator('.reading .w');
  for (let i = 0; i < 14; i++) await words.nth(i).click();
  const pane = entryPane(page);
  const opens: [string, () => Promise<void>, string][] = [
    ['Send to', () => pane.locator('[data-send]').click(), '.send'],
    ['a right-click menu', () => pane.locator('.tab-content.front .links a').first().click({ button: 'right' }), '.menu'],
    ['the strip menu', () => page.getByRole('button', { name: 'Notes', exact: true }).click({ button: 'right' }), '.menu'],
    ['the tab list', () => pane.locator('.count').click(), '.tab-list'],
    ['the "Close all?" box', () => pane.locator('[data-close-pane]').click(), '.ask'],
    ['the trail list', () => page.getByRole('button', { name: 'Trail', exact: true }).click(), '.trail'],
  ];
  for (const [what, open, layer] of opens) {
    await open();
    await expect(page.locator(layer), what).toBeVisible();
    expect((await wbDo(page, 'theme light')).ok).toBe(true);
    await expect(page.locator(layer), `${what} stays for a theme`).toBeVisible();
    expect((await wbDo(page, 'pane next')).ok).toBe(true);
    await expect(page.locator(layer), what).toHaveCount(0);
  }
  await pane.locator('[data-send]').click();
  await expect(page.locator('.send')).toBeVisible();
  expect((await wbDo(page, 'move left')).ok).toBe(true);
  await expect(page.locator('.send')).toHaveCount(0);
});

const middle = async (target: Locator) => {
  const box = (await target.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

test('a line that arrives with the pointer down takes the drag back first, then acts', async ({ page }) => {
  const words = page.locator('.reading .w');
  await words.nth(0).click();
  await words.nth(1).click();
  const pane = entryPane(page);
  const names = await pane.locator('.chip-name').allTextContents();
  const grip = await middle(pane.locator('.grip'));
  const over = await middle(readerPane(page));

  // pressed and not yet moved: nothing starts afterwards
  await page.mouse.move(grip.x, grip.y);
  await page.mouse.down();
  await wbDo(page, 'window');
  await page.mouse.move(over.x, over.y, { steps: 8 });
  await expect(page.locator('.drag-name')).toHaveCount(0);
  await page.mouse.up();

  // a chip held in its row and let go where it is: that is not a click, which would bring it in front
  const front = pane.locator('.tab-content:visible h2');
  await expect(front).toHaveText(names[1]);
  const behind = await middle(pane.locator('.chip-name').first());
  await page.mouse.move(behind.x, behind.y);
  await page.mouse.down();
  await page.mouse.move(behind.x + 12, behind.y, { steps: 3 });
  await wbDo(page, 'window');
  await page.mouse.up();
  await expect(front).toHaveText(names[1]);

  // a chip held in its row: letting go later reorders nothing
  const first = await middle(pane.locator('.chip-name').first());
  const last = await middle(pane.locator('.chip-name').last());
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  await page.mouse.move(first.x + 12, first.y, { steps: 3 });
  await wbDo(page, 'window');
  await page.mouse.move(last.x + 20, last.y, { steps: 8 });
  await page.mouse.up();
  await expect(pane.locator('.chip-name')).toHaveText(names);

  // a hairline: the line stays where it had got to
  const line = await middle(page.locator('.hairline'));
  await page.mouse.move(line.x, line.y);
  await page.mouse.down();
  await wbDo(page, 'window');
  const width = (await pane.boundingBox())!.width;
  await page.mouse.move(line.x - 120, line.y, { steps: 8 });
  expect((await pane.boundingBox())!.width).toBe(width);
  await page.mouse.up();

  // a pane in the air: its name goes, the line acts, and letting go drops nothing
  const again = await middle(pane.locator('.grip'));
  await page.mouse.move(again.x, again.y);
  await page.mouse.down();
  await page.mouse.move(over.x, over.y, { steps: 8 });
  await expect(page.locator('.drag-name')).toBeVisible();
  expect((await wbDo(page, 'tab close')).ok).toBe(true);
  await expect(page.locator('.drag-name')).toHaveCount(0);
  await expect(pane.locator('.tab-content')).toHaveCount(1);
  await page.mouse.up();
  await expect(panes(page)).toHaveCount(2);
});
