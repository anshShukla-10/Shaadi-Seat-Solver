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

const CREST_GRID = [
  "....GGGG....",
  "...GYYYYG...",
  "..GRRRRRRG..",
  ".GRGYYYYGRG.",
  ".GRRYYYYRRG.",
  "..GGGGGGGG..",
  "..GBBBBBBG..",
  "...BBBBBB...",
];

const CREST_PALETTE: Record<string, string> = {
  G: "#f4c95d",
  Y: "#fff3b0",
  R: "#d94f70",
  B: "#8f5129",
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
  const isReady = Boolean(result) && hardCount === 0;

  return (
    <header className="pixel-frame pixel-frame--plum top-hud">
      <div className="top-hud__bunting" aria-hidden="true">
        {Array.from({ length: 24 }, (_, idx) => (
          <span
            key={idx}
            className={`top-hud__flag top-hud__flag--${idx % 3}`}
          />
        ))}
      </div>

      <div className="top-hud__brand">
        <div className="top-hud__crest" aria-hidden="true">
          <PixelSprite
            grid={CREST_GRID}
            palette={CREST_PALETTE}
            width={32}
            height={22}
          />
        </div>
        <div>
          <p className="top-hud__eyebrow">
            <PixelIcon name="snowflake" size={12} />
            SHAADI SEATING PLANNER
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
