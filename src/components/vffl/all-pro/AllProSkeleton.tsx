const CARD_CLASS =
  "config-card rounded-[12px] border border-[var(--vfsn-border)] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.25)]";

const CARD_STYLE = {
  backgroundColor: "var(--nav-background, var(--vfsn-surface))",
  color: "var(--nav-text, var(--vfsn-text))",
};

const INSET_BG = "rgba(0, 0, 0, 0.2)";
const INSET_DEEP_BG = "rgba(0, 0, 0, 0.3)";

function TeamSkeletonPanel() {
  return (
    <div
      className="rounded-[12px] border border-[var(--vfsn-border)] overflow-hidden flex flex-col animate-pulse"
      style={{ backgroundColor: INSET_BG }}
    >
      <div
        className="px-4 py-3.5 border-b border-[var(--vfsn-border)] flex items-center justify-between"
        style={{ backgroundColor: INSET_DEEP_BG }}
      >
        <div className="h-4 w-36 rounded bg-white/10" />
        <div className="h-4 w-20 rounded bg-white/10" />
      </div>

      <div className="flex flex-col divide-y divide-[var(--vfsn-border)]">
        {Array.from({ length: 10 }).map((_, idx) => (
          <div
            key={idx}
            className="px-4 py-3 flex items-center justify-between gap-4"
          >
            <div className="flex items-center gap-2.5 w-[35%]">
              <div className="h-6 w-11 rounded-md bg-white/10 shrink-0" />
              <div className="flex flex-col gap-1.5 flex-1">
                <div className="h-3 w-28 rounded bg-white/10" />
                <div className="h-2.5 w-16 rounded bg-white/5" />
              </div>
            </div>
            <div className="h-3 w-12 rounded bg-white/10" />
            <div className="h-3 w-12 rounded bg-white/5" />
            <div className="h-3 w-14 rounded bg-white/5" />
            <div className="h-3 w-10 rounded bg-white/5" />
            <div className="h-3 w-10 rounded bg-white/5" />
            <div className="h-3 w-10 rounded bg-white/5" />
            <div className="h-3 w-8 rounded bg-white/5" />
          </div>
        ))}
      </div>
    </div>
  );
}

function AllProCardSkeleton({ withControls = false }: { withControls?: boolean }) {
  return (
    <section
      className={`${CARD_CLASS} w-full flex flex-col gap-6`}
      style={CARD_STYLE}
    >
      <div className="flex flex-row flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--vfsn-border)] animate-pulse">
        <div className="flex flex-col gap-2">
          <div className="h-5 w-56 rounded bg-white/10" />
          <div className="h-3 w-80 rounded bg-white/5" />
        </div>
        {withControls && (
          <div className="flex items-center gap-4">
            <div className="h-9 w-32 rounded-[10px] bg-white/10" />
            <div className="h-9 w-28 rounded-[10px] bg-white/10" />
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        <TeamSkeletonPanel />
        <TeamSkeletonPanel />
      </div>
    </section>
  );
}

export default function AllProSkeleton() {
  return (
    <div
      className="w-full flex flex-col gap-10"
      aria-busy="true"
      aria-label="Loading All-Pro Teams"
    >
      <AllProCardSkeleton />
      <AllProCardSkeleton withControls />
    </div>
  );
}
