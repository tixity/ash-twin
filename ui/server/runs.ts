import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createWriteStream, existsSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { EventEmitter } from 'node:events';
import type { Run, RunStatus, RunSummary } from '../src/types';

const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const RUNS_ROOT = join(REPO_ROOT, 'runs');

interface Session {
  run: Run;
  bus: EventEmitter;
  child: ChildProcessWithoutNullStreams | null;
  stdoutPath: string;
  summaryPath: string;
  reportDir: string;
}

const sessions = new Map<string, Session>();

export function getSession(id: string) {
  return sessions.get(id);
}

async function writeMeta(session: Session) {
  await writeFile(
    join(RUNS_ROOT, session.run.id, 'meta.json'),
    JSON.stringify(session.run, null, 2),
  );
}

function buildGrep(ids: number[]): string {
  if (ids.length === 1) return `ID: ${ids[0]} `;
  return `ID: (${ids.join('|')}) `;
}

async function parseSummary(jsonPath: string): Promise<RunSummary | null> {
  if (!existsSync(jsonPath)) return null;
  try {
    const raw = JSON.parse(await readFile(jsonPath, 'utf8'));
    const s = raw.stats ?? {};
    return {
      passed:  Number(s.expected ?? 0),
      failed:  Number(s.unexpected ?? 0),
      skipped: Number(s.skipped ?? 0),
      flaky:   Number(s.flaky ?? 0),
    };
  } catch {
    return null;
  }
}

export interface RunOptions { headed?: boolean }

export async function startRun(projects: string[], ids: number[], opts: RunOptions = {}): Promise<Run> {
  const id = randomUUID();
  const runDir = join(RUNS_ROOT, id);
  const reportDir = join(runDir, 'report');
  const stdoutPath = join(runDir, 'stdout.log');
  const summaryPath = join(runDir, 'summary.json');
  await mkdir(reportDir, { recursive: true });

  const run: Run = {
    id,
    startedAt:  new Date().toISOString(),
    finishedAt: null,
    projects:   [...projects],
    ids:        [...ids].sort((a, b) => a - b),
    headed:     !!opts.headed,
    status:     'running',
    summary:    null,
    reportPath: `/api/runs/${id}/report/index.html`,
  };

  const session: Session = {
    run,
    bus:        new EventEmitter(),
    child:      null,
    stdoutPath,
    summaryPath,
    reportDir,
  };
  sessions.set(id, session);
  await writeMeta(session);

  const reporterPath = fileURLToPath(new URL('./reporter.cjs', import.meta.url));
  const args = [
    'playwright', 'test',
    ...projects.map((p) => `--project=${p}`),
    `--grep=${buildGrep(ids)}`,
    `--reporter=list,html,json,${reporterPath}`,
    ...(opts.headed ? ['--headed'] : []),
  ];
  const env = {
    ...process.env,
    FORCE_COLOR: '0',
    PLAYWRIGHT_HTML_REPORT:       reportDir,
    PLAYWRIGHT_HTML_OPEN:         'never',
    PLAYWRIGHT_JSON_OUTPUT_NAME:  summaryPath,
  };

  const child = spawn('npx', args, { cwd: REPO_ROOT, env });
  session.child = child;

  const logFile = createWriteStream(stdoutPath, { flags: 'a' });

  const ASH_LINE = /^__ASH_(PLAN|TEST)__ (.+)$/;

  const wire = (stream: NodeJS.ReadableStream, kind: 'out' | 'err') => {
    const rl = createInterface({ input: stream });
    rl.on('line', (line) => {
      const m = ASH_LINE.exec(line);
      if (m) {
        try {
          const payload = JSON.parse(m[2]);
          if (m[1] === 'PLAN') {
            session.bus.emit('event', { type: 'plan', items: payload });
          } else {
            session.bus.emit('event', { type: 'test', ...payload });
          }
        } catch { /* ignore malformed sentinel */ }
        return;
      }
      logFile.write(line + '\n');
      session.bus.emit('event', { type: 'log', line, stream: kind });
    });
  };
  wire(child.stdout, 'out');
  wire(child.stderr, 'err');

  child.on('close', async (code, signal) => {
    logFile.end();
    const summary = await parseSummary(summaryPath);
    let status: RunStatus;
    if (signal === 'SIGINT' || signal === 'SIGTERM') status = 'cancelled';
    else if (code === 0) status = 'passed';
    else if (code === null) status = 'error';
    else status = 'failed';

    run.status     = status;
    run.summary    = summary;
    run.finishedAt = new Date().toISOString();
    await writeMeta(session);
    session.bus.emit('event', { type: 'done', status, summary });
  });

  return run;
}

export function cancelRun(id: string) {
  const s = sessions.get(id);
  if (s?.child && !s.child.killed) s.child.kill('SIGINT');
}

function normalizeRun(raw: any): Run {
  const projects: string[] = Array.isArray(raw.projects)
    ? raw.projects
    : raw.project ? [raw.project] : [];
  return {
    id:         String(raw.id ?? ''),
    startedAt:  String(raw.startedAt ?? new Date(0).toISOString()),
    finishedAt: raw.finishedAt ?? null,
    projects,
    ids:        Array.isArray(raw.ids) ? raw.ids : [],
    headed:     !!raw.headed,
    status:     (raw.status ?? 'error') as Run['status'],
    summary:    raw.summary ?? null,
    reportPath: raw.reportPath ?? null,
  };
}

export async function listRuns(): Promise<Run[]> {
  if (!existsSync(RUNS_ROOT)) return [];
  const dirs = await readdir(RUNS_ROOT);
  const runs: Run[] = [];
  for (const d of dirs) {
    try {
      const raw = await readFile(join(RUNS_ROOT, d, 'meta.json'), 'utf8');
      runs.push(normalizeRun(JSON.parse(raw)));
    } catch {}
  }
  return runs.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

export async function readStdout(id: string): Promise<string> {
  try { return await readFile(join(RUNS_ROOT, id, 'stdout.log'), 'utf8'); }
  catch { return ''; }
}

export function reportDirFor(id: string) {
  return join(RUNS_ROOT, id, 'report');
}

export async function deleteRun(id: string): Promise<boolean> {
  const dir = join(RUNS_ROOT, id);
  if (!dir.startsWith(RUNS_ROOT) || !existsSync(dir)) return false;
  const session = sessions.get(id);
  if (session?.child && !session.child.killed) session.child.kill('SIGINT');
  sessions.delete(id);
  await rm(dir, { recursive: true, force: true });
  return true;
}
