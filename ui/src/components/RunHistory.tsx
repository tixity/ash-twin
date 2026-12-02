import { useState } from 'react';
import type { Run } from '../types';
import { timeAgo, fmtId } from '../lib/fmt';
import { api } from '../lib/api';

interface Props {
  runs: Run[];
  onChange?: () => void;
}

const statusChip: Record<string, string> = {
  running:   'chip-blue',
  passed:    'chip-mint',
  failed:    'chip-crimson',
  cancelled: 'chip-neutral',
  error:     'chip-salmon',
};

export function RunHistory({ runs, onChange }: Props) {
  const [deleting, setDeleting] = useState<Set<string>>(new Set());

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setDeleting((prev) => { const n = new Set(prev); n.add(id); return n; });
    try {
      await api.deleteRun(id);
      onChange?.();
    } finally {
      setDeleting((prev) => { const n = new Set(prev); n.delete(id); return n; });
    }
  };

  return (
    <section className="panel flex flex-col h-full min-h-0">
      <div className="panel-header">
        <div className="flex items-baseline gap-3">
          <h2 className="text-base">History</h2>
          <span className="eyebrow">{runs.length} runs</span>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        {runs.length === 0 ? (
          <div className="p-10 text-center text-sm text-ink-40">No runs yet.</div>
        ) : (
          <table className="atable">
            <thead>
              <tr>
                <th className="w-24">Status</th>
                <th>Projects</th>
                <th>Tests</th>
                <th className="w-24 text-right">Result</th>
                <th className="w-24">Mode</th>
                <th className="w-20 text-right">Ago</th>
                <th className="w-12" />
              </tr>
            </thead>
            <tbody>
              {runs.map((r) => {
                const isDeleting = deleting.has(r.id);
                return (
                  <tr
                    key={r.id}
                    className="arow"
                    onClick={() => r.reportPath && window.open(r.reportPath, '_blank', 'noopener')}
                    title="Open Playwright report in a new tab"
                  >
                    <td><span className={statusChip[r.status] ?? 'chip-neutral'}>{r.status}</span></td>
                    <td>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {r.projects.map((p) => (
                          <span key={p} className="chip-ink">{p}</span>
                        ))}
                      </div>
                    </td>
                    <td className="text-ink-80">
                      <span className="font-mono font-bold tabular-nums text-ink">{r.ids.length}</span>
                      <span className="ml-2 text-ink-60 text-xxs font-mono">
                        #{r.ids.slice(0, 5).map((n) => fmtId(n)).join(' #')}
                        {r.ids.length > 5 && <span className="text-ink-40"> …</span>}
                      </span>
                    </td>
                    <td className="text-right font-mono tabular-nums">
                      {r.summary
                        ? <span className="text-ink font-bold">{r.summary.passed}<span className="text-ink-40">/{r.ids.length}</span></span>
                        : <span className="text-ink-30">—</span>}
                    </td>
                    <td>
                      {r.headed
                        ? <span className="chip-blue">Headed</span>
                        : <span className="chip-neutral">Headless</span>}
                    </td>
                    <td className="text-right text-ink-60 font-mono text-xxs">{timeAgo(r.startedAt)}</td>
                    <td className="text-right pl-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        className={`inline-flex items-center justify-center w-7 h-7 rounded-xs border border-line text-ink-60 hover:text-crimson hover:border-crimson/40 hover:bg-crimson-soft transition
                          ${isDeleting ? 'opacity-50 pointer-events-none' : ''}`}
                        onClick={(e) => handleDelete(e, r.id)}
                        title="Delete run"
                        aria-label="Delete run"
                      >
                        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <path d="M3 5h10M6.5 5V3.5a1 1 0 0 1 1-1h1a1 1 0 0 1 1 1V5M5 5l.6 8a1 1 0 0 0 1 .9h2.8a1 1 0 0 0 1-.9L11 5" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
