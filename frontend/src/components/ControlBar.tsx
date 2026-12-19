"use client";

import PixelIcon from "./pixel/PixelIcon";
import type { SolveResult } from "@/lib/types";

interface ControlBarProps {
  isPending: boolean;
  lateAdded: boolean;
  showDiff: boolean;
  canDiff: boolean;
  totalSeats: number;
  totalGuests: number;
  result: SolveResult | null;
  onSolve: () => void;
  onSimulateRsvp: () => void;
  onToggleDiff: () => void;
  onReset: () => void;
}

export default function ControlBar({
  isPending,
  lateAdded,
  showDiff,
  canDiff,
  totalSeats,
  totalGuests,
  result,
  onSolve,
  onSimulateRsvp,
  onToggleDiff,
  onReset,
}: ControlBarProps) {
  const seated = result?.plan.assignments.length ?? 0;
  const occupancyPct =
    totalGuests > 0 ? Math.round((seated / totalGuests) * 100) : 0;
  const pips = Math.round(occupancyPct / 5);

  return (
    <section
      className="rpg-board control-bar"
      aria-label="Seating Solver Controls"
    >
      <div className="control-bar__row">
        <div className="control-bar__actions">
          <button
            type="button"
            onClick={onSolve}
            disabled={isPending}
            className="pixel-btn pixel-btn--primary"
          >
            <span className="control-bar__step" aria-hidden="true">
              1
            </span>
            <PixelIcon
              name="sparkle"
              size={13}
              className={isPending ? "pixel-spin" : undefined}
            />
            {isPending ? "SOLVING…" : "SOLVE SEATING"}
          </button>

          <button
            type="button"
            onClick={onSimulateRsvp}
            disabled={isPending || lateAdded || !result}
            className="pixel-btn pixel-btn--accent"
          >
            <span className="control-bar__step" aria-hidden="true">
              2
            </span>
            <PixelIcon name="user-plus" size={13} />
            Simulate Late RSVP (+8 guests, 1 wheelchair)
          </button>

          <button
            type="button"
            onClick={onToggleDiff}
            disabled={!canDiff || isPending}
            aria-pressed={showDiff}
            className="pixel-btn pixel-btn--ice"
          >
            <span className="control-bar__step" aria-hidden="true">
              3
            </span>
            <PixelIcon name="eye" size={13} />
            {showDiff ? "HIDE CHANGES" : "SHOW CHANGES"}
          </button>

          <button
            type="button"
            onClick={onReset}
            disabled={isPending}
            className="pixel-btn pixel-btn--ghost"
          >
            <PixelIcon name="reset" size={13} />
            RESET
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {lateAdded ? (
            <span className="pixel-badge pixel-badge--bad">
              <PixelIcon name="sparkle" size={11} />
              LATE RSVP · {totalGuests} GUESTS
            </span>
          ) : (
            <span className="pixel-badge pixel-badge--ice">
              <PixelIcon name="users" size={11} />
              {totalGuests} GUESTS · {totalSeats} SEATS
            </span>
          )}
        </div>
      </div>

      {result ? (
        <div className="control-bar__telemetry">
          <div className="occupancy-bar">
            <span className="pixel-label text-[10px] text-[#3d2204] font-bold whitespace-nowrap">
              SEATED {seated}/{totalGuests} ({occupancyPct}%)
            </span>
            <div className="occupancy-bar__track" aria-hidden="true">
              {Array.from({ length: 20 }, (_, i) => (
                <span
                  key={i}
                  className={`occupancy-bar__pip ${
                    i < pips ? "occupancy-bar__pip--on" : ""
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#2c1d18]">
            <span>
              Hard:{" "}
              <strong
                className={
                  result.stats.hardConflictCount === 0
                    ? "text-[#1e6b35]"
                    : "text-[#b81632]"
                }
              >
                {result.stats.hardConflictCount}
              </strong>
            </span>
            <span>
              Soft:{" "}
              <strong className="text-[#8a4c09]">
                {result.stats.softConflictCount}
              </strong>
            </span>
            <span>
              Moved:{" "}
              <strong className="text-[#196566]">
                {result.movedGuestIds.length}
              </strong>
            </span>
            <span className="text-[#6a4e3d]">
              {result.stats.iterations} iter · {result.stats.durationMs} ms
            </span>
          </div>
        </div>
      ) : null}
    </section>
  );
}
