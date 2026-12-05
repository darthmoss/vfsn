import { CARD_CLASS, CARD_STYLE, INSET_BG } from "@/components/vffl/team-analysis/theme";

export default function TeamAnalysisLoading() {
  return (
    <div className="w-full max-w-[1800px] mx-auto px-6 lg:px-[50px] py-8 flex flex-col gap-8 text-[var(--vfsn-text)] animate-pulse">
      {/* Header Skeleton */}
      <div className="w-full flex flex-wrap items-center justify-between gap-6 pb-6 border-b border-[var(--vfsn-border)]">
        <div className="flex items-center gap-4">
          <div
            className="h-12 w-44 rounded-[12px] border border-[var(--vfsn-border)]"
            style={CARD_STYLE}
          />
          <div
            className="h-8 w-52 rounded-lg"
            style={{ backgroundColor: INSET_BG }}
          />
        </div>
        <div
          className="h-12 w-96 max-w-full rounded-[12px] border border-[var(--vfsn-border)]"
          style={CARD_STYLE}
        />
      </div>

      {/* 3x2 KPI Grid Skeleton */}
      <div className="w-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className={`${CARD_CLASS} h-[290px] flex flex-col justify-between`}
            style={CARD_STYLE}
          >
            <div className="flex items-center justify-between">
              <div
                className="h-5 w-28 rounded"
                style={{ backgroundColor: INSET_BG }}
              />
              <div
                className="h-7 w-16 rounded"
                style={{ backgroundColor: INSET_BG }}
              />
            </div>
            <div
              className="h-[175px] w-full rounded-xl"
              style={{ backgroundColor: INSET_BG }}
            />
          </div>
        ))}
      </div>

      {/* Full-Width Weekly Column Chart Skeleton */}
      <div className={`${CARD_CLASS} h-[370px]`} style={CARD_STYLE} />

      {/* Bottom 67/33 Split Skeleton */}
      <div className="w-full flex flex-col lg:flex-row gap-8 items-start">
        <div
          className={`w-full lg:flex-[2] min-w-0 ${CARD_CLASS} h-[760px]`}
          style={CARD_STYLE}
        />
        <div className="w-full lg:flex-[1] min-w-0 flex flex-col gap-8">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className={`${CARD_CLASS} h-[330px]`}
              style={CARD_STYLE}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
