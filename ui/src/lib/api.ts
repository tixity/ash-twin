import type { Project, Run, Settings, TestEntry } from '../types';

async function j<T>(res: Response): Promise<T> {
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json() as Promise<T>;
}

export const api = {
  tests:    () => fetch('/api/tests').then(j<TestEntry[]>),
  projects: () => fetch('/api/projects').then(j<Project[]>),
  runs:     () => fetch('/api/runs').then(j<Run[]>),
  startRun: (body: { projects: string[]; ids: number[]; headed?: boolean }) =>
    fetch('/api/runs', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }).then(j<Run>),
  cancelRun: (id: string) =>
    fetch(`/api/runs/${id}/cancel`, { method: 'POST' }).then(j<{ ok: true }>),
  deleteRun: (id: string) =>
    fetch(`/api/runs/${id}`, { method: 'DELETE' }).then(j<{ ok: true }>),
  getSettings: () => fetch('/api/settings').then(j<Settings>),
  saveSettings: (next: Settings) =>
    fetch('/api/settings', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(next),
    }).then(j<Settings>),
  stream: (id: string, onEvent: (ev: MessageEvent) => void) => {
    const es = new EventSource(`/api/runs/${id}/stream`);
    es.onmessage = onEvent;
    return () => es.close();
  },
};
