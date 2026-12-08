import { expect, test, type Page } from '@playwright/test';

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
type BridgeWindow = Window & { bridge: Bridge; __TAURI_INTERNALS__: unknown };

async function standIn(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const here = window as unknown as BridgeWindow;
    const callbacks = new Map<number, unknown>();
    const bridge: Bridge = { asked: [], replies: {}, next: 1 };
    here.bridge = bridge;
    here.__TAURI_INTERNALS__ = {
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
    const bridge = (window as unknown as BridgeWindow).bridge;
    const call = bridge.next++;
    bridge.listener!({ event: 'wb-do', id: 1, payload: { id: call, line: words } });
    return call;
  }, line);
  const reply = () => page.evaluate((call) => (window as unknown as BridgeWindow).bridge.replies[call] ?? null, id);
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
  await expect.poll(() => page.evaluate(() => !!(window as unknown as BridgeWindow).bridge.listener)).toBe(true);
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
  const asked = await page.evaluate(() => (window as unknown as BridgeWindow).bridge.asked);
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
  expect((await wbDo(page, 'theme dark')).ok).toBe(true);
  await expect(root(page)).toHaveAttribute('data-theme', 'dark');
  expect(await paper(page)).not.toBe(light);
  // kept as it is chosen, not only when the window goes
  expect(await keptTheme(page)).toBe('dark');
  await page.reload();
  await expect(panes(page)).toHaveCount(1);
  await expect(root(page)).toHaveAttribute('data-theme', 'dark');
  expect(await paper(page)).not.toBe(light);
  await expect.poll(() => page.evaluate(() => !!(window as unknown as BridgeWindow).bridge.listener)).toBe(true);
  await wbDo(page, 'theme e-ink');
  await expect(root(page)).toHaveAttribute('data-theme', 'eink');
  await wbDo(page, 'theme system');
  await expect(root(page)).not.toHaveAttribute('data-theme');
  expect(await paper(page)).toBe(light);
});
