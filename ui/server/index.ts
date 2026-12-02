import Fastify from 'fastify';
import cors from '@fastify/cors';
import fstatic from '@fastify/static';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import { listTests } from './registry';
import { listProjects } from './projects';
import {
  cancelRun,
  deleteRun,
  getSession,
  listRuns,
  readStdout,
  reportDirFor,
  startRun,
} from './runs';
import { loadSettings, writeSettings, type Settings } from './settings';

const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const BRAND_DIR = join(REPO_ROOT, 'assets', 'brand');
const UI_DIST   = join(REPO_ROOT, 'ui', 'dist');

const PORT = Number(process.env.ASH_TWIN_UI_API_PORT ?? 4321);

const app = Fastify({ logger: { level: 'warn' } });
await app.register(cors, { origin: true });

await app.register(fstatic, {
  root: BRAND_DIR,
  prefix: '/brand/',
});

if (existsSync(UI_DIST)) {
  await app.register(fstatic, {
    root: UI_DIST,
    prefix: '/',
    decorateReply: false,
  });
}

app.get('/api/health', async () => ({ ok: true }));

app.get('/api/tests', async () => listTests());
app.get('/api/projects', async () => listProjects());
app.get('/api/runs', async () => listRuns());

app.get('/api/settings', async () => loadSettings());

app.put('/api/settings', async (req, reply) => {
  const body = req.body as Settings;
  if (!body || typeof body !== 'object' || body.version !== 1) {
    reply.code(400);
    return { error: 'invalid settings payload' };
  }
  return writeSettings(body);
});

app.post('/api/runs', async (req, reply) => {
  const body = req.body as { projects?: string[]; ids?: number[]; headed?: boolean };
  if (!Array.isArray(body?.projects) || body.projects.length === 0
      || !Array.isArray(body.ids) || body.ids.length === 0) {
    reply.code(400);
    return { error: 'projects[] and ids[] required' };
  }
  return startRun(body.projects, body.ids, { headed: !!body.headed });
});

app.post('/api/runs/:id/cancel', async (req) => {
  const { id } = req.params as { id: string };
  cancelRun(id);
  return { ok: true };
});

app.delete('/api/runs/:id', async (req, reply) => {
  const { id } = req.params as { id: string };
  const ok = await deleteRun(id);
  if (!ok) { reply.code(404); return { error: 'not found' }; }
  return { ok: true };
});

app.get('/api/runs/:id/log', async (req) => {
  const { id } = req.params as { id: string };
  return { log: await readStdout(id) };
});

app.get('/api/runs/:id/stream', async (req, reply) => {
  const { id } = req.params as { id: string };
  const session = getSession(id);
  reply.raw.writeHead(200, {
    'Content-Type':  'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    'Connection':    'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  const send = (payload: unknown) => {
    reply.raw.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  if (!session) {
    const log = await readStdout(id);
    if (log) {
      for (const line of log.split('\n')) send({ type: 'log', line, stream: 'out' });
    }
    send({ type: 'done', status: 'passed', summary: null });
    reply.raw.end();
    return reply;
  }

  const onEvent = (ev: unknown) => send(ev);
  session.bus.on('event', onEvent);

  const log = await readStdout(id);
  if (log) {
    for (const line of log.split('\n').slice(0, -1)) send({ type: 'log', line, stream: 'out' });
  }

  req.raw.on('close', () => {
    session.bus.off('event', onEvent);
  });
  return reply;
});

app.get('/api/runs/:id/report/*', async (req, reply) => {
  const { id } = req.params as { id: string };
  const star = (req.params as Record<string, string>)['*'] || 'index.html';
  const dir = reportDirFor(id);
  const filePath = join(dir, star);
  if (!filePath.startsWith(dir)) {
    reply.code(400);
    return 'bad path';
  }
  if (existsSync(filePath)) {
    return reply.sendFile(star, dir);
  }
  // Report never generated (e.g. "No tests found" exited before the reporter wrote).
  // Fall back to a minimal page that surfaces the stdout log so the button
  // always lands somewhere useful.
  const log = await readStdout(id);
  reply.type('text/html');
  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>ash-twin · run ${id.slice(0, 8)}</title>
  <style>
    body { font: 14px/1.5 Urbanist, system-ui, sans-serif; margin: 0; background: #F7F8FC; color: #111827; }
    header { padding: 20px 28px; background: #FFF; border-bottom: 1px solid #E5E7EB; }
    header h1 { font: 700 20px/1.1 Comfortaa, system-ui, sans-serif; margin: 0; }
    header p { margin: 6px 0 0; color: #6B7280; font-size: 13px; }
    pre { margin: 24px 28px; padding: 18px 20px; background: #0A0B10; color: #C3C7D4;
          font: 500 12.5px/1.5 "JetBrains Mono", ui-monospace, monospace;
          border-radius: 8px; white-space: pre-wrap; }
  </style>
</head>
<body>
  <header>
    <h1>No Playwright report for this run</h1>
    <p>The run finished before Playwright could write an HTML report. The raw log is below.</p>
  </header>
  <pre>${(log || '(empty log)').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!))}</pre>
</body>
</html>`;
});

await app.listen({ port: PORT, host: '127.0.0.1' });

const url = `http://localhost:${PORT}`;
console.log(`[ash-twin ui] api  → ${url}`);
console.log(`[ash-twin ui] open → http://localhost:${process.env.ASH_TWIN_UI_PORT ?? 5173}/`);
