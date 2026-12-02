import { useEffect, useMemo, useState } from 'react';
import type { TestEntry } from '../types';
import { fmtId } from '../lib/fmt';

interface Props {
  tests: TestEntry[];
  selected: Set<number>;
  setSelected: (s: Set<number>) => void;
  runnableIds: Set<number> | null;
  scheduledCount: number;
  onFillRunnable: () => void;
  onInvert: () => void;
}

const CAT_CHIP: Record<string, string> = {
  vitality: 'chip-blue',
  payments: 'chip-grape',
  pentest:  'chip-crimson',
  features: 'chip-mint',
};
const CAT_ABBR: Record<string, string> = {
  vitality: 'VIT',
  payments: 'PAY',
  pentest:  'PEN',
  features: 'FEA',
};

export function TestPicker({
  tests, selected, setSelected, runnableIds,
  scheduledCount, onFillRunnable, onInvert,
}: Props) {
  const [rawQuery, setRawQuery] = useState('');
  const [query, setQuery] = useState('');
  const [activeCats, setActiveCats] = useState<Set<string>>(new Set());
  const [onlyRunnable, setOnlyRunnable] = useState(false);
  const [onlySelected, setOnlySelected] = useState(false);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  useEffect(() => {
    const h = setTimeout(() => setQuery(rawQuery), 120);
    return () => clearTimeout(h);
  }, [rawQuery]);

  const categoriesAll = useMemo(() => {
    const g: Record<string, number> = {};
    for (const t of tests) g[t.category] = (g[t.category] ?? 0) + 1;
    return Object.entries(g).sort((a, b) => a[0].localeCompare(b[0]));
  }, [tests]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tests.filter((t) => {
      if (activeCats.size > 0 && !activeCats.has(t.category)) return false;
      if (onlyRunnable && runnableIds && !runnableIds.has(t.id)) return false;
      if (onlySelected && !selected.has(t.id)) return false;
      if (q) {
        if (!(
          t.title.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          t.file.toLowerCase().includes(q) ||
          String(t.id) === q
        )) return false;
      }
      return true;
    });
  }, [tests, query, activeCats, onlyRunnable, onlySelected, runnableIds, selected]);

  const grouped = useMemo(() => {
    const g: Record<string, TestEntry[]> = {};
    for (const t of filtered) (g[t.category] ??= []).push(t);
    for (const k of Object.keys(g)) g[k].sort((a, b) => a.id - b.id);
    return g;
  }, [filtered]);

  const groupKeys = Object.keys(grouped).sort();

  const toggleId = (id: number) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelected(next);
  };

  const toggleCategoryFilter = (cat: string) => {
    const next = new Set(activeCats);
    if (next.has(cat)) next.delete(cat); else next.add(cat);
    setActiveCats(next);
  };

  const resetFilters = () => {
    setRawQuery(''); setQuery('');
    setActiveCats(new Set());
    setOnlyRunnable(false);
    setOnlySelected(false);
  };

  const selectAllVisible = () => {
    const next = new Set(selected);
    if (filtered.every((t) => selected.has(t.id))) {
      for (const t of filtered) next.delete(t.id);
    } else {
      for (const t of filtered) next.add(t.id);
    }
    setSelected(next);
  };

  const toggleCategorySelect = (cat: string) => {
    const ids = grouped[cat].map((t) => t.id);
    const allOn = ids.every((id) => selected.has(id));
    const next = new Set(selected);
    for (const id of ids) { if (allOn) next.delete(id); else next.add(id); }
    setSelected(next);
  };

  const toggleCollapsed = (cat: string) => {
    const next = new Set(collapsed);
    if (next.has(cat)) next.delete(cat); else next.add(cat);
    setCollapsed(next);
  };

  const anyFilter = query || activeCats.size > 0 || onlyRunnable || onlySelected;

  return (
    <section className="panel flex flex-col h-full min-h-0">
      <div className="panel-header">
        {selected.size === 0 ? (
          <>
            <div className="flex items-baseline gap-3">
              <h2 className="text-base">Tests</h2>
              <span className="eyebrow">{filtered.length}/{tests.length} shown</span>
            </div>
            <div className="flex items-center gap-3">
              {anyFilter && (
                <button className="eyebrow hover:text-ink" onClick={resetFilters}>Reset</button>
              )}
              <button className="btn-ghost btn-sm" onClick={selectAllVisible}>
                Select {filtered.length}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <span className="chip-blue">
                <span className="font-mono tabular-nums">{selected.size}</span> selected
              </span>
              {scheduledCount < selected.size && (
                <span className="chip-salmon">
                  <span className="font-mono tabular-nums">{selected.size - scheduledCount}</span> not runnable
                </span>
              )}
              <span className="eyebrow">{filtered.length}/{tests.length} shown</span>
            </div>
            <div className="flex items-center gap-2">
              <button className="btn-ghost btn-sm" onClick={onFillRunnable} title="Add every test the selected projects can run">
                Fill runnable
              </button>
              <button className="btn-ghost btn-sm" onClick={onInvert}>Invert</button>
              <button className="btn-ghost btn-sm" onClick={() => setSelected(new Set())}>
                Clear
              </button>
            </div>
          </>
        )}
      </div>

      {/* filter bar */}
      <div className="shrink-0 px-5 py-3 border-b border-line-soft flex items-center gap-3 flex-wrap">
        <input
          className="input w-72 shrink-0"
          placeholder="Search  id · title · category · file"
          value={rawQuery}
          onChange={(e) => setRawQuery(e.target.value)}
        />

        <div className="seg">
          {categoriesAll.map(([cat, n]) => {
            const on = activeCats.has(cat);
            return (
              <button
                key={cat}
                onClick={() => toggleCategoryFilter(cat)}
                className={`seg-item ${on ? 'on' : ''}`}
              >
                {CAT_ABBR[cat] ?? cat.slice(0, 3).toUpperCase()}
                <span className={`ml-1.5 ${on ? 'opacity-70' : 'opacity-60'} font-normal`}>{n}</span>
              </button>
            );
          })}
        </div>

        <label className={`seg-item cursor-pointer border rounded-sm bg-surface border-line-soft ${onlyRunnable ? 'on' : ''}`}>
          <input
            type="checkbox"
            className="sr-only"
            checked={onlyRunnable}
            onChange={(e) => setOnlyRunnable(e.target.checked)}
          />
          Runnable only
        </label>

        <label className={`seg-item cursor-pointer border rounded-sm bg-surface border-line-soft ${onlySelected ? 'on' : ''}`}>
          <input
            type="checkbox"
            className="sr-only"
            checked={onlySelected}
            onChange={(e) => setOnlySelected(e.target.checked)}
          />
          Selected only
        </label>
      </div>

      {/* list — admin table style */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {groupKeys.length === 0 && (
          <div className="text-sm text-ink-40 py-10 text-center">No tests match.</div>
        )}

        {groupKeys.map((cat) => {
          const items = grouped[cat];
          const allOn = items.every((t) => selected.has(t.id));
          const someOn = !allOn && items.some((t) => selected.has(t.id));
          const open = !collapsed.has(cat);
          return (
            <div key={cat}>
              <div className="sticky top-0 z-10 bg-raised border-b border-line-soft">
                <div className="flex items-center gap-3 px-5 py-2">
                  <button
                    onClick={() => toggleCollapsed(cat)}
                    className="w-6 h-6 flex items-center justify-center text-ink-60 hover:text-ink transition"
                    aria-label={open ? 'Collapse' : 'Expand'}
                  >
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                         style={{ transform: open ? 'rotate(0deg)' : 'rotate(-90deg)', transition: 'transform 150ms ease' }}>
                      <polyline points="4 6 8 10 12 6" />
                    </svg>
                  </button>
                  <button
                    onClick={() => toggleCategorySelect(cat)}
                    className="eyebrow hover:text-blue"
                  >
                    {cat}
                  </button>
                  <span className="text-xxs text-ink-60">{items.length} tests</span>
                  {(allOn || someOn) && (
                    <span className="text-xxs text-blue font-semibold">
                      · {items.filter((t) => selected.has(t.id)).length} selected
                    </span>
                  )}
                </div>
              </div>

              {open && (
                <table className="atable">
                  <tbody>
                    {items.map((t) => {
                      const on = selected.has(t.id);
                      const chipCls = CAT_CHIP[t.category] ?? 'chip-neutral';
                      const abbr = CAT_ABBR[t.category] ?? t.category.slice(0, 3).toUpperCase();
                      return (
                        <tr
                          key={t.id}
                          onClick={() => toggleId(t.id)}
                          className={`arow ${on ? 'on' : ''}`}
                        >
                          <td className={`w-16 font-mono font-bold tabular-nums text-sm ${on ? 'text-blue' : 'text-ink'}`}>
                            {fmtId(t.id)}
                          </td>
                          <td>{t.title}</td>
                          <td className="w-20 text-right">
                            <span className={chipCls}>{abbr}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
