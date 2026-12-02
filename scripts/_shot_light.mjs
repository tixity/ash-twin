import { chromium } from '@playwright/test';

const url = process.argv[2] || 'http://localhost:5173';
const out = process.argv[3] || '/tmp/ash-twin-light.png';

const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
await page.goto(url, { waitUntil: 'networkidle' });
await page.evaluate(() => {
  document.documentElement.setAttribute('data-theme', 'light');
  localStorage.setItem('ash-twin.theme', 'light');
});
await page.waitForTimeout(400);
await page.screenshot({ path: out, fullPage: false });
await browser.close();
console.log('saved', out);
