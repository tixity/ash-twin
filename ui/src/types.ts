export interface TestEntry {
  id:       number;
  title:    string;
  category: string;
  file:     string;
}

export interface Project {
  name:            string;
  tenant:          string;
  env:             string;
  matchedTestIds:  number[];
}

export interface RunSummary {
  passed:  number;
  failed:  number;
  skipped: number;
  flaky:   number;
}

export type RunStatus = 'running' | 'passed' | 'failed' | 'cancelled' | 'error';

export interface Run {
  id:         string;
  startedAt:  string;
  finishedAt: string | null;
  projects:   string[];
  ids:        number[];
  headed:     boolean;
  status:     RunStatus;
  summary:    RunSummary | null;
  reportPath: string | null;
}

export interface RunOptions {
  headed?: boolean;
}

export type TestRowStatus =
  | 'pending' | 'running'
  | 'passed'  | 'failed' | 'skipped' | 'timedOut' | 'interrupted';

export interface PlanItem {
  id:      number | null;
  project: string;
  title:   string;
}

export interface TestRow {
  id:        number | null;
  project:   string;
  title:     string;
  status:    TestRowStatus;
  duration?: number;
  error?:    string | null;
}

/* ---------- settings ---------- */
export type TraceMode      = 'off' | 'on' | 'on-first-retry' | 'retain-on-failure';
export type VideoMode      = 'off' | 'on' | 'retain-on-failure' | 'on-first-retry';
export type ScreenshotMode = 'off' | 'on' | 'only-on-failure';
export type RetentionMode  = 'off' | 'keep-last';

export interface Settings {
  version: 1;

  workers:           number;
  timeout:           number;
  retries:           number;
  headed:            boolean;
  actionTimeout:     number;
  navigationTimeout: number;

  trace:      TraceMode;
  video:      VideoMode;
  screenshot: ScreenshotMode;

  retention: { mode: RetentionMode; keep: number };
}

export type RunEvent =
  | { type: 'log';   line: string; stream: 'out' | 'err' }
  | { type: 'plan';  items: PlanItem[] }
  | { type: 'test';  event: 'start'; id: number | null; project: string }
  | { type: 'test';  event: 'end';   id: number | null; project: string;
                      status: TestRowStatus; duration?: number; error?: string | null }
  | { type: 'start'; run: Run }
  | { type: 'done';  status: RunStatus; summary: RunSummary | null };
