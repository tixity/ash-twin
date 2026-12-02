import { Logo } from './Logo';

type View = 'run' | 'history' | 'settings';

interface Props {
  view: View;
  setView: (v: View) => void;
  runningCount: number;
  isRunning: boolean;
}

export function Sidebar({ view, setView, runningCount, isRunning }: Props) {
  const item = (key: View, label: string, badge?: number, live?: boolean) => {
    const active = view === key;
    return (
      <button
        onClick={() => setView(key)}
        className={`w-full text-left px-3 py-2 rounded-sm text-sm font-semibold transition
          flex items-center justify-between gap-2
          ${active
            ? 'bg-blue-50 text-blue'
            : 'text-ink-60 hover:bg-ink-5 hover:text-ink'}`}
      >
        <span className="flex items-center gap-2">
          {live && <span className="pulse-dot" aria-hidden />}
          {label}
        </span>
        {badge !== undefined && badge > 0 && (
          <span className="chip-blue">{badge}</span>
        )}
      </button>
    );
  };

  return (
    <aside className="relative z-40 w-[255px] shrink-0 bg-surface border-r border-line-soft flex flex-col">
      <div className="h-20 px-5 flex items-center gap-3 border-b border-line-soft">
        <Logo className="h-[58px] w-auto shrink-0" />
        <div className="leading-tight min-w-0">
          <div className="font-display font-bold text-ink text-lg tracking-heading leading-none">ash-twin</div>
          <div className="text-[10px] leading-tight text-ink-60 mt-1.5">SquareMaze regression twin</div>
        </div>
      </div>

      <nav className="p-3 flex-1 space-y-1 overflow-y-auto">
        <div className="eyebrow px-3 pt-2 pb-1">Workspace</div>
        {item('run', 'Lab', undefined, isRunning)}
        {item('history', 'History', runningCount)}
        {item('settings', 'Settings')}
      </nav>

      <div className="p-4 border-t border-line-soft">
        <div className="text-xxs text-ink-60">
          <span className="font-semibold text-ink-80">Playwright</span> regression console
        </div>
      </div>
    </aside>
  );
}
