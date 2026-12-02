import type { Browser, BrowserContext, Page } from '@playwright/test';

// Simulates a browser restart: capture the context's cookies + storage now,
// close the context, open a fresh one, restore the captured state. The
// resulting context has never seen a live navigation — only persisted state
// survives, which is exactly what a real browser restart preserves.
//
// Use this to verify a cookie is truly persistent across sessions (has an
// expires date and isn't a session cookie in disguise).
export async function reopenCold(
  browser: Browser,
  ctx:     BrowserContext,
  opts:    { baseURL: string },
): Promise<{ ctx: BrowserContext; page: Page }> {
  const state = await ctx.storageState();
  await ctx.close();
  const cold = await browser.newContext({
    baseURL:           opts.baseURL,
    ignoreHTTPSErrors: true,
    storageState:      state,
  });
  const page = await cold.newPage();
  return { ctx: cold, page };
}
