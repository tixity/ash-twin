import type { Run, RunStatus } from '../types';
import { timeAgo } from '../lib/fmt';

interface Props {
  totalTests:        number;
  selectedTests:     number;
  runnableSelected:  number;
  totalProjects:     number;
  selectedProjects:  number;
  localCount:        number;
  stagingCount:      number;
  headed:            boolean;
  lastRun:           Run | null;
}

const STATUS_CHIP: Record<RunStatus | 'idle', string> = {
  running:   'chip-blue',
  passed:    'chip-mint',
  failed:    'chip-crimson',
  cancelled: 'chip-neutral',
  error:     'chip-salmon',
  idle:      'chip-neutral',
};

function Card({
  eyebrow, value, caption, accent, children,
}: {
  eyebrow: string;
  value?: string | number;
  caption?: React.ReactNode;
  accent?: 'blue' | 'mint' | 'salmon' | 'crimson' | 'ink';
  children?: React.ReactNode;
}) {
  const accentCls: Record<string, string> = {
    blue:    'bg-blue',
    mint:    'bg-mint',
    salmon:  'bg-salmon',
    crimson: 'bg-crimson',
    ink:     'bg-ink',
  };
  return (
    <div className="panel relative flex-1 min-w-0 px-5 py-4 overflow-hidden">
      {accent && <div className={`absolute left-0 top-0 bottom-0 w-1 ${accentCls[accent]}`} aria-hidden />}
      <div className="eyebrow">{eyebrow}</div>
      {value !== undefined && (
        <div className="mt-2 font-display font-bold text-ink text-2xl leading-none tabular-nums">{value}</div>
      )}
      {children}
      {caption && (
        <div className="mt-2 text-xxs text-ink-60 flex items-center gap-1.5 min-h-[16px]">{caption}</div>
      )}
    </div>
  );
}

export function StatsStrip({
  totalTests, selectedTests, runnableSelected,
  totalProjects, selectedProjects,
  localCount, stagingCount,
  headed, lastRun,
}: Props) {
  const notRunnable = selectedTests - runnableSelected;
  const lastStatus = lastRun?.status ?? 'idle';

  return (
    <div className="flex gap-4">
      <Card
        eyebrow="Tests selected"
        value={totalTests === 0 ? '—' : `${selectedTests}`}
        accent={selectedTests > 0 ? 'blue' : undefined}
        caption={
          selectedTests > 0 ? (
            <>
              <span>of {totalTests}</span>
              {notRunnable > 0 && (
                <span className="chip-salmon">{notRunnable} skipped</span>
              )}
              {notRunnable === 0 && selectedProjects > 0 && (
                <span className="chip-mint">all runnable</span>
              )}
            </>
          ) : (
            <span>Nothing picked yet</span>
          )
        }
      />

      <Card
        eyebrow="Projects"
        value={totalProjects === 0 ? '—' : `${selectedProjects}`}
        accent={selectedProjects > 0 ? 'blue' : undefined}
        caption={
          <>
            <span>of {totalProjects}</span>
            {localCount   > 0 && <span className="chip-mint">{localCount} local</span>}
            {stagingCount > 0 && <span className="chip-blue">{stagingCount} staging</span>}
          </>
        }
      />

      <Card
        eyebrow="Browser mode"
        value={headed ? 'Headed' : 'Headless'}
        accent={headed ? 'salmon' : 'ink'}
        caption={<span>{headed ? 'Windows will be visible' : 'Default · faster · CI-equivalent'}</span>}
      />

      <Card
        eyebrow="Last run"
        accent={
          lastStatus === 'passed'  ? 'mint'   :
          lastStatus === 'failed'  ? 'crimson':
          lastStatus === 'running' ? 'blue'   :
          undefined
        }
      >
        <div className="mt-2 flex items-center gap-2">
          <span className={STATUS_CHIP[lastStatus]}>{lastStatus}</span>
          {lastRun?.summary && (
            <span className="font-display font-bold text-ink text-xl leading-none tabular-nums">
              {lastRun.summary.passed}
              <span className="text-ink-40 text-base font-mono">/{lastRun.ids.length}</span>
            </span>
          )}
        </div>
        <div className="mt-2 text-xxs text-ink-60 flex items-center gap-1.5 min-h-[16px]">
          {lastRun
            ? <>
                <span>{timeAgo(lastRun.startedAt)} ago</span>
                <span className="text-ink-30">·</span>
                <span className="font-mono truncate">{lastRun.projects.join(', ')}</span>
              </>
            : <span>No runs yet</span>}
        </div>
      </Card>
    </div>
  );
}
