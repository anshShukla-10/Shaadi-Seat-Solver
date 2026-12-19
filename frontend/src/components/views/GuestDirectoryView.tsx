"use client";

import { useMemo, useState } from "react";
import PixelIcon from "@/components/pixel/PixelIcon";
import GuestSprite from "@/components/sprites/GuestSprite";
import type {
  Guest,
  GuestFilter,
  SolveResult,
  Table,
  WeddingState,
} from "@/lib/types";

interface GuestDirectoryViewProps {
  state: WeddingState;
  result: SolveResult;
  tablesById: Map<string, Table>;
  guestTableMap: Map<string, string>;
  movedGuestIds: Set<string>;
  lateGuestIds: Set<string>;
  onLocateGuest: (tableId: string, guestId: string) => void;
}

const GUEST_FILTERS: Array<{ id: GuestFilter; label: string }> = [
  { id: "all", label: "All Guests" },
  { id: "wheelchair", label: "Wheelchair" },
  { id: "elderly", label: "Elderly" },
  { id: "feuds", label: "Has Feuds" },
  { id: "late", label: "Late RSVP" },
  { id: "moved", label: "Moved" },
  { id: "conflicts", label: "In Conflict" },
];

export default function GuestDirectoryView({
  state,
  result,
  tablesById,
  guestTableMap,
  movedGuestIds,
  lateGuestIds,
  onLocateGuest,
}: GuestDirectoryViewProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<GuestFilter>("all");
  const [showAll, setShowAll] = useState(false);

  const conflictGuestIds = useMemo(() => {
    const ids = new Set<string>();
    for (const conflict of result.conflicts) {
      for (const guestId of conflict.guestIds) ids.add(guestId);
    }
    return ids;
  }, [result.conflicts]);

  const filteredGuests = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.guests.filter((guest: Guest) => {
      if (q) {
        const tableId = guestTableMap.get(guest.id) ?? "";
        const match =
          guest.name.toLowerCase().includes(q) ||
          guest.id.toLowerCase().includes(q) ||
          (guest.familyId ?? "").toLowerCase().includes(q) ||
          tableId.toLowerCase().includes(q);
        if (!match) return false;
      }

      switch (filter) {
        case "wheelchair":
          return guest.wheelchair;
        case "elderly":
          return guest.elderly;
        case "feuds":
          return Boolean(guest.feuds && guest.feuds.length > 0);
        case "late":
          return lateGuestIds.has(guest.id);
        case "moved":
          return movedGuestIds.has(guest.id);
        case "conflicts":
          return conflictGuestIds.has(guest.id);
        default:
          return true;
      }
    });
  }, [
    conflictGuestIds,
    filter,
    guestTableMap,
    lateGuestIds,
    movedGuestIds,
    query,
    state.guests,
  ]);

  const displayed = showAll ? filteredGuests : filteredGuests.slice(0, 60);

  return (
    <section
      className="rpg-board p-4 flex flex-col gap-4"
      aria-label="Guest Book"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="pixel-heading text-xl font-bold text-[#241a26] m-0">
            Royal Guest &amp; Family Book
          </h2>
          <p className="m-0 mt-0.5 text-[12px] text-[#5c4033]">
            Showing {displayed.length} of {filteredGuests.length} matching
            guests ({state.guests.length} total). Click &ldquo;Locate&rdquo; to
            highlight them on the Courtyard Map.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="roster-search" className="sr-only">
            Search guests by name, family, or table
          </label>
          <input
            id="roster-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, F001, T12…"
            className="pixel-input w-64"
          />
        </div>
      </div>

      <div
        className="filter-pills"
        role="group"
        aria-label="Filter guest book"
      >
        {GUEST_FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={filter === item.id}
            onClick={() => setFilter(item.id)}
            className="filter-pill"
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto border-3 border-[#341a10] bg-[#fff8e6]">
        <table className="w-full border-collapse text-left text-[12px]">
          <thead>
            <tr className="border-b-3 border-[#341a10] bg-[#7b4426] text-[#fff6dc] pixel-label text-[10px]">
              <th scope="col" className="py-2.5 px-3">
                Guest
              </th>
              <th scope="col" className="py-2.5 px-3">
                Family
              </th>
              <th scope="col" className="py-2.5 px-3">
                Needs &amp; Traits
              </th>
              <th scope="col" className="py-2.5 px-3">
                Assigned Table
              </th>
              <th scope="col" className="py-2.5 px-3 text-right">
                Action
              </th>
            </tr>
          </thead>
          <tbody>
            {displayed.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="py-8 text-center text-[#6a4e3d] text-[13px]"
                >
                  No guests match the active filter.
                </td>
              </tr>
            ) : (
              displayed.map((guest) => {
                const tableId = guestTableMap.get(guest.id);
                const table = tableId ? tablesById.get(tableId) : undefined;
                const isMoved = movedGuestIds.has(guest.id);
                const isLate = lateGuestIds.has(guest.id);
                const hasConflict = conflictGuestIds.has(guest.id);

                return (
                  <tr
                    key={guest.id}
                    className="border-b border-[#d3b885] hover:bg-[#f6e8c8]"
                  >
                    <td className="py-2 px-3">
                      <div className="flex items-center gap-2.5">
                        <GuestSprite
                          guest={guest}
                          moved={isMoved}
                          isLateRsvp={isLate}
                          showDiff={isMoved}
                          size={22}
                        />
                        <div>
                          <div className="font-semibold text-[#241a26]">
                            {guest.name}
                          </div>
                          <div className="text-[10px] text-[#5c4033]">
                            {guest.id} · Age {guest.age}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2 px-3 text-[#2c1d18] font-medium">
                      {guest.familyId ?? "—"}
                    </td>
                    <td className="py-2 px-3">
                      <div className="flex flex-wrap gap-1.5">
                        {guest.wheelchair ? (
                          <span className="pixel-badge pixel-badge--ice">
                            Wheelchair
                          </span>
                        ) : null}
                        {guest.elderly ? (
                          <span className="pixel-badge pixel-badge--gold">
                            Elderly
                          </span>
                        ) : null}
                        {guest.feuds && guest.feuds.length > 0 ? (
                          <span className="pixel-badge pixel-badge--bad">
                            Feuds ({guest.feuds.length})
                          </span>
                        ) : null}
                        {isLate ? (
                          <span className="pixel-badge pixel-badge--bad">
                            Late RSVP
                          </span>
                        ) : null}
                        {isMoved ? (
                          <span className="pixel-badge pixel-badge--gold">
                            Moved
                          </span>
                        ) : null}
                        {hasConflict ? (
                          <span className="pixel-badge pixel-badge--bad">
                            Conflict
                          </span>
                        ) : null}
                        {!guest.wheelchair &&
                        !guest.elderly &&
                        !(guest.feuds && guest.feuds.length > 0) &&
                        !isLate &&
                        !isMoved &&
                        !hasConflict ? (
                          <span className="text-[#7c604e]">Standard</span>
                        ) : null}
                      </div>
                    </td>
                    <td className="py-2 px-3">
                      {table ? (
                        <span className="pixel-badge pixel-badge--gold">
                          {table.id} · {table.zone.toUpperCase()}
                        </span>
                      ) : (
                        <span className="text-[#b81632] font-bold">
                          Unseated
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        disabled={!tableId}
                        onClick={() =>
                          tableId && onLocateGuest(tableId, guest.id)
                        }
                        className="pixel-btn pixel-btn--ghost pixel-btn--sm"
                      >
                        <PixelIcon name="map" size={11} />
                        LOCATE
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {filteredGuests.length > 60 ? (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="pixel-btn pixel-btn--ghost pixel-btn--sm"
          >
            {showAll
              ? "SHOW FIRST 60 GUESTS"
              : `SHOW ALL ${filteredGuests.length} MATCHING GUESTS`}
          </button>
        </div>
      ) : null}
    </section>
  );
}
