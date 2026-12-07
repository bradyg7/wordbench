import { expect, test, type Page } from '@playwright/test';

// DESIGN_STANDARDS.md, Readable: anything clicked or tapped is at least 24 × 24 px (WCAG 2.5.8). The frame shell is its
// own page, which axe.spec.ts does not open, so this walks the shell through each state that shows controls and measures
// every visible one (the S4 retro, 2026-12-07: a 14 px target reached review). A new shell control that opens on its own
// (a menu, a picture, a list) adds its state here. Links and words inside a line of text are inline targets, which WCAG leaves out.

const TARGETS = 'button, [role="button"], [role="tab"], [role="menuitem"], [role="option"], a[href], input, select, textarea, .grip';

/** Every visible target smaller than 24 × 24 px, named by its label or class, with its size. */
const small = (page: Page) => page.evaluate((selector) => {
  const out: string[] = [];
  document.querySelectorAll<HTMLElement>(selector).forEach((el) => {
    const r = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    // a link inside a line of text is an inline target, which WCAG 2.5.8 leaves out
    if (r.width === 0 || r.height === 0 || style.visibility === 'hidden' || style.display === 'inline') return;
    if (r.width < 24 || r.height < 24) {
      const name = el.getAttribute('aria-label') ?? el.getAttribute('title') ?? el.textContent?.trim() ?? '';
      out.push(`${el.tagName.toLowerCase()}.${el.className} "${name}" ${Math.round(r.width)}×${Math.round(r.height)}`);
    }
  });
  return out;
}, TARGETS);

// Known gaps, kept as axe.spec.ts keeps its list: each exists only until the design fixes it, the list may only shrink
// (a new entry needs the person's go-ahead), and a fixed one must be removed so the list cannot go stale.
// Send to at phone width (the person, 2026-12-07; docs/turnaround-parked.md): three panes side by side draw 21 to 42 px
// wide in the picture, so its bands (a third of each, F14) are 7 to 14 px. Fixing it is a design call, not a size tweak.
interface Known { project: string; state: string; target: string }
const KNOWN: Known[] = [{ project: 'webkit-phone', state: 'Send to open', target: 'button.send-zone' }];

/** Checks the small targets found in one state: none but the known ones, and every known one still there. */
async function expectTargets(page: Page, project: string, state: string): Promise<void> {
  const known = KNOWN.filter((k) => k.project === project && k.state === state);
  const found = await small(page);
  const fresh = found.filter((f) => !known.some((k) => f.startsWith(`${k.target} `)));
  expect(fresh, `${state}: targets under 24 × 24 px`).toEqual([]);
  const gone = known.filter((k) => !found.some((f) => f.startsWith(`${k.target} `)));
  expect(gone, `${state}: fixed, so remove these from KNOWN`).toEqual([]);
}

const panes = (page: Page) => page.locator('.pane');
const word = (page: Page, n: number) => page.locator('.reading .w').nth(n);

/** Opens n different words of the reader, each as a tab of the pane beside it, so the count shows. */
async function openWords(page: Page, n: number): Promise<void> {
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
}

test.beforeEach(async ({ page }) => {
  await page.goto('/shell.html');
  await expect(panes(page)).toHaveCount(1);
});

test('every control the shell shows is at least 24 by 24 px: the rows, the strip, the tab list, a menu and Send to', async ({ page }, info) => {
  await expectTargets(page, info.project.name, 'one pane');

  await openWords(page, 14);
  await page.getByRole('button', { name: 'Notes' }).click();
  await expect(panes(page)).toHaveCount(3);
  const entry = panes(page).filter({ has: page.locator('.tab-content[data-app="entry"]') });
  await expect(entry.getByRole('button', { name: /^Every tab in this pane/ })).toBeVisible();
  await expectTargets(page, info.project.name, 'three panes, a full row with its count, Send-to icons');

  await entry.getByRole('button', { name: /^Every tab in this pane/ }).click();
  await expect(entry.locator('.tab-list')).toBeVisible();
  await expectTargets(page, info.project.name, 'the tab list open');
  await page.keyboard.press('Escape');
  await expect(entry.locator('.tab-list')).toHaveCount(0);

  await page.getByRole('button', { name: 'Notes' }).click({ button: 'right' });
  await expect(page.getByRole('menuitem', { name: 'New one' })).toBeVisible();
  await expectTargets(page, info.project.name, 'the strip\'s menu open');
  await page.keyboard.press('Escape');

  await entry.locator('[data-close-pane]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.ask')).toBeVisible();
  await expectTargets(page, info.project.name, 'Close all? open');
  await page.keyboard.press('Escape');
  await expect(page.locator('.ask')).toHaveCount(0);

  // a pane this narrow has no room for Send to (rowplan.ts), so the window is widened for it
  await page.setViewportSize({ width: 900, height: page.viewportSize()!.height });
  await entry.locator('[data-send]').click();
  await expect(page.locator('.send')).toBeVisible();
  await expectTargets(page, info.project.name, 'Send to open');
});
