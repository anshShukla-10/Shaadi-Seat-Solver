"use client";

import PixelIcon from "@/components/pixel/PixelIcon";
import PixelSprite from "@/components/pixel/PixelSprite";
import type { EngineMode, Meta, SolveResult } from "@/lib/types";

interface TopHudBarProps {
  meta: Meta;
  tableCount: number;
  totalSeats: number;
  result: SolveResult | null;
  engineMode: EngineMode;
  onOpenGuide: () => void;
  onOpenBackendTab: () => void;
}

// Mini pixel rose-arch mandap crest matching public/inspo
const CREST_GRID = [
  "....ORRO....",
  "...ORPRRO...",
  "..OLSSSSLO..",
  "..OSGGGGSO..",
  "..OSR..GSO..",
  "..OSSSSSSO..",
  ".ODDDDDDDDO.",
  "............",
];

const CREST_PALETTE: Record<string, string> = {
  O: "#241a26",
  R: "#d42d49",
  P: "#ff6b86",
  L: "#5c9542",
  S: "#edd19b",
  D: "#b59467",
  G: "#f5c852",
};

export default function TopHudBar({
  meta,
  tableCount,
  totalSeats,
  result,
  engineMode,
  onOpenGuide,
  onOpenBackendTab,
}: TopHudBarProps) {
  const hardCount = result?.stats.hardConflictCount ?? 0;
  const unseatedCount = result?.plan.unseated?.length ?? 0;
  const isReady = Boolean(result) && hardCount === 0 && unseatedCount === 0;

  return (
    <header className="rpg-wood-bar top-hud">
      <div className="top-hud__garland" aria-hidden="true">
        {Array.from({ length: 28 }, (_, idx) => (
          <span
            key={idx}
            className={`top-hud__flower top-hud__flower--${idx % 3}`}
          />
        ))}
      </div>

      <div className="top-hud__brand">
        <div className="top-hud__crest" aria-hidden="true">
          <PixelSprite
            grid={CREST_GRID}
            palette={CREST_PALETTE}
            width={36}
            height={24}
          />
        </div>
        <div>
          <p className="top-hud__eyebrow">
            <PixelIcon name="sparkle" size={12} />
            SHAADI GARDEN QUEST · SEATING PLANNER
          </p>
          <h1 className="top-hud__title">{meta.title}</h1>
          <p className="top-hud__meta">
            {meta.couple} · {meta.date} · {meta.venue} · {tableCount} tables (
            {totalSeats} seats)
          </p>
        </div>
      </div>

      <div className="top-hud__status">
        {result ? (
          <span
            className={`pixel-badge ${isReady ? "pixel-badge--ok" : "pixel-badge--bad"}`}
          >
            <PixelIcon name={isReady ? "check" : "warning"} size={12} />
            {isReady
              ? "0 HARD CONFLICTS · READY"
              : unseatedCount > 0
                ? `${unseatedCount} UNSEATED · CHECK SEATS`
                : `${hardCount} HARD CONFLICT${hardCount === 1 ? "" : "S"}`}
          </span>
        ) : (
          <span className="pixel-badge pixel-badge--gold">
            <PixelIcon name="sparkle" size={12} className="pixel-spin" />
            SOLVING…
          </span>
        )}

        <button
          type="button"
          onClick={onOpenBackendTab}
          className={`pixel-badge cursor-pointer ${engineMode === "api" ? "pixel-badge--ice" : "pixel-badge--gold"}`}
          title="Inspect or switch backend solver connection"
        >
          <PixelIcon name="server" size={12} />
          {engineMode === "api" ? "AWS API" : "LOCAL SOLVER"}
        </button>

        <button
          type="button"
          onClick={onOpenGuide}
          className="pixel-btn pixel-btn--ghost pixel-btn--sm"
        >
          <PixelIcon name="help" size={12} />
          GUIDE
        </button>
      </div>
    </header>
  );
}
