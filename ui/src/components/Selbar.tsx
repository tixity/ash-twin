interface Props {
  selectedCount:   number;
  runnableCount:   number;
  skippedCount:    number;
  onClear:   () => void;
  onFill:    () => void;
  onInvert?: () => void;
  visible:   boolean;
}

export function Selbar({
  selectedCount, runnableCount, skippedCount,
  onClear, onFill, onInvert, visible,
}: Props) {
  return (
    <div
      className={`fixed left-1/2 -translate-x-1/2 bottom-6 z-40 transition-all duration-200 ease-out
        ${visible
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 translate-y-4 pointer-events-none'}`}
    >
      <div
        className="flex items-stretch rounded-md overflow-hidden
                   bg-ink text-white border border-ink
                   dark:bg-raised dark:text-ink dark:border-line
                   shadow-[0_18px_50px_-12px_rgba(0,0,0,0.4)]
                   dark:shadow-[0_18px_50px_-12px_rgba(0,0,0,0.6)]"
      >
        {/* status cluster */}
        <div className="flex items-center gap-3 px-5 py-3">
          <span className="pulse-dot" aria-hidden />
          <span className="text-sm font-semibold whitespace-nowrap">
            <span className="font-mono tabular-nums">{selectedCount}</span>
            <span className="opacity-70 ml-1.5">selected</span>
          </span>
          {skippedCount > 0 && (
            <>
              <span className="opacity-30">·</span>
              <span className="text-xs font-mono tabular-nums whitespace-nowrap opacity-80">
                {skippedCount} not runnable
              </span>
            </>
          )}
          {skippedCount === 0 && runnableCount > 0 && (
            <>
              <span className="opacity-30">·</span>
              <span className="text-xs font-mono tabular-nums whitespace-nowrap opacity-80">
                all runnable
              </span>
            </>
          )}
        </div>

        <div className="w-px bg-white/15 dark:bg-line" aria-hidden />

        {/* actions cluster */}
        <div className="flex items-stretch">
          <button className="selbar-action" onClick={onFill} title="Add every test the current project selection can run">
            Fill
          </button>
          {onInvert && (
            <button className="selbar-action" onClick={onInvert}>
              Invert
            </button>
          )}
          <button className="selbar-action danger" onClick={onClear}>
            Clear
          </button>
        </div>
      </div>
    </div>
  );
}
