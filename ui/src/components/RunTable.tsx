import type { TestRow, TestRowStatus } from '../types';
import { fmtId } from '../lib/fmt';

interface Props {
  rows:    TestRow[];
  loading: boolean;
}

function StatusCell({ status }: { status: TestRowStatus }) {
  if (status === 'passed') {
    return (
      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-mint-soft text-mint-deep font-bold text-xs">
        ✓
      </span>
    );
  }
  if (status === 'failed') {
    return (
      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-crimson-soft text-crimson font-bold text-xs">
        ✕
      </span>
    );
  }
  if (status === 'timedOut') {
    return (
      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-salmon-soft text-salmon-deep font-bold text-[10px]">
        ⏱
      </span>
    );
  }
  if (status === 'skipped' || status === 'interrupted') {
    return (
      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-ink-5 text-ink-40 font-bold text-xs">
        –
      </span>
    );
  }
  if (status === 'running') {
    return (
      <span className="inline-block w-5 h-5 relative">
        <span className="absolute inset-0 rounded-full border-2 border-blue/20 border-t-blue animate-spin" />
      </span>
    );
  }
  // pending
  return (
    <span className="inline-block w-5 h-5 relative">
      <span className="absolute inset-[2px] rounded-full border border-ink-20" />
    </span>
  );
}

function fmtDur(ms?: number) {
  if (ms === undefined) return '';
  if (ms < 1000)   return `${ms}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}m ${s % 60}s`;
}

export function RunTable({ rows, loading }: Props) {
  if (rows.length === 0) {
    return (
      <div className="p-10 text-center text-sm text-ink-40">
        {loading ? 'Waiting for Playwright to enumerate tests…' : 'No tests reported.'}
      </div>
    );
  }

  const grouped = rows.reduce<Record<string, TestRow[]>>((acc, r) => {
    (acc[r.project] ??= []).push(r);
    return acc;
  }, {});
  const projects = Object.keys(grouped).sort();

  const countByStatus = (items: TestRow[]) => {
    const c = { passed: 0, failed: 0, pending: 0, running: 0, skipped: 0 } as Record<string, number>;
    for (const r of items) c[r.status] = (c[r.status] ?? 0) + 1;
    return c;
  };

  return (
    <div className="overflow-y-auto h-full">
      {projects.map((project) => {
        const items = grouped[project];
        const c = countByStatus(items);
        return (
          <div key={project}>
            <div className="sticky top-0 z-10 bg-raised border-b border-line-soft px-5 py-2 flex items-center gap-3">
              <span className="chip-ink">{project}</span>
              <span className="eyebrow">{items.length} tests</span>
              <div className="flex items-center gap-1.5">
                {c.passed  > 0 && <span className="chip-mint">{c.passed} pass</span>}
                {c.failed  > 0 && <span className="chip-crimson">{c.failed} fail</span>}
                {c.running > 0 && <span className="chip-blue">{c.running} running</span>}
                {c.pending > 0 && <span className="chip-neutral">{c.pending} pending</span>}
                {c.skipped > 0 && <span className="chip-neutral">{c.skipped} skip</span>}
              </div>
            </div>
            <table className="atable">
              <tbody>
                {items.map((r, i) => (
                  <tr key={`${project}:${r.id ?? i}`} className={r.status === 'running' ? 'bg-blue-50/60' : ''}>
                    <td className="w-10 pr-0 text-center"><StatusCell status={r.status} /></td>
                    <td className="w-16 font-mono font-bold tabular-nums text-sm text-ink">
                      {r.id !== null ? fmtId(r.id) : '—'}
                    </td>
                    <td className={r.status === 'skipped' ? 'text-ink-40' : ''}>
                      {r.title.replace(/^ID:\s*\d+\s*/, '')}
                    </td>
                    <td className="w-24 text-right font-mono text-xxs text-ink-60 tabular-nums">
                      {fmtDur(r.duration)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}
