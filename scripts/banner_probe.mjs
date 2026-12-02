import { chromium } from '@playwright/test';

const url = process.argv[2] ?? 'https://staging.coca-cola-arena.com';
const host = new URL(url).hostname;

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ baseURL: url, ignoreHTTPSErrors: true });
await ctx.addCookies([
  { name: 'cookieconsent_status', value: 'dismiss', domain: host, path: '/', expires: Math.floor(Date.now() / 1000) + 86400 },
]);
const page = await ctx.newPage();
await page.goto('/');
await page.waitForLoadState('networkidle');

const banner = page.locator('.cc-window, .cc-banner, [data-cc-consent]').first();
const bannerCount = await banner.count();
const bannerVisible = bannerCount > 0 ? await banner.isVisible().catch(() => false) : false;
const cookies = await ctx.cookies();
const target = cookies.filter(c => c.name === 'cookieconsent_status');

console.log(JSON.stringify({
  url,
  host,
  bannerCount,
  bannerVisible,
  cookieconsentCookies: target,
}, null, 2));

await browser.close();
