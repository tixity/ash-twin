export function ProgressBar({ running }: { running: boolean }) {
  if (!running) return null;
  return <div className="progress-bar" aria-hidden />;
}
