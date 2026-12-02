import { test as base, type Page } from '@playwright/test';

export interface BrowserErrorRecord {
  kind:    'console' | 'pageerror';
  message: string;
  at:      string;   // ISO timestamp
}

/**
 * Buffers customer-page browser errors during the test and attaches them to
 * the report on teardown. Advisory only — tests still pass with errors
 * present. Specs that want to enforce a clean console assert directly:
 *
 *   expect(pageErrors).toEqual([]);
 *
 * Captured signals:
 *   - `console` messages with `type === 'error'` (JS console.error, network
 *     4xx/5xx that surface as red-icon console entries in devtools, etc.)
 *   - `pageerror` events (uncaught exceptions inside the page).
 *
 * Watches `customerPage` only — admin console noise is a separate concern
 * and would force admin login on every test that opts in.
 */
export const consoleFixtures = base.extend<{
  pageErrors: BrowserErrorRecord[];
}, {
  customerPage: Page;
}>({
  pageErrors: async ({ customerPage }, use, testInfo) => {
    const errors: BrowserErrorRecord[] = [];

    customerPage.on('console', m => {
      if (m.type() !== 'error') return;
      errors.push({ kind: 'console', message: m.text(), at: new Date().toISOString() });
    });
    customerPage.on('pageerror', e => {
      errors.push({
        kind: 'pageerror',
        message: `${e.message}${e.stack ? '\n' + e.stack : ''}`,
        at: new Date().toISOString(),
      });
    });

    await use(errors);

    if (errors.length > 0) {
      const body = errors
        .map(e => `[${e.at}] (${e.kind}) ${e.message}`)
        .join('\n\n');
      await testInfo.attach('browser-errors.txt', { body, contentType: 'text/plain' });
      testInfo.annotations.push({
        type: 'browser-errors',
        description: `${errors.length} error(s) captured — see attached browser-errors.txt`,
      });
    }
  },
});
