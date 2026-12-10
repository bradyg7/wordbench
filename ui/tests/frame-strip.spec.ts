import { expect, test, type Page } from '@playwright/test';
import { standIn, wbDo } from './frame-bridge';

// design/features/frame, ticket S10: the strip moves to any edge or hides (item F26). Which edge a pointer means and what
// each `strip` line does are tested in ui/unit/stripplan.test.ts and ui/unit/lines.test.ts; these only check the screen is
// wired to them, at desktop width, with real mouse drags. Made-up words, no scripture.

type Edge = 'left' | 'right' | 'top' | 'bottom';

declare global {
  interface Window { resized?: string[]; heldBy?: number }
}

const VIEW = { width: 1440, height: 900 };
const strip = (page: Page) => page.locator('.strip');
const grid = (page: Page) => page.locator('.grid');
const reader = (page: Page) => page.locator('.tab-content[data-app="reader"]');
const trailButton = (page: Page) => page.locator('[data-trail-button]');
const trail = (page: Page) => page.locator('.trail');
const kept = (page: Page) => page.evaluate(() => {
  const { settings } = JSON.parse(localStorage.getItem('wb.shell.arrangement') ?? '{}') as { settings?: { stripSide?: string; stripHidden?: boolean } };
  return [settings?.stripSide, settings?.stripHidden];
});
const box = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!;

/** An empty part of the strip on its edge: far from its buttons, which run from the top or sit in the middle. */
const emptyOf: Record<Edge, { x: number; y: number }> = { left: { x: 22, y: 600 }, right: { x: 1418, y: 600 }, top: { x: 200, y: 22 }, bottom: { x: 200, y: 878 } };
/** A point 40 px in from the middle of each edge. */
const near: Record<Edge, { x: number; y: number }> = { left: { x: 40, y: 450 }, right: { x: 1400, y: 450 }, top: { x: 720, y: 40 }, bottom: { x: 720, y: 860 } };
const MIDDLE = { x: 720, y: 450 };

/** Presses an empty part of the strip on `from` and moves to each point in turn; the button is left down. */
async function carry(page: Page, from: Edge, ...to: { x: number; y: number }[]): Promise<void> {
  await page.mouse.move(emptyOf[from].x, emptyOf[from].y);
  await page.mouse.down();
  for (const point of to) await page.mouse.move(point.x, point.y, { steps: 5 });
}

/** The strip has its own space along `edge`, the whole length of it, and the grid has all the rest: nothing is covered. */
async function onEdge(page: Page, edge: Edge): Promise<void> {
  const wanted = {
    left: { strip: [0, 0, 44, VIEW.height], grid: [44, 0, VIEW.width - 44, VIEW.height] },
    right: { strip: [VIEW.width - 44, 0, 44, VIEW.height], grid: [0, 0, VIEW.width - 44, VIEW.height] },
    top: { strip: [0, 0, VIEW.width, 44], grid: [0, 44, VIEW.width, VIEW.height - 44] },
    bottom: { strip: [0, VIEW.height - 44, VIEW.width, 44], grid: [0, 0, VIEW.width, VIEW.height - 44] },
  }[edge];
  const sizes = async (selector: string) => { const b = await box(page, selector); return [b.x, b.y, b.width, b.height]; };
  await expect.poll(() => sizes('.strip')).toEqual(wanted.strip);
  await expect.poll(() => sizes('.grid')).toEqual(wanted.grid);
  // the panes are inside the grid, and reach its far corner
  await expect.poll(() => page.evaluate(() => {
    const frame = document.querySelector('.grid')!.getBoundingClientRect();
    const panes = [...document.querySelectorAll('.pane')].map((pane) => pane.getBoundingClientRect());
    return [Math.min(...panes.map((p) => p.left - frame.left)), Math.min(...panes.map((p) => p.top - frame.top)),
      frame.right - Math.max(...panes.map((p) => p.right)), frame.bottom - Math.max(...panes.map((p) => p.bottom))];
  })).toEqual([0, 0, 0, 0]);
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(VIEW);
  await standIn(page);
  await page.goto('/shell.html?test');
  await expect(reader(page)).toBeVisible();
});

test('the strip drags to any edge by an empty part of it, stays there, and comes back there (F26, F23)', async ({ page }) => {
  await onEdge(page, 'left');
  let from: Edge = 'left';
  for (const to of ['top', 'right', 'bottom', 'left'] as const) {
    await carry(page, from, near[to]);
    // it shows there before the button is let go, and is not kept yet
    await onEdge(page, to);
    expect((await kept(page))[0] ?? 'left').toBe(from);
    await page.mouse.up();
    await onEdge(page, to);
    expect(await kept(page)).toEqual([to, false]);
    from = to;
  }
  await carry(page, 'left', near.bottom);
  await page.mouse.up();
  await page.reload();
  await onEdge(page, 'bottom');
});

test('on the left or right the icons run down from the top; on the top or bottom they are a centred row (F26)', async ({ page }) => {
  const icons = () => page.locator('.strip .app').evaluateAll((buttons) => buttons.map((button) => {
    const b = button.getBoundingClientRect();
    return { left: b.left, right: b.right, top: b.top, bottom: b.bottom };
  }));
  for (const edge of ['right', 'left'] as const) {
    await wbDo(page, `strip ${edge}`);
    await onEdge(page, edge);
    const all = await icons();
    expect(all[0].top).toBe(8);
    expect(new Set(all.map((icon) => icon.left)).size).toBe(1);
    expect(all[1].top).toBeGreaterThan(all[0].bottom);
  }
  for (const edge of ['top', 'bottom'] as const) {
    await wbDo(page, `strip ${edge}`);
    await onEdge(page, edge);
    const all = await icons();
    expect(new Set(all.map((icon) => icon.top)).size).toBe(1);
    expect(all[1].left).toBeGreaterThan(all[0].right);
    expect((all[0].left + all[all.length - 1].right) / 2).toBeCloseTo(VIEW.width / 2, 0);
  }
});

test('away from every edge it shows where it was, and Esc puts it back (F26)', async ({ page }) => {
  await carry(page, 'left', near.top);
  await onEdge(page, 'top');
  await page.mouse.move(MIDDLE.x, MIDDLE.y, { steps: 5 });
  await onEdge(page, 'left');
  await page.mouse.move(near.right.x, near.right.y, { steps: 5 });
  await onEdge(page, 'right');
  await page.keyboard.press('Escape');
  await onEdge(page, 'left');
  // the button is still down: moving on and letting go move nothing
  await page.mouse.move(near.bottom.x, near.bottom.y, { steps: 5 });
  await page.mouse.up();
  await onEdge(page, 'left');
  expect((await kept(page))[0] ?? 'left').toBe('left');
});

test('a carry the browser takes the pointer from puts the strip back, and letting go later moves nothing (F26)', async ({ page }) => {
  await page.evaluate(() => document.querySelector('.strip')!.addEventListener('pointerdown', (e) => { window.heldBy = (e as PointerEvent).pointerId; }));
  await carry(page, 'left', near.top);
  await onEdge(page, 'top');
  await page.evaluate(() => document.querySelector('.strip')!.releasePointerCapture(window.heldBy!));
  // the browser tells the page the pointer is lost with the next move
  await page.mouse.move(near.top.x + 5, near.top.y);
  await onEdge(page, 'left');
  await page.mouse.up();
  await onEdge(page, 'left');
  expect((await kept(page))[0] ?? 'left').toBe('left');
});

test('a carry the window loses the focus in puts the strip back (F26)', async ({ page }) => {
  await carry(page, 'left', near.top);
  await onEdge(page, 'top');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await onEdge(page, 'left');
  await page.mouse.up();
  await onEdge(page, 'left');
});

test('while the strip is dragged the frame\'s keys do nothing, and the Esc that takes it back does not also end full screen (F26)', async ({ page }) => {
  // full screen needs a second pane
  await page.locator('.reading .w').first().click();
  await page.keyboard.press('Control+Enter');
  await expect(grid(page)).toHaveClass(/\bfull\b/);
  await carry(page, 'left', near.top);
  await page.keyboard.press('Control+Enter');
  await expect(grid(page)).toHaveClass(/\bfull\b/);
  await page.keyboard.press('Escape');
  await onEdge(page, 'left');
  await expect(grid(page)).toHaveClass(/\bfull\b/);
  await page.mouse.up();
  await page.keyboard.press('Escape');
  await expect(grid(page)).not.toHaveClass(/\bfull\b/);
});

test('the text keeps its size while the strip is dragged and reflows once on letting go (F26)', async ({ page }) => {
  await page.evaluate(() => {
    window.resized = [];
    const content = document.querySelector('.tab-content[data-app="reader"]')!;
    new ResizeObserver(([entry]) => { window.resized!.push(`${entry.contentRect.width}x${entry.contentRect.height}`); }).observe(content);
  });
  await expect.poll(() => page.evaluate(() => window.resized!.length)).toBe(1);
  const size = () => reader(page).evaluate((el) => [(el as HTMLElement).offsetWidth, (el as HTMLElement).offsetHeight]);
  const was = await size();
  await carry(page, 'left', near.top, near.right, near.bottom);
  await onEdge(page, 'bottom');
  expect(await size()).toEqual(was);
  await page.mouse.up();
  await expect.poll(size).toEqual([VIEW.width, was[1] - 44]);
  expect(await page.evaluate(() => window.resized!.length)).toBe(2);
});

test('a click on the empty strip, or a drag begun on one of its buttons, moves nothing (F26)', async ({ page }) => {
  // 12 px from the bottom edge, 22 from the left: as a drag this would put it on the bottom
  await page.mouse.click(22, 888);
  await onEdge(page, 'left');
  await page.mouse.move(22, 888);
  await page.mouse.down();
  await page.mouse.move(24, 889);
  await page.mouse.up();
  await onEdge(page, 'left');
  const icon = await box(page, '.strip .app >> nth=0');
  await page.mouse.move(icon.x + icon.width / 2, icon.y + icon.height / 2);
  await page.mouse.down();
  await page.mouse.move(near.top.x, near.top.y, { steps: 5 });
  await onEdge(page, 'left');
  await page.mouse.up();
  await onEdge(page, 'left');
});

test('dragging the strip across the text selects none of it (F26)', async ({ page }) => {
  await carry(page, 'left', { x: 200, y: 200 }, { x: 600, y: 500 });
  await page.mouse.up();
  expect(await page.evaluate(() => getSelection()!.toString())).toBe('');
});

test('a strip line takes a drag of the strip back before it acts (F26)', async ({ page }) => {
  await carry(page, 'left', near.top);
  await onEdge(page, 'top');
  expect(await wbDo(page, 'strip right')).toMatchObject({ ok: true, said: 'strip: right' });
  await onEdge(page, 'right');
  await page.mouse.move(near.bottom.x, near.bottom.y, { steps: 5 });
  await page.mouse.up();
  await onEdge(page, 'right');
  expect(await kept(page)).toEqual(['right', false]);
});

test('hidden, the panes take its space and the keys still work; it is kept hidden, and shows where it was (F26)', async ({ page }) => {
  await page.locator('.reading .w').first().click();
  await expect(page.locator('.pane')).toHaveCount(2);
  await wbDo(page, 'strip top');
  expect(await wbDo(page, 'strip hide')).toMatchObject({ ok: true, said: 'strip: hidden' });
  await expect(strip(page)).toBeHidden();
  await expect.poll(async () => { const b = await box(page, '.grid'); return [b.x, b.y, b.width, b.height]; }).toEqual([0, 0, VIEW.width, VIEW.height]);
  await page.keyboard.press('Control+w');
  await expect(page.locator('.pane')).toHaveCount(1);
  await page.keyboard.press('Control+Shift+T');
  await expect(page.locator('.pane')).toHaveCount(2);
  await page.reload();
  await expect(reader(page)).toBeVisible();
  await expect(strip(page)).toBeHidden();
  expect(await kept(page)).toEqual(['top', true]);
  expect(await wbDo(page, 'strip show')).toMatchObject({ ok: true, said: 'strip: top' });
  await onEdge(page, 'top');
});

test('the trail list opens beside the strip, whichever edge it is on, and a strip line closes it (F26, F18)', async ({ page }) => {
  for (const edge of ['left', 'right', 'top', 'bottom'] as const) {
    await wbDo(page, `strip ${edge}`);
    await expect(trail(page)).toHaveCount(0);
    await onEdge(page, edge);
    await trailButton(page).click();
    const list = await box(page, '.trail');
    const frame = await box(page, '.grid');
    const button = await box(page, '[data-trail-button]');
    if (edge === 'left') expect([list.x, list.y]).toEqual([frame.x, frame.y]);
    if (edge === 'right') expect([list.x + list.width, list.y]).toEqual([frame.x + frame.width, frame.y]);
    if (edge === 'top') expect([list.x, list.y]).toEqual([button.x, frame.y]);
    if (edge === 'bottom') expect([list.x, list.y + list.height]).toEqual([button.x, frame.y + frame.height]);
  }
});
