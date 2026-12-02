import { useEffect, useMemo, useState } from 'react';
import type { Project, Run, RunStatus, RunSummary, TestEntry } from './types';
import { api } from './lib/api';
import { Sidebar } from './components/Sidebar';
import { BodyBar } from './components/BodyBar';
import { ProjectPicker } from './components/ProjectPicker';
import { TestPicker } from './components/TestPicker';
import { RunDrawer } from './components/RunDrawer';
import { RunHistory } from './components/RunHistory';
import { SettingsView } from './components/SettingsView';
import { ProgressBar } from './components/ProgressBar';
import { applyTheme, initialTheme, type Theme } from './lib/theme';
import type { Settings } from './types';

export function App() {
  const [view, setView] = useState<'run' | 'history' | 'settings'>('run');
  const [theme, setThemeState] = useState<Theme>(() => initialTheme());
  const setTheme = (t: Theme) => { applyTheme(t); setThemeState(t); };
  const [settings, setSettings] = useState<Settings | null>(null);
  const reloadSettings = async () => {
    try { setSettings(await api.getSettings()); } catch { /* ignore */ }
  };
  const [tests, setTests] = useState<TestEntry[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [selectedProjects, setSelectedProjects] = useState<Set<string>>(new Set());
  const [selectedTests, setSelectedTests] = useState<Set<number>>(new Set());
  const [currentRun, setCurrentRun] = useState<Run | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = async () => {
    const [t, p, r] = await Promise.all([api.tests(), api.projects(), api.runs()]);
    setTests(t);
    setProjects(p);
    setRuns(r);
  };

  useEffect(() => { reload().catch((e) => setError(String(e))); reloadSettings(); }, []);

  const runningCount = runs.filter((r) => r.status === 'running').length;
  const isRunning = (currentRun?.status === 'running') || runningCount > 0;

  useEffect(() => {
    document.body.setAttribute('data-running', String(isRunning));
    const base = 'ash-twin';
    document.title = isRunning ? `● Running… – ${base}` : base;
    return () => { document.body.setAttribute('data-running', 'false'); };
  }, [isRunning]);

  const projectByName = useMemo(() => {
    const m = new Map<string, Project>();
    for (const p of projects) m.set(p.name, p);
    return m;
  }, [projects]);

  const runnableUnion = useMemo(() => {
    if (selectedProjects.size === 0) return null;
    const u = new Set<number>();
    for (const name of selectedProjects) {
      const p = projectByName.get(name);
      if (!p) continue;
      for (const id of p.matchedTestIds) u.add(id);
    }
    return u;
  }, [selectedProjects, projectByName]);

  const scheduledIds = useMemo(() => {
    const out = new Set<number>();
    for (const id of selectedTests) {
      if (runnableUnion === null || runnableUnion.has(id)) out.add(id);
    }
    return out;
  }, [selectedTests, runnableUnion]);

  useEffect(() => {
    if (selectedTests.size === 0 || selectedProjects.size > 0) return;
    const runnable = projects.filter((p) =>
      p.matchedTestIds.some((id) => selectedTests.has(id)),
    );
    if (runnable.length === 1) setSelectedProjects(new Set([runnable[0].name]));
  }, [selectedTests, selectedProjects, projects]);


  const start = async () => {
    if (selectedProjects.size === 0 || scheduledIds.size === 0) return;
    setStarting(true);
    setError(null);
    try {
      const run = await api.startRun({
        projects: [...selectedProjects],
        ids:      [...scheduledIds],
        headed:   !!settings?.headed,
      });
      setCurrentRun(run);
      setRuns((prev) => [run, ...prev]);
    } catch (e) {
      setError(String(e));
    } finally {
      setStarting(false);
    }
  };

  const onRunDone = (status: RunStatus, summary: RunSummary | null) => {
    setRuns((prev) =>
      prev.map((r) =>
        r.id === currentRun?.id
          ? { ...r, status, summary, finishedAt: new Date().toISOString() }
          : r,
      ),
    );
    setCurrentRun((r) => (r ? { ...r, status, summary } : r));
    api.runs().then(setRuns).catch(() => {});
  };

  const fillRunnable = () => {
    if (!runnableUnion) return;
    setSelectedTests(new Set(runnableUnion));
  };

  const invertSelection = () => {
    const next = new Set<number>();
    for (const t of tests) if (!selectedTests.has(t.id)) next.add(t.id);
    setSelectedTests(next);
  };

  return (
    <div className="h-full flex bg-bg">
      <ProgressBar running={isRunning} />
      <Sidebar view={view} setView={setView} runningCount={runningCount} isRunning={isRunning} />

      <main className="flex-1 flex flex-col min-w-0">
        {view === 'run' && (
          <BodyBar
            title="Lab"
            theme={theme}
            setTheme={setTheme}
            scheduledCount={scheduledIds.size}
            projectCount={selectedProjects.size}
            starting={starting}
            canRun={selectedProjects.size > 0 && scheduledIds.size > 0}
            onRun={start}
            notRunnable={selectedTests.size - scheduledIds.size}
            isRunning={!!currentRun && currentRun.status === 'running'}
            onAbort={() => currentRun && api.cancelRun(currentRun.id)}
          />
        )}
        {view === 'history' && (
          <BodyBar title="History" theme={theme} setTheme={setTheme} />
        )}
        {view === 'settings' && (
          <BodyBar title="Settings" theme={theme} setTheme={setTheme} />
        )}

        {error && (
          <div className="mx-6 mt-4 px-3 py-2 bg-crimson-soft text-crimson text-sm border border-crimson/20 rounded-sm">
            {error}
          </div>
        )}

        <div className="flex-1 min-h-0 overflow-hidden">
          {view === 'run' ? (
            <div className="h-full flex flex-col gap-4 p-6 min-h-0">
              <ProjectPicker
                projects={projects}
                selected={selectedProjects}
                setSelected={setSelectedProjects}
                selectedTestIds={selectedTests}
                runs={runs}
              />
              <div className="flex-1 min-h-0">
                <TestPicker
                  tests={tests}
                  selected={selectedTests}
                  setSelected={setSelectedTests}
                  runnableIds={runnableUnion}
                  scheduledCount={scheduledIds.size}
                  onFillRunnable={fillRunnable}
                  onInvert={invertSelection}
                />
              </div>
            </div>
          ) : view === 'history' ? (
            <div className="h-full p-6 min-h-0 flex flex-col">
              <RunHistory runs={runs} onChange={reload} />
            </div>
          ) : (
            <div className="h-full p-6 min-h-0 overflow-auto">
              <SettingsView settings={settings} reload={reloadSettings} />
            </div>
          )}
        </div>
      </main>

      <RunDrawer
        run={currentRun}
        onDone={onRunDone}
        onClose={() => setCurrentRun(null)}
      />
    </div>
  );
}
