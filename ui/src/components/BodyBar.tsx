import { ThemeToggle } from './ThemeToggle';
import type { Theme } from '../lib/theme';

interface Props {
  title: string;

  theme: Theme;
  setTheme: (t: Theme) => void;

  scheduledCount?: number;
  projectCount?: number;
  starting?: boolean;
  canRun?: boolean;
  onRun?: () => void;
  notRunnable?: number;

  isRunning?: boolean;
  onAbort?: () => void;
}

export function BodyBar({
  title,
  theme, setTheme,
  scheduledCount, projectCount, starting, canRun, onRun,
  notRunnable,
  isRunning, onAbort,
}: Props) {
  const showControls = onRun !== undefined;

  return (
    <div className="h-20 px-6 border-b border-line-soft bg-surface flex items-center justify-between gap-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold text-ink leading-none">{title}</h1>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {showControls && (
          <>
            {notRunnable !== undefined && notRunnable > 0 && (
              <span className="text-xs text-salmon-deep font-semibold">
                {notRunnable} not runnable here
              </span>
            )}

            {isRunning && onAbort ? (
              <button
                className="btn-danger"
                onClick={onAbort}
              >
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
                  <rect x="1" y="1" width="8" height="8" rx="1" fill="currentColor" />
                </svg>
                Abort
              </button>
            ) : (
              <button
                className="btn-primary"
                disabled={!canRun || starting}
                onClick={onRun}
              >
                <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
                  <path d="M3 2 L10 6 L3 10 Z" fill="currentColor" />
                </svg>
                {starting ? 'Starting…' : 'Run'}
              </button>
            )}
          </>
        )}

        <ThemeToggle theme={theme} setTheme={setTheme} />
      </div>
    </div>
  );
}
