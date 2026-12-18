"use client";

import { useMemo } from "react";
import PixelIcon from "./pixel/PixelIcon";
import type { Conflict, SolveResult } from "@/lib/types";

interface ScorePanelProps {
  result: SolveResult;
  lateAdded: boolean;
}

const TYPE_LABELS: Record<Conflict["type"], string> = {
  feud: "FEUDING GUESTS",
  wheelchair: "WHEELCHAIR ACCESS",
  elderly_draught: "ELDERLY IN DRAUGHT",
  family_together: "SPLIT FAMILIES",
  stage_view: "STAGE VIEW REQUESTS",
  reserved_table: "RESERVED TABLES",
  capacity: "OVER CAPACITY",
};

export default function ScorePanel({ result, lateAdded }: ScorePanelProps) {
  const { plan, state, conflicts, movedGuestIds, stats } = result;

  const breakdown = useMemo(() => {
    const counts = new Map<string, { count: number; severity: string }>();
    for (const conflict of conflicts) {
      const key = `${conflict.severity}:${conflict.type}`;
      const existing = counts.get(key);
      if (existing) existing.count++;
      else counts.set(key, { count: 1, severity: conflict.severity });
    }
    return [...counts.entries()]
      .map(([key, value]) => {
        const [, type] = key.split(":");
        return {
          type: type as Conflict["type"],
          count: value.count,
          severity: value.severity,
        };
      })
      .sort((a, b) =>
        a.severity === b.severity
          ? b.count - a.count
          : a.severity === "hard"
            ? -1
            : 1,
      );
  }, [conflicts]);

  const hardConflicts = stats.hardConflictCount;
  const seated = plan.assignments.length;
  const totalGuests = state.guests.length;
  const tablesUsed = new Set(plan.assignments.map((a) => a.tableId)).size;
  const occupancyPct =
    totalGuests > 0 ? Math.round((seated / totalGuests) * 100) : 0;
  const meterBlocks = Math.round(occupancyPct / 5);

  return (
    <section className="scoreboard">
      <div className="pixel-panel scoreboard__main">
        <div className="scoreboard__head">
          <h2 className="scoreboard__title">
            <PixelIcon name="activity" size={12} />
            SCORE BOARD
          </h2>
          {hardConflicts === 0 ? (
            <span className="score-badge score-badge--ok">
              <PixelIcon name="check" size={11} />
              ZERO HARD CONFLICTS
            </span>
          ) : (
            <span className="score-badge score-badge--bad">
              <PixelIcon name="warning" size={11} />
              {hardConflicts} HARD CONFLICT{hardConflicts === 1 ? "" : "S"}
            </span>
          )}
        </div>

        <div className="scoreboard__stats">
          <div className="stat-tile stat-tile--hard">
            <span className="stat-tile__label">
              <PixelIcon name="warning" size={10} />
              HARD
            </span>
            <strong
              className={
                hardConflicts === 0
                  ? "stat-tile__value stat-tile__value--ok"
                  : "stat-tile__value stat-tile__value--bad"
              }
            >
              {hardConflicts}
            </strong>
            <small>PENALTY {plan.hardPenalty}</small>
          </div>

          <div className="stat-tile stat-tile--soft">
            <span className="stat-tile__label">
              <PixelIcon name="flame" size={10} />
              SOFT
            </span>
            <strong className="stat-tile__value stat-tile__value--warm">
              {plan.softPenalty}
            </strong>
            <small>
              {stats.softConflictCount} NOTE
              {stats.softConflictCount === 1 ? "" : "S"}
            </small>
          </div>

          <div className="stat-tile stat-tile--moved">
            <span className="stat-tile__label">
              <PixelIcon name="shuffle" size={10} />
              MOVED
            </span>
            <strong className="stat-tile__value stat-tile__value--ice">
              {movedGuestIds.length}
            </strong>
            <small>+150 EACH</small>
          </div>

          <div className="stat-tile stat-tile--seated">
            <span className="stat-tile__label">
              <PixelIcon name="users" size={10} />
              SEATED
            </span>
            <strong className="stat-tile__value">
              {seated}
              <span className="stat-tile__total">/{totalGuests}</span>
            </strong>
            <small>
              {tablesUsed}/{state.tables.length} TABLES
            </small>
          </div>
        </div>

        <div className="occupancy">
          <div className="occupancy__labels">
            <span>
              OCCUPANCY {occupancyPct}%
              {lateAdded ? " · LATE RSVP +8" : ""}
            </span>
            <span>
              SCORE {plan.score} · {stats.iterations} ITER ·{" "}
              {stats.durationMs} MS
            </span>
          </div>
          <div className="pixel-meter" aria-hidden="true">
            {Array.from({ length: 20 }, (_, index) => (
              <span
                key={index}
                className={
                  index < meterBlocks
                    ? "pixel-meter__block pixel-meter__block--filled"
                    : "pixel-meter__block"
                }
              />
            ))}
          </div>
        </div>
      </div>

      <div className="pixel-panel scoreboard__constraints">
        <h2 className="scoreboard__title">
          <PixelIcon name="flame" size={12} />
          CONSTRAINT SCROLL
        </h2>

        {breakdown.length === 0 ? (
          <p className="constraint-empty">
            <PixelIcon name="check" size={11} />
            NO BROKEN CONSTRAINTS — EVERY GUEST HAS A SEAT
          </p>
        ) : (
          <ul className="constraint-list">
            {breakdown.map((item) => (
              <li
                key={`${item.severity}:${item.type}`}
                className="constraint-row"
              >
                <span
                  className={`constraint-row__dot constraint-row__dot--${item.severity}`}
                />
                <span className="constraint-row__label">
                  {TYPE_LABELS[item.type]}
                </span>
                <span
                  className={`constraint-row__count constraint-row__count--${item.severity}`}
                >
                  {item.count}
                </span>
              </li>
            ))}
          </ul>
        )}

        {conflicts.length > 0 ? (
          <div className="constraint-feed">
            {conflicts.slice(0, 3).map((conflict, index) => (
              <p
                key={`${conflict.constraintId}-${index}`}
                className={`constraint-feed__item constraint-feed__item--${conflict.severity}`}
              >
                <PixelIcon
                  name={conflict.severity === "hard" ? "warning" : "flame"}
                  size={10}
                />
                <span>
                  {conflict.severity.toUpperCase()}: {conflict.message}
                </span>
              </p>
            ))}
            {conflicts.length > 3 ? (
              <p className="constraint-feed__more">
                +{conflicts.length - 3} MORE NOTES — CLICK A TABLE
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
