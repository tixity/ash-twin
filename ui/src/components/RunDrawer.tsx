import { useEffect, useRef, useState } from 'react';
import type { Run, RunEvent, RunStatus, RunSummary, TestRow } from '../types';
import { api } from '../lib/api';
import { RunTable } from './RunTable';

interface Props {
  run: Run | null;
  onDone: (status: RunStatus, summary: RunSummary | null) => void;
  onClose: () => void;
}

type Size = 'collapsed' | 'open' | 'max';
type Mode = 'table' | 'terminal';

function classify(line: string): string {
  if (/\bpassed\b/i.test(line) && /\d/.test(line)) return 'line-pass';
  if (/\bfailed\b/i.test(line))  return 'line-fail';
  if (/^\s*✘|^\s*✗|\berror\b/i.test(line)) return 'line-fail';
  if (/^\s*✓|^\s*✔/.test(line)) return 'line-pass';
  if (/\bwarn/i.test(line)) return 'line-warn';
  if (/^\s*\[.*\]/.test(line)) return 'line-dim';
  return '';
}

const statusDot: Record<string, string> = {
  running:   'bg-blue animate-pulse',
  passed:    'bg-mint',
  failed:    'bg-crimson',
  cancelled: 'bg-ink-40',
  error:     'bg-salmon',
};

const statusText: Record<string, string> = {
  running:   'text-blue',
  passed:    'text-mint-deep',
  failed:    'text-crimson',
  cancelled: 'text-ink-60',
  error:     'text-salmon-deep',
};

const sizePx: Record<Size, string> = {
  collapsed: '56px',
  open:      '48vh',
  max:       '82vh',
};

export function RunDrawer({ run, onDone, onClose }: Props) {
  const [lines, setLines] = useState<string[]>([]);
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [status, setStatus] = useState<RunStatus | null>(null);
  const [size, setSize] = useState<Size>('open');
  const [mode, setMode] = useState<Mode>('table');
  const [rows, setRows] = useState<Map<string, TestRow>>(new Map());
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickBottom = useRef(true);

  useEffect(() => {
    if (!run) return;
    setLines([]);
    setSummary(run.summary);
    setStatus(run.status);
    setSize('open');
    // Keep previous run's rows visible; the 'plan' event of the new run replaces them.

    const close = api.stream(run.id, (ev) => {
      const data = JSON.parse(ev.data) as RunEvent;

      if (data.type === 'log') {
        setLines((l) => [...l, data.line]);
        return;
      }

      if (data.type === 'plan') {
        setRows(() => {
          const m = new Map<string, TestRow>();
          for (const it of data.items) {
            const key = `${it.project}:${it.id ?? it.title}`;
            m.set(key, {
              id:      it.id,
              project: it.project,
              title:   it.title,
              status:  'pending',
            });
          }
          return m;
        });
        return;
      }

      if (data.type === 'test') {
        setRows((prev) => {
          const key = `${data.project}:${data.id ?? ''}`;
          const existing = prev.get(key);
          if (!existing) return prev;
          const m = new Map(prev);
          if (data.event === 'start') {
            m.set(key, { ...existing, status: 'running' });
          } else {
            m.set(key, {
              ...existing,
              status:   data.status,
              duration: data.duration,
              error:    data.error,
            });
          }
          return m;
        });
        return;
      }

      if (data.type === 'done') {
        setStatus(data.status);
        setSummary(data.summary);
        setRows((prev) => {
          const m = new Map(prev);
          for (const [k, r] of m) {
            if (r.status === 'pending' || r.status === 'running') {
              m.set(k, { ...r, status: 'skipped' });
            }
          }
          return m;
        });
        onDone(data.status, data.summary);
      }
    });
    return close;
  }, [run?.id]);

  useEffect(() => {
    if (!stickBottom.current || size === 'collapsed' || mode !== 'terminal') return;
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines.length, size, mode]);

  if (!run) return null;

  const s = status ?? run.status;
  const done = s !== 'running';
  const rowsArr = Array.from(rows.values());

  return (
    <aside
      className="fixed left-[255px] right-0 bottom-0 z-30 flex flex-col bg-surface border-t border-line shadow-lg transition-[height] duration-200 ease-out"
      style={{ height: sizePx[size] }}
    >
      <div
        className="shrink-0 h-14 px-5 flex items-center gap-4 border-b border-line-soft bg-surface"
        onDoubleClick={() => setSize(size === 'collapsed' ? 'open' : 'collapsed')}
      >
        <div className="text-sm text-ink-80 truncate min-w-0" title={run.projects.join(', ')}>
          <span className="inline-flex items-center gap-2 align-middle mr-2">
            <span className={`inline-block w-2 h-2 rounded-full ${statusDot[s] ?? 'bg-ink-40'}`} aria-hidden />
            <span className={`font-semibold capitalize ${statusText[s] ?? 'text-ink-80'}`}>{s}</span>
          </span>

          <span className="text-ink-40">·</span>

          {summary ? (
            <span className="mx-2 tabular-nums">
              <span className="font-semibold text-mint-deep">{summary.passed} passed</span>
              {summary.failed  > 0 && <> <span className="text-ink-40">·</span> <span className="font-semibold text-crimson">{summary.failed} failed</span></>}
              {summary.flaky   > 0 && <> <span className="text-ink-40">·</span> <span className="font-semibold text-salmon-deep">{summary.flaky} flaky</span></>}
              {summary.skipped > 0 && <> <span className="text-ink-40">·</span> <span className="text-ink-60">{summary.skipped} skipped</span></>}
            </span>
          ) : (
            <span className="mx-2 tabular-nums">
              <span className="font-semibold text-ink">{run.ids.length}</span>
              {' '}test{run.ids.length === 1 ? '' : 's'}
            </span>
          )}

          <span className="text-ink-60">on</span>
          <span className="font-semibold text-ink ml-2">
            {run.projects.length <= 2
              ? run.projects.join(', ')
              : `${run.projects.slice(0, 2).join(', ')} +${run.projects.length - 2}`}
          </span>

          {run.headed && (
            <>
              <span className="text-ink-40 mx-2">·</span>
              <span className="font-semibold text-blue">headed</span>
            </>
          )}
        </div>

        <div className="flex-1" />

        <div className="flex items-center gap-1" role="radiogroup" aria-label="Drawer view">
          <button
            role="radio"
            aria-checked={mode === 'table'}
            className={`px-2.5 py-1 text-sm rounded-xs transition ${
              mode === 'table' ? 'text-ink font-semibold bg-ink-5' : 'text-ink-60 hover:text-ink'
            }`}
            onClick={() => setMode('table')}
          >
            Table
          </button>
          <button
            role="radio"
            aria-checked={mode === 'terminal'}
            className={`px-2.5 py-1 text-sm rounded-xs transition ${
              mode === 'terminal' ? 'text-ink font-semibold bg-ink-5' : 'text-ink-60 hover:text-ink'
            }`}
            onClick={() => setMode('terminal')}
          >
            Terminal
          </button>
        </div>

        <div className="h-5 w-px bg-line-soft" aria-hidden />

        {!done && (
          <button
            className="text-sm font-semibold text-crimson hover:brightness-90 transition"
            onClick={() => api.cancelRun(run.id)}
          >
            Cancel
          </button>
        )}
        {done && run.reportPath && (
          <a
            href={run.reportPath}
            target="_blank"
            rel="noreferrer"
            className="text-sm font-semibold text-blue hover:brightness-90 transition inline-flex items-center gap-1"
          >
            Open report <span aria-hidden>→</span>
          </a>
        )}

        <div className="flex items-center">
          <button
            className="w-8 h-8 flex items-center justify-center rounded-xs text-ink-60 hover:text-ink hover:bg-ink-5"
            title={size === 'collapsed' ? 'Expand' : 'Collapse'}
            onClick={() => setSize(size === 'collapsed' ? 'open' : 'collapsed')}
          >
            {size === 'collapsed' ? '▴' : '▾'}
          </button>
          <button
            className="w-8 h-8 flex items-center justify-center rounded-xs text-ink-60 hover:text-ink hover:bg-ink-5"
            title={size === 'max' ? 'Shrink' : 'Maximize'}
            onClick={() => setSize(size === 'max' ? 'open' : 'max')}
          >
            {size === 'max' ? '⤡' : '⤢'}
          </button>
        </div>
      </div>

      {size !== 'collapsed' && (
        mode === 'table' ? (
          <div className="flex-1 min-h-0 bg-surface">
            <RunTable rows={rowsArr} loading={!done && rowsArr.length === 0} />
          </div>
        ) : (
          <div
            ref={scrollRef}
            onScroll={() => {
              const el = scrollRef.current;
              if (!el) return;
              stickBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
            }}
            className="flex-1 overflow-auto px-5 py-4 terminal"
          >
            {lines.map((l, i) => (
              <div key={i} className={classify(l)}>{l || ' '}</div>
            ))}
          </div>
        )
      )}
    </aside>
  );
}
