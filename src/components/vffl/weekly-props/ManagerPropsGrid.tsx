"use client";

import { useState } from "react";
import type {
  BackingModalPayload,
  ManagerPropSummaryRow,
  ManagerPropsCardData,
  ManagerViewData,
} from "@/types/hof-weekly-props";
import PropsBackingModal from "./PropsBackingModal";

const CARD_CLASS =
  "config-card rounded-[12px] border border-[var(--vfsn-border)] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.25)]";

const CARD_STYLE = {
  backgroundColor: "var(--nav-background, var(--vfsn-surface))",
  color: "var(--nav-text, var(--vfsn-text))",
};

const HIGHLIGHT = "var(--nav-highlight, var(--vfsn-accent-1))";
const SURFACE = "var(--nav-background, var(--vfsn-surface))";
const TEXT = "var(--nav-text, var(--vfsn-text))";
const INSET_BG = "rgba(0, 0, 0, 0.2)";
const INSET_DEEP_BG = "rgba(0, 0, 0, 0.3)";

export interface ManagerPropsGridProps {
  managerView: ManagerViewData;
  scopeLabel: string;
}

export default function ManagerPropsGrid({
  managerView,
  scopeLabel,
}: ManagerPropsGridProps) {
  const [activeModal, setActiveModal] = useState<BackingModalPayload | null>(
    null
  );

  const openModal = (
    card: ManagerPropsCardData,
    prop: ManagerPropSummaryRow
  ) => {
    if (prop.count === 0) return;
    setActiveModal({
      mode: "prop",
      title: prop.award,
      subtitle: `${prop.definition} · ${card.label}`,
      scopeLabel,
      entityLabel: card.teamName
        ? `${managerView.selectedManagerName} (${card.teamName})`
        : managerView.selectedManagerName,
      isPlayerAward: prop.isPlayerAward,
      receipts: prop.receipts,
    });
  };

  if (managerView.cards.length === 0) {
    return (
      <div
        className={`${CARD_CLASS} w-full text-center text-sm font-semibold opacity-75`}
        style={CARD_STYLE}
      >
        No weekly props recorded for managers in {scopeLabel}.
      </div>
    );
  }

  return (
    <>
      <div className="w-full grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8 items-start">
        {managerView.cards.map((card) => {
          const isAllTime = card.seasonYear === null;
          return (
            <section
              key={`${managerView.selectedManagerId}-${card.key}`}
              className={`${CARD_CLASS} w-full flex flex-col gap-5`}
              style={{
                ...CARD_STYLE,
                borderColor: isAllTime ? HIGHLIGHT : "var(--vfsn-border)",
              }}
            >
              {/* Card Header */}
              <div className="flex flex-row items-start justify-between gap-3 pb-4 border-b border-[var(--vfsn-border)]">
                <div className="flex flex-col gap-1 min-w-0">
                  <span className="text-[10px] font-black uppercase tracking-[0.16em] opacity-65">
                    {managerView.selectedManagerName}
                  </span>
                  <h2
                    className="text-xl font-black uppercase tracking-tight leading-none"
                    style={{ color: HIGHLIGHT }}
                  >
                    {card.label}
                  </h2>
                  {card.teamName && (
                    <span className="text-xs font-semibold opacity-75 truncate pt-0.5">
                      {card.teamName}
                    </span>
                  )}
                </div>

                <div
                  className="px-3 py-1.5 rounded-[9px] flex flex-col items-center leading-none shrink-0"
                  style={{
                    backgroundColor: isAllTime ? HIGHLIGHT : INSET_DEEP_BG,
                    color: isAllTime ? SURFACE : HIGHLIGHT,
                    border: isAllTime
                      ? "none"
                      : "1px solid var(--vfsn-border)",
                  }}
                >
                  <span className="text-lg font-black tabular-nums">
                    {card.totalProps}
                  </span>
                  <span className="text-[9px] font-black uppercase tracking-[0.12em] opacity-80 mt-0.5">
                    Props
                  </span>
                </div>
              </div>

              {/* 9 Weekly Props Ranked Descending */}
              <div className="flex flex-col gap-2">
                {card.props.map((prop) => {
                  const hasWins = prop.count > 0;
                  return (
                    <div
                      key={`${card.key}-${prop.award}`}
                      className={`rounded-[9px] border border-[var(--vfsn-border)] px-3.5 py-2.5 flex flex-row items-center justify-between gap-3 transition-opacity ${
                        hasWins ? "opacity-100" : "opacity-45"
                      }`}
                      style={{ backgroundColor: INSET_BG }}
                    >
                      <div className="flex flex-col min-w-0 flex-1">
                        <span
                          className="text-xs font-black truncate"
                          style={{ color: hasWins ? TEXT : TEXT }}
                        >
                          {prop.award}
                        </span>
                        <span className="text-[11px] font-semibold opacity-70 truncate">
                          {prop.supplementalText}
                        </span>
                      </div>

                      <div className="flex flex-row items-center gap-2.5 shrink-0">
                        <span
                          className="text-sm font-black tabular-nums min-w-[24px] text-right"
                          style={{ color: hasWins ? HIGHLIGHT : TEXT }}
                        >
                          {prop.count}
                        </span>

                        <button
                          type="button"
                          disabled={!hasWins}
                          onClick={() => openModal(card, prop)}
                          aria-label={`View ${managerView.selectedManagerName} ${prop.award} receipts for ${card.label}`}
                          title={
                            hasWins
                              ? "View weekly receipts"
                              : "No receipts recorded"
                          }
                          className={`w-7 h-7 rounded-full border border-[var(--vfsn-border)] inline-flex items-center justify-center text-xs font-black transition-all duration-150 shrink-0 ${
                            hasWins
                              ? "hover:scale-105 cursor-pointer"
                              : "cursor-not-allowed opacity-40"
                          }`}
                          style={{
                            backgroundColor: INSET_DEEP_BG,
                            color: hasWins ? HIGHLIGHT : TEXT,
                          }}
                        >
                          i
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      <PropsBackingModal
        payload={activeModal}
        onClose={() => setActiveModal(null)}
      />
    </>
  );
}
