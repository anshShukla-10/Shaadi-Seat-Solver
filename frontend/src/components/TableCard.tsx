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
        "table-card",
        `table-card--${table.zone}`,
        selected ? "table-card--selected" : "",
        dimmed ? "table-card--dimmed" : "",
        hardCount > 0 ? "table-card--conflict" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="table-card__head">
        <span className="table-card__id">{table.id}</span>
        <span
          className={`table-card__cap ${overCapacity ? "table-card__cap--over" : ""}`}
        >
          {guests.length}/{table.capacity}
        </span>
      </div>

      <div className="table-card__ring">
        <div className="table-card__cloth" aria-hidden="true">
          {table.zone === "warm" ? <BrazierSprite size="sm" /> : null}
          {table.zone === "draught" ? (
            <PixelIcon name="snowflake" size={11} className="text-[#84e6ff]" />
          ) : null}
          {table.zone === "neutral" ? (
            <PixelIcon name="sparkle" size={10} className="text-[#c8b8ff]" />
          ) : null}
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
              className="table-card__seat"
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
                <span className="table-card__empty-seat" aria-hidden="true" />
              )}
            </div>
          );
        })}
      </div>

      <div className="table-card__tags">
        <span className="table-tag">
          <PixelIcon
            name={
              table.zone === "warm"
                ? "flame"
                : table.zone === "draught"
                  ? "door"
                  : "snowflake"
            }
            size={9}
          />
          {table.zone.toUpperCase()}
        </span>
        {table.wheelchairAccessible ? (
          <span className="table-tag table-tag--ramp">
            <PixelIcon name="wheelchair" size={9} />
            RAMP
          </span>
        ) : null}
        {table.stageView ? (
          <span className="table-tag table-tag--stage">
            <PixelIcon name="eye" size={9} />
            STAGE
          </span>
        ) : null}
        {hardCount > 0 ? (
          <span className="table-tag table-tag--alert">
            <PixelIcon name="warning" size={9} />
            {hardCount}
          </span>
        ) : null}
      </div>
    </button>
  );
}
