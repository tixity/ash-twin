import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const REPO_ROOT     = fileURLToPath(new URL('../..', import.meta.url));
const SETTINGS_PATH = join(REPO_ROOT, 'runs', 'settings.json');

export type TraceMode      = 'off' | 'on' | 'on-first-retry' | 'retain-on-failure';
export type VideoMode      = 'off' | 'on' | 'retain-on-failure' | 'on-first-retry';
export type ScreenshotMode = 'off' | 'on' | 'only-on-failure';
export type RetentionMode  = 'off' | 'keep-last';

export interface Settings {
  version: 1;

  workers:           number;
  timeout:           number;   // per-test, ms
  retries:           number;
  headed:            boolean;
  actionTimeout:     number;
  navigationTimeout: number;

  trace:      TraceMode;
  video:      VideoMode;
  screenshot: ScreenshotMode;

  retention: {
    mode: RetentionMode;
    keep: number;
  };
}

export const DEFAULTS: Settings = {
  version: 1,

  workers:           1,
  timeout:           60_000,
  retries:           0,
  headed:            false,
  actionTimeout:     30_000,
  navigationTimeout: 60_000,

  trace:      'on-first-retry',
  video:      'retain-on-failure',
  screenshot: 'only-on-failure',

  retention: { mode: 'off', keep: 100 },
};

function sanitize(raw: unknown): Settings {
  const base = structuredClone(DEFAULTS);
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as any;

  // Legacy { source, value } shape: unwrap to plain values.
  const unwrap = (v: unknown) => {
    if (v && typeof v === 'object' && 'value' in (v as any)) return (v as any).value;
    return v;
  };

  const copy = {
    workers:           unwrap(r.workers           ?? r.runtime?.workers),
    timeout:           unwrap(r.timeout           ?? r.runtime?.timeout),
    retries:           unwrap(r.retries           ?? r.runtime?.retries),
    headed:            unwrap(r.headed            ?? r.runtime?.headed),
    actionTimeout:     unwrap(r.actionTimeout     ?? r.runtime?.actionTimeout),
    navigationTimeout: unwrap(r.navigationTimeout ?? r.runtime?.navigationTimeout),
    trace:             unwrap(r.trace             ?? r.capture?.trace),
    video:             unwrap(r.video             ?? r.capture?.video),
    screenshot:        unwrap(r.screenshot        ?? r.capture?.screenshot),
    retention: {
      mode: unwrap(r.retention?.mode),
      keep: unwrap(r.retention?.keep),
    },
  } as Partial<Settings>;

  const out = { ...base } as Settings;
  for (const k of ['workers','timeout','retries','actionTimeout','navigationTimeout'] as const) {
    if (typeof copy[k] === 'number' && !Number.isNaN(copy[k])) (out as any)[k] = copy[k];
  }
  if (typeof copy.headed === 'boolean') out.headed = copy.headed;
  if (typeof copy.trace      === 'string') out.trace      = copy.trace      as TraceMode;
  if (typeof copy.video      === 'string') out.video      = copy.video      as VideoMode;
  if (typeof copy.screenshot === 'string') out.screenshot = copy.screenshot as ScreenshotMode;
  if (copy.retention) {
    if (typeof copy.retention.mode === 'string') out.retention.mode = copy.retention.mode as RetentionMode;
    if (typeof copy.retention.keep === 'number') out.retention.keep = copy.retention.keep;
  }
  return out;
}

export function loadSettings(): Settings {
  if (!existsSync(SETTINGS_PATH)) return structuredClone(DEFAULTS);
  try {
    return sanitize(JSON.parse(readFileSync(SETTINGS_PATH, 'utf8')));
  } catch {
    return structuredClone(DEFAULTS);
  }
}

export function writeSettings(next: Settings): Settings {
  const clean = sanitize(next);
  mkdirSync(dirname(SETTINGS_PATH), { recursive: true });
  writeFileSync(SETTINGS_PATH, JSON.stringify(clean, null, 2));
  return clean;
}
