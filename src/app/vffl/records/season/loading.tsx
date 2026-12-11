const SKELETON_CARD_STYLE = {
  backgroundColor: "var(--nav-background, var(--vfsn-surface))",
  color: "var(--nav-text, var(--vfsn-text))",
};

const CARD_CLASS =
  "config-card rounded-[12px] border border-[var(--vfsn-border)] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.25)]";

export default function SeasonRecordsLoading() {
  return (
    <div className="w-full max-w-[1800px] mx-auto px-[50px] py-8 flex flex-col gap-8 text-[var(--vfsn-text)]">
      {/* Header Bar Skeleton */}
      <header
        className={`${CARD_CLASS} w-full flex flex-row items-center justify-between gap-8`}
        style={SKELETON_CARD_STYLE}
      >
        <div className="flex flex-col gap-2">
          <div className="h-3 w-36 rounded bg-white/5 animate-pulse" />
          <div className="h-8 w-64 rounded-lg bg-white/5 animate-pulse" />
          <div className="h-3.5 w-72 rounded bg-white/5 animate-pulse" />
        </div>

        <div className="flex flex-row items-center gap-4">
          <span
            className="w-4 h-4 rounded-full border-2 animate-spin shrink-0"
            style={{
              borderColor: "var(--nav-highlight, var(--vfsn-accent-1))",
              borderTopColor: "transparent",
            }}
          />
          <span className="text-xs font-black uppercase tracking-[0.16em] opacity-80">
            Loading Season Records...
          </span>
          <div className="h-11 w-64 rounded-[10px] bg-white/5 animate-pulse" />
          <div className="h-11 w-64 rounded-[10px] bg-white/5 animate-pulse" />
        </div>
      </header>

      {/* Category Tabs Skeleton */}
      <div
        className="config-card w-full rounded-[12px] border border-[var(--vfsn-border)] p-2 shadow-[0_4px_20px_rgba(0,0,0,0.25)] grid grid-cols-3 gap-2"
        style={SKELETON_CARD_STYLE}
      >
        {Array.from({ length: 3 }).map((_, idx) => (
          <div
            key={idx}
            className="h-11 rounded-[9px] bg-white/5 animate-pulse"
          />
        ))}
      </div>

      {/* 2-Column Podium Record Cards Skeleton */}
      <div className="w-full grid grid-cols-1 xl:grid-cols-2 gap-8 items-start">
        {Array.from({ length: 4 }).map((_, idx) => (
          <section
            key={idx}
            className={`${CARD_CLASS} w-full flex flex-col gap-6`}
            style={SKELETON_CARD_STYLE}
          >
            <div className="flex flex-col gap-2 pb-4 border-b border-[var(--vfsn-border)]">
              <div className="h-6 w-56 rounded-lg bg-white/5 animate-pulse" />
              <div className="h-3.5 w-72 rounded bg-white/5 animate-pulse" />
            </div>

            {/* Podium #1 + #2/#3 Skeleton */}
            <div className="w-full flex flex-col gap-4">
              <div className="w-full max-w-[88%] mx-auto h-28 rounded-[11px] bg-white/5 animate-pulse" />
              <div className="w-full grid grid-cols-2 gap-4">
                <div className="h-24 rounded-[10px] bg-white/5 animate-pulse" />
                <div className="h-24 rounded-[10px] bg-white/5 animate-pulse" />
              </div>
            </div>

            {/* Season-by-Season Leaders Skeleton */}
            <div className="w-full flex flex-col gap-2.5 pt-2 border-t border-[var(--vfsn-border)]">
              <div className="h-3.5 w-48 rounded bg-white/5 animate-pulse" />
              {Array.from({ length: 4 }).map((__, rowIdx) => (
                <div
                  key={rowIdx}
                  className="h-11 w-full rounded-lg bg-white/5 animate-pulse"
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
