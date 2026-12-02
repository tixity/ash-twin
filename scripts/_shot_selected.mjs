import { chromium } from '@playwright/test';

const url   = process.argv[2];
const theme = process.argv[3] || 'dark';
const out   = process.argv[4];

const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
await page.goto(url, { waitUntil: 'networkidle' });
await page.evaluate((t) => {
  document.documentElement.setAttribute('data-theme', t);
  localStorage.setItem('ash-twin.theme', t);
}, theme);
await page.waitForTimeout(300);

// select a few tests to make the selbar visible
await page.evaluate(() => {
  const checks = Array.from(document.querySelectorAll('tr.arow')).slice(0, 5);
  for (const el of checks) el.click();
});
await page.waitForTimeout(400);
await page.screenshot({ path: out, fullPage: false });
await browser.close();
console.log('saved', out);
