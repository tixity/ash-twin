import { useEffect, useRef, useState } from 'react';
import type { RetentionMode, ScreenshotMode, Settings, TraceMode, VideoMode } from '../types';
import { api } from '../lib/api';

interface Props {
  settings: Settings | null;
  reload: () => Promise<void>;
}

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export function SettingsView({ settings, reload }: Props) {
  const [draft, setDraft] = useState<Settings | null>(null);
  const [status, setStatus] = useState<SaveStatus>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef<Settings | null>(null);

  useEffect(() => { if (settings) setDraft(settings); }, [settings]);

  const schedule = (next: Settings) => {
    setDraft(next);
    latest.current = next;
    setStatus('saving');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try {
        await api.saveSettings(latest.current!);
        await reload();
        setStatus('saved');
        setTimeout(() => setStatus('idle'), 1200);
      } catch {
        setStatus('error');
      }
    }, 350);
  };

  if (!draft) {
    return <div className="panel p-10 text-sm text-ink-60 text-center">Loading settings…</div>;
  }

  const update = <K extends keyof Settings>(key: K, value: Settings[K]) => {
    schedule({ ...draft, [key]: value });
  };
  const updateRetention = <K extends keyof Settings['retention']>(key: K, value: Settings['retention'][K]) => {
    schedule({ ...draft, retention: { ...draft.retention, [key]: value } });
  };

  const traceOptions:      TraceMode[]      = ['off', 'on', 'on-first-retry', 'retain-on-failure'];
  const videoOptions:      VideoMode[]      = ['off', 'on', 'on-first-retry', 'retain-on-failure'];
  const screenshotOptions: ScreenshotMode[] = ['off', 'on', 'only-on-failure'];
  const retentionOptions:  RetentionMode[]  = ['off', 'keep-last'];

  return (
    <div className="space-y-5">
      <section className="panel">
        <div className="panel-header">
          <div className="flex items-baseline gap-3">
            <h2 className="text-base">Runtime</h2>
            <span className="eyebrow">Playwright core knobs</span>
          </div>
          <SaveBadge status={status} />
        </div>
        <div className="px-5">
          <NumberRow label="Workers"            hint="Parallel browser instances"
            value={draft.workers}           onChange={(v) => update('workers', v)}           min={1}     max={16} />
          <NumberRow label="Timeout"            hint="Max ms per test"
            value={draft.timeout}           onChange={(v) => update('timeout', v)}           min={1_000} max={600_000} step={1_000} suffix="ms" />
          <NumberRow label="Retries"            hint="Reruns on failure"
            value={draft.retries}           onChange={(v) => update('retries', v)}           min={0}     max={10} />
          <SegRow    label="Default mode"       hint="What the Run button fires when the toggle isn't flipped"
            value={draft.headed}            onChange={(v) => update('headed', v)}            labels={['Headless', 'Headed']} />
          <NumberRow label="Action timeout"     hint="Max ms per click/fill/etc."
            value={draft.actionTimeout}     onChange={(v) => update('actionTimeout', v)}     min={500}   max={120_000} step={500} suffix="ms" />
          <NumberRow label="Navigation timeout" hint="Max ms per page load"
            value={draft.navigationTimeout} onChange={(v) => update('navigationTimeout', v)} min={1_000} max={600_000} step={1_000} suffix="ms" />
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div className="flex items-baseline gap-3">
            <h2 className="text-base">Capture</h2>
            <span className="eyebrow">What Playwright keeps when something happens</span>
          </div>
        </div>
        <div className="px-5">
          <SelectRow label="Trace"      hint="Timeline + network + DOM snapshots"
            value={draft.trace}      onChange={(v) => update('trace', v)}      options={traceOptions} />
          <SelectRow label="Video"
            value={draft.video}      onChange={(v) => update('video', v)}      options={videoOptions} />
          <SelectRow label="Screenshot"
            value={draft.screenshot} onChange={(v) => update('screenshot', v)} options={screenshotOptions} />
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div className="flex items-baseline gap-3">
            <h2 className="text-base">Retention</h2>
            <span className="eyebrow">How many runs to keep on disk</span>
          </div>
        </div>
        <div className="px-5">
          <SelectRow label="Mode"      hint="Off keeps everything forever"
            value={draft.retention.mode} onChange={(v) => updateRetention('mode', v)} options={retentionOptions} />
          <NumberRow label="Keep last" hint="Oldest runs beyond this are deleted"
            value={draft.retention.keep} onChange={(v) => updateRetention('keep', v)} min={1} max={10_000}
            disabled={draft.retention.mode === 'off'} />
        </div>
      </section>
    </div>
  );
}

function SaveBadge({ status }: { status: SaveStatus }) {
  if (status === 'saving') return <span className="eyebrow text-ink-60">Saving…</span>;
  if (status === 'saved')  return <span className="eyebrow text-mint-deep">Saved</span>;
  if (status === 'error')  return <span className="eyebrow text-crimson">Error</span>;
  return null;
}

/* ---------- row primitives ---------- */

interface BaseRowProps { label: string; hint?: string; disabled?: boolean }

function Shell({ label, hint, children }: BaseRowProps & { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[220px_minmax(0,1fr)] items-center gap-6 py-4 border-b border-line-soft last:border-b-0">
      <div>
        <div className="text-sm font-semibold text-ink">{label}</div>
        {hint && <div className="text-xxs text-ink-60 mt-0.5">{hint}</div>}
      </div>
      <div className="min-w-0 flex items-center gap-2">{children}</div>
    </div>
  );
}

function NumberRow({
  label, hint, value, onChange, min = 0, max = 999999, step = 1, suffix, disabled,
}: BaseRowProps & { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; suffix?: string }) {
  return (
    <Shell label={label} hint={hint} disabled={disabled}>
      <input
        type="number"
        className="input max-w-[180px]"
        disabled={disabled}
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {suffix && <span className="text-xs text-ink-60">{suffix}</span>}
    </Shell>
  );
}

function SelectRow<T extends string>({
  label, hint, value, onChange, options, disabled,
}: BaseRowProps & { value: T; onChange: (v: T) => void; options: readonly T[] }) {
  return (
    <Shell label={label} hint={hint} disabled={disabled}>
      <select
        className="input max-w-[260px]"
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
      >
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </Shell>
  );
}

function SegRow({
  label, hint, value, onChange, labels, disabled,
}: BaseRowProps & { value: boolean; onChange: (v: boolean) => void; labels: [string, string] }) {
  return (
    <Shell label={label} hint={hint} disabled={disabled}>
      <div className={`seg ${disabled ? 'opacity-50 pointer-events-none' : ''}`}>
        <button className={`seg-item ${!value ? 'on' : ''}`} onClick={() => onChange(false)}>{labels[0]}</button>
        <button className={`seg-item ${value  ? 'on' : ''}`} onClick={() => onChange(true)}>{labels[1]}</button>
      </div>
    </Shell>
  );
}
