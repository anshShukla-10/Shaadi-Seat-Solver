"use client";

import type { CSSProperties } from "react";
import BrazierSprite from "./BrazierSprite";
import PixelIcon from "./pixel/PixelIcon";
import GuestSprite from "./sprites/GuestSprite";
import type { Conflict, Guest, Table } from "@/lib/types";

interface TableCardProps {
  table: Table;
  guests: Guest[];
  conflicts: Conflict[];
  movedGuestIds: Set<string>;
  lateGuestIds: Set<string>;
  highlightedGuestId: string | null;
  showDiff: boolean;
  selected: boolean;
  dimmed: boolean;
  detailed: boolean;
  onSelect: (tableId: string) => void;
}

export default function TableCard({
  table,
  guests,
  conflicts,
  movedGuestIds,
  lateGuestIds,
  highlightedGuestId,
  showDiff,
  selected,
  dimmed,
  detailed,
  onSelect,
}: TableCardProps) {
  const overCapacity = guests.length > table.capacity;
  const hardCount = conflicts.filter((c) => c.severity === "hard").length;
  const seatCount = Math.max(table.capacity, guests.length);
  const seatRadius = 40;
  const spriteSize = detailed ? 22 : 17;

  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={`${table.name}, ${guests.length} of ${table.capacity} seats filled, ${table.zone} zone${
        hardCount > 0 ? `, ${hardCount} hard conflicts` : ""
      }`}
      onClick={() => onSelect(table.id)}
      className={[
        "table-node",
        `table-node--${table.zone}`,
        selected ? "table-node--selected" : "",
        dimmed ? "table-node--dimmed" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {hardCount > 0 ? (
        <span className="table-node__quest-ping" aria-hidden="true">
          ! {hardCount}
        </span>
      ) : null}

      <div className="table-node__ring">
        <div className="table-node__cloth" aria-hidden="true">
          <span className="table-node__runner" />
          <span className="table-node__petal table-node__petal--a" />
          <span className="table-node__petal table-node__petal--b" />
          <span className="table-node__dish table-node__dish--a" />
          <span className="table-node__dish table-node__dish--b" />
          <div className="table-node__centerpiece">
            {table.zone === "warm" ? <BrazierSprite size="sm" /> : null}
            {table.zone === "draught" ? (
              <PixelIcon name="snowflake" size={11} className="text-[#1d5d5e]" />
            ) : null}
            {table.zone === "neutral" ? (
              <PixelIcon name="sparkle" size={10} className="text-[#d42d49]" />
            ) : null}
          </div>
        </div>

        {Array.from({ length: seatCount }, (_, index) => {
          const angle = (index / seatCount) * Math.PI * 2 - Math.PI / 2;
          const style = {
            left: `${50 + Math.cos(angle) * seatRadius}%`,
            top: `${50 + Math.sin(angle) * seatRadius}%`,
          } as CSSProperties;
          const guest = guests[index];

          return (
            <div
              key={guest?.id ?? `seat-${table.id}-${index}`}
              className="table-node__seat"
              style={style}
            >
              {guest ? (
                <GuestSprite
                  guest={guest}
                  moved={movedGuestIds.has(guest.id)}
                  isLateRsvp={lateGuestIds.has(guest.id)}
                  showDiff={showDiff}
                  highlighted={highlightedGuestId === guest.id}
                  size={spriteSize}
                />
              ) : (
                <span className="table-node__empty-chair" aria-hidden="true" />
              )}
            </div>
          );
        })}
      </div>

      <span
        className={`table-node__signpost ${overCapacity ? "table-node__signpost--over" : ""}`}
      >
        <strong>{table.id}</strong>
        <span>
          {guests.length}/{table.capacity}
        </span>
        {table.wheelchairAccessible ? (
          <PixelIcon
            name="wheelchair"
            size={9}
            className="text-[#1e4b27]"
            title="Wheelchair ramp"
          />
        ) : null}
        {table.stageView ? (
          <PixelIcon
            name="eye"
            size={9}
            className="text-[#d42d49]"
            title="Stage view"
          />
        ) : null}
      </span>
    </button>
  );
}
