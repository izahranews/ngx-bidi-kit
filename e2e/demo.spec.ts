/*
 * Real rendering in Chromium. jsdom (unit tests) has no layout engine: it cannot tell whether a
 * value is DISPLAYED reversed. Here we measure where each character lands on screen.
 */
import { Page, expect, test } from '@playwright/test';

/** The characters of an element in the order they appear on screen, left to right. */
async function visualOrder(page: Page, testId: string): Promise<string> {
  return page.locator(`[data-test="${testId}"]`).evaluate((el) => {
    const node = el.firstChild as Text;
    const chars: { c: string; x: number }[] = [];
    for (let i = 0; i < node.length; i++) {
      const range = document.createRange();
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const r = range.getBoundingClientRect();
      if (r.width > 0) chars.push({ c: node.data[i], x: r.left + r.width / 2 });
    }
    return chars.sort((a, b) => a.x - b.x).map((p) => p.c).join('');
  });
}

const logical = (s: string) => s; // spaces have a width: they are measured like the other characters
const VALUES: [string, string][] = [
  ['datetime', '30/09/2026 14:05'],
  ['progress', '0 %'],
  ['phone', '+212 6 12 34 56 78'],
  ['ref', 'INV-2026-0042'],
  ['ip', '::1'],
];

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    // first visit, English browser: the kit must start in English
    Object.defineProperty(navigator, 'languages', { get: () => ['en-US'] });
  });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
});

test('switching language changes <html lang dir> without reloading, and is remembered', async ({ page }) => {
  let navigations = 0;
  page.on('framenavigated', () => navigations++);
  await page.click('[data-test="lang-ar"]');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('h1')).toHaveText('عرض ngx-bidi-kit');
  await expect(page.locator('[data-test="lang-ar"]')).toHaveAttribute('aria-pressed', 'true');
  expect(navigations).toBe(0);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
});

test('in a left-to-right page, every value reads as typed', async ({ page }) => {
  for (const [id, text] of VALUES) {
    expect(await visualOrder(page, `raw-${id}`), id).toBe(logical(text));
    expect(await visualOrder(page, `ltr-${id}`), id).toBe(logical(text));
  }
});

test('in Arabic: without the kit the values turn around; with [bkLtr] they read as typed', async ({ page }) => {
  await page.click('[data-test="lang-ar"]');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  const reversed: string[] = [];
  for (const [id, text] of VALUES) {
    expect(await visualOrder(page, `ltr-${id}`), `with the kit: ${id}`).toBe(logical(text));
    if ((await visualOrder(page, `raw-${id}`)) !== logical(text)) reversed.push(id);
  }
  // the problem is real in a real browser (if Chromium ever stops reversing, this tells us)
  expect(reversed).toEqual(expect.arrayContaining(['datetime', 'progress', 'ip']));
});

test('Arabic formats: Latin digits, Gregorian year, no Arabic-Indic digit anywhere on the page', async ({ page }) => {
  await page.click('[data-test="lang-ar"]');
  await expect(page.locator('[data-test="fmt-number"]')).toHaveText('1,234,567.891');
  await expect(page.locator('[data-test="fmt-money"]')).toContainText('1,234.50');
  await expect(page.locator('[data-test="fmt-money"]')).toContainText('د.م.');
  await expect(page.locator('[data-test="fmt-money-unknown"]')).toHaveText('1,234.50');
  await expect(page.locator('[data-test="fmt-long"]')).toContainText('سبتمبر 2026');
  const body = await page.locator('body').innerText();
  expect(body).not.toMatch(/[٠-٩۰-۹]/);
});

test('French formats follow the switch', async ({ page }) => {
  await page.click('[data-test="lang-fr"]');
  await expect(page.locator('[data-test="fmt-number"]')).toHaveText('1 234 567,891');
  await expect(page.locator('[data-test="fmt-datetime"]')).toHaveText('30/09/2026 14:05');
  await expect(page.locator('[data-test="fmt-long"]')).toHaveText('30 septembre 2026');
});

async function menuEdges(page: Page) {
  await page.click('[data-test="menu-trigger"]');
  const menu = page.locator('[data-test="menu"]');
  await expect(menu).toBeVisible();
  const t = (await page.locator('[data-test="menu-trigger"]').boundingBox())!;
  const m = (await menu.boundingBox())!;
  await page.keyboard.press('Escape');
  return { t, m, width: page.viewportSize()!.width };
}

test('the CDK menu opens on the correct side after a switch to Arabic (no reload)', async ({ page }) => {
  const ltr = await menuEdges(page);
  expect(Math.abs(ltr.m.x - ltr.t.x)).toBeLessThan(2); // left edges aligned in LTR
  await page.click('[data-test="lang-ar"]');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  const rtl = await menuEdges(page);
  expect(Math.abs(rtl.m.x + rtl.m.width - (rtl.t.x + rtl.t.width))).toBeLessThan(2); // right edges aligned in RTL
  expect(rtl.m.x).toBeGreaterThanOrEqual(0);
  expect(rtl.m.x + rtl.m.width).toBeLessThanOrEqual(rtl.width);
});

test('no horizontal scrolling on a phone, in all three languages', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  for (const lang of ['en', 'fr', 'ar']) {
    await page.click(`[data-test="lang-${lang}"]`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, lang).toBeLessThanOrEqual(0);
  }
});
