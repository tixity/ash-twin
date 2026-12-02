import { defineConfig } from '@playwright/test';
import 'dotenv/config';
import { loadSettings } from './ui/server/settings';

// Values live in `runs/settings.json`, editable from the UI's Settings tab.
// Seeded with the defaults in `ui/server/settings.ts::DEFAULTS` on first load.
const s = loadSettings();

export default defineConfig({
  testDir: './specs',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : s.retries,
  workers: s.workers,
  timeout: s.timeout,
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    ['json', { outputFile: 'test-results/results.json' }],
    ...(process.env.CI ? [['junit', { outputFile: 'test-results/junit.xml' }] as const] : []),
  ],
  use: {
    ignoreHTTPSErrors: false,
    trace:             s.trace,
    screenshot:        s.screenshot,
    video:             s.video,
    actionTimeout:     s.actionTimeout,
    navigationTimeout: s.navigationTimeout,
    headless:          !s.headed,
    channel: 'chrome'
  },
  // Every tenant/env combo we want to test is a Playwright project. Running
  // `npx playwright test` runs them all in one shot with a combined report;
  // `--project=cca-local` narrows to one.
  projects: [
    {
      name: 'cca-local',
      testDir: './specs',
      testMatch: ['vitality/native/**/*.spec.ts', 'vitality/default/**/*.spec.ts'],
      metadata: { tenant: 'cca', env: 'local' },
    },
    {
      name: 'cca-staging',
      testDir: './specs',
      testMatch: ['vitality/native/**/*.spec.ts', 'vitality/default/**/*.spec.ts', 'payments/**/cybersource_unified.spec.ts', 'pentest/*.spec.ts', 'features/**/*.spec.ts'],
      metadata: { tenant: 'cca', env: 'staging' },
    },
    {
      name: 'theagenda-local',
      testDir: './specs',
      testMatch: ['vitality/native/**/*.spec.ts', 'vitality/capetown/**/*.spec.ts'],
      metadata: { tenant: 'theagenda', env: 'local' },
    },
    {
      name: 'theagenda-staging',
      testDir: './specs',
      testMatch: ['vitality/native/**/*.spec.ts', 'vitality/capetown/**/*.spec.ts', 'pentest/*.spec.ts'],
      metadata: { tenant: 'theagenda', env: 'staging' },
    },
    {
      name: 'adrea-local',
      testDir: './specs',
      testMatch: ['vitality/native/**/*.spec.ts', 'vitality/capetown/**/*.spec.ts'],
      metadata: { tenant: 'adrea', env: 'local' },
    },
    {
      name: 'adrea-staging',
      testDir: './specs',
      testMatch: ['vitality/native/**/*.spec.ts', 'vitality/capetown/**/*.spec.ts', 'pentest/*.spec.ts'],
      metadata: { tenant: 'adrea', env: 'staging' },
    },
    {
      name: 'blublood-local',
      testDir: './specs',
      testMatch: ['vitality/native/**/*.spec.ts', 'vitality/capetown/**/*.spec.ts'],
      metadata: { tenant: 'blublood', env: 'local' },
    },
    {
      name: 'blublood-staging',
      testDir: './specs',
      testMatch: ['vitality/native/**/*.spec.ts', 'vitality/capetown/**/*.spec.ts', 'payments/**/peach.spec.ts', 'pentest/*.spec.ts', 'pentest/blublood/**/*.spec.ts'],
      metadata: { tenant: 'blublood', env: 'staging' },
    },
  ],
});
