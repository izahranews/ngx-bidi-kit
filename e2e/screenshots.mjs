// Screenshots for the visual review: node e2e/screenshots.mjs <out-dir>  (demo served on :4321)
import { chromium } from '@playwright/test';
const out = process.argv[2] ?? 'screenshots';
const browser = await chromium.launch();
for (const scheme of ['light', 'dark']) {
  for (const [w, h, tag] of [[1280, 900, 'desk'], [390, 844, 'phone']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, locale: 'en-US' });
    const page = await ctx.newPage();
    await page.goto('http://localhost:4321/');
    for (const lang of ['en', 'fr', 'ar']) {
      await page.click(`[data-test="lang-${lang}"]`);
      await page.waitForTimeout(150);
      await page.screenshot({ path: `${out}/${scheme}-${tag}-${lang}.png`, fullPage: true });
    }
    // menu open in Arabic
    await page.click('[data-test="menu-trigger"]');
    await page.waitForTimeout(150);
    await page.locator('[data-test="menu"]').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${out}/${scheme}-${tag}-ar-menu.png` });
    await ctx.close();
  }
}
await browser.close();
console.log('done');
