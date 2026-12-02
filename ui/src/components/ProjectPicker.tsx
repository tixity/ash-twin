import { useMemo } from 'react';
import type { Project, Run, RunStatus } from '../types';
import { envStyle } from '../lib/env';

interface Props {
  projects: Project[];
  selected: Set<string>;
  setSelected: (s: Set<string>) => void;
  selectedTestIds: Set<number>;
  runs: Run[];
}

const STATUS_DOT: Record<RunStatus, string> = {
  running:   'bg-blue animate-pulse',
  passed:    'bg-mint',
  failed:    'bg-crimson',
  cancelled: 'bg-ink-40',
  error:     'bg-salmon',
};

export function ProjectPicker({ projects, selected, setSelected, selectedTestIds, runs }: Props) {
  const byEnv = useMemo(() => {
    const g: Record<string, Project[]> = {};
    for (const p of projects) (g[p.env] ??= []).push(p);
    for (const k of Object.keys(g)) g[k].sort((a, b) => a.tenant.localeCompare(b.tenant));
    return g;
  }, [projects]);

  const envs = Object.keys(byEnv).sort();

  const latestForProject = useMemo(() => {
    const m = new Map<string, Run>();
    for (const r of runs) for (const p of r.projects) if (!m.has(p)) m.set(p, r);
    return m;
  }, [runs]);

  const coverage = (p: Project) => {
    if (selectedTestIds.size === 0) return { matched: p.matchedTestIds.length, total: 0 };
    let matched = 0;
    for (const id of p.matchedTestIds) if (selectedTestIds.has(id)) matched++;
    return { matched, total: selectedTestIds.size };
  };

  const toggle = (name: string) => {
    const next = new Set(selected);
    if (next.has(name)) next.delete(name); else next.add(name);
    setSelected(next);
  };

  const toggleEnv = (env: string) => {
    const names = byEnv[env].map((p) => p.name);
    const allOn = names.every((n) => selected.has(n));
    const next = new Set(selected);
    for (const n of names) { if (allOn) next.delete(n); else next.add(n); }
    setSelected(next);
  };

  return (
    <section className="panel">
      <div className="flex items-center justify-between px-5 py-2 border-b border-line-soft">
        <div className="flex items-baseline gap-3">
          <h2 className="text-sm">Projects</h2>
          <span className="eyebrow">{selected.size}/{projects.length} selected</span>
        </div>
        {selected.size > 0 && (
          <button className="eyebrow hover:text-ink" onClick={() => setSelected(new Set())}>Clear</button>
        )}
      </div>

      <div className="divide-y divide-line-soft">
        {envs.map((env) => {
          const items = byEnv[env];
          const names = items.map((p) => p.name);
          const allOn = names.every((n) => selected.has(n));
          const es = envStyle(env);
          return (
            <div key={env} className="flex items-center gap-3 px-5 py-2.5">
              <button
                onClick={() => toggleEnv(env)}
                className={`shrink-0 flex items-center gap-2 pr-3 text-left transition
                  ${allOn ? 'text-blue' : 'text-ink hover:text-blue'}`}
                title={allOn ? `Clear all ${env}` : `Select all ${env}`}
              >
                <span className={`inline-block w-1.5 h-5 rounded-sm ${es.bar}`} aria-hidden />
                <span className="font-display font-bold text-sm uppercase tracking-tracked w-16">{env}</span>
              </button>

              <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
                {items.map((p) => {
                  const on = selected.has(p.name);
                  const { matched, total } = coverage(p);
                  const disabled = selectedTestIds.size > 0 && matched === 0;
                  const last = latestForProject.get(p.name);
                  return (
                    <button
                      key={p.name}
                      disabled={disabled}
                      onClick={() => !disabled && toggle(p.name)}
                      className={`group inline-flex items-center gap-2 px-3 py-1.5 rounded-sm border text-sm font-semibold transition
                        ${disabled
                          ? 'bg-surface text-ink-40 border-line-soft opacity-50 cursor-not-allowed'
                          : on
                            ? 'bg-blue text-white border-blue'
                            : 'bg-surface text-ink border-line hover:border-blue hover:text-blue'}`}
                      title={disabled
                        ? `No selected tests run on ${p.name}`
                        : total > 0
                          ? `${matched}/${total} selected tests runnable on ${p.name}`
                          : `${matched} tests available on ${p.name}`}
                    >
                      <span>{p.tenant}</span>
                      <span className={`text-xxs font-mono tabular-nums px-1 py-px rounded-xs
                        ${on ? 'bg-white/20 text-white' : disabled ? 'bg-ink-5 text-ink-40' : 'bg-ink-5 text-ink-60 group-hover:bg-blue-soft group-hover:text-blue'}`}>
                        {total > 0 ? `${matched}/${total}` : matched}
                      </span>
                      {last && !disabled && (
                        <span className={`inline-block w-1.5 h-1.5 rounded-full ${STATUS_DOT[last.status]}`} aria-hidden />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
