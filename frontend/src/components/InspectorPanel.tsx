"use client";

import PixelIcon from "@/components/pixel/PixelIcon";
import GuestSprite from "@/components/sprites/GuestSprite";
import type { Conflict, Guest, SolveResult, Table } from "@/lib/types";

interface InspectorPanelProps {
  selectedTable: Table | null;
  allTables: Table[];
  guestsByTable: Map<string, Guest[]>;
  conflictsByTable: Map<string, Conflict[]>;
  result: SolveResult;
  movedGuestIds: Set<string>;
  lateGuestIds: Set<string>;
  highlightedGuestId: string | null;
  showDiff: boolean;
  onSelectTable: (tableId: string | null) => void;
  onMoveGuest: (guestId: string, targetTableId: string) => void;
}

export default function InspectorPanel({
  selectedTable,
  allTables,
  guestsByTable,
  conflictsByTable,
  result,
  movedGuestIds,
  lateGuestIds,
  highlightedGuestId,
  showDiff,
  onSelectTable,
  onMoveGuest,
}: InspectorPanelProps) {
  if (selectedTable) {
    const guests = guestsByTable.get(selectedTable.id) ?? [];
    const conflicts = conflictsByTable.get(selectedTable.id) ?? [];
    const overCapacity = guests.length > selectedTable.capacity;

    return (
      <aside
        className="pixel-frame pixel-frame--gold inspector-panel"
        aria-label={`Details for ${selectedTable.name}`}
      >
        <div className="inspector-panel__head">
          <div>
            <div className="flex items-center gap-2">
              <span className="table-card__id">{selectedTable.id}</span>
              <h2 className="pixel-heading text-base font-bold text-[#fff6dc] m-0">
                {selectedTable.name}
              </h2>
            </div>
            <p className="m-0 mt-1 text-[11px] text-[#9aa8d4]">
              <span
                className={
                  overCapacity ? "text-[#ff5c8a] font-bold" : "text-[#84e6ff]"
                }
              >
                {guests.length}/{selectedTable.capacity} seats
              </span>{" "}
              · {selectedTable.zone.toUpperCase()} zone
              {selectedTable.wheelchairAccessible ? " · Ramp" : ""}
              {selectedTable.stageView ? " · Stage View" : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectTable(null)}
            className="pixel-btn pixel-btn--ghost pixel-btn--icon"
            aria-label="Back to Quest Log"
          >
            <PixelIcon name="close" size={12} />
          </button>
        </div>

        {conflicts.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            <h3 className="pixel-label text-[10px] text-[#ff8aad] m-0">
              TABLE ALERTS ({conflicts.length})
            </h3>
            <ul className="quest-list">
              {conflicts.map((conflict, idx) => (
                <li
                  key={`${conflict.constraintId}-${idx}`}
                  className={`p-2 border-2 text-[11px] ${
                    conflict.severity === "hard"
                      ? "border-[#ff5c8a] bg-[#361124] text-[#ffd9e4]"
                      : "border-[#b77f2d] bg-[#2a1d0b] text-[#ffe594]"
                  }`}
                >
                  <strong className="uppercase">{conflict.severity}:</strong>{" "}
                  {conflict.message}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="p-2 border-2 border-[#3fa876] bg-[#0e3021] text-[#c7f9d4] text-[11px] flex items-center gap-2">
            <PixelIcon name="check" size={13} />
            <span>Zero broken rules at this table.</span>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <h3 className="pixel-label text-[10px] text-[#ffe594] m-0">
            SEATED GUESTS ({guests.length})
          </h3>

          {guests.length === 0 ? (
            <p className="text-[12px] text-[#8a97c2] m-0">
              No guests seated at this table yet.
            </p>
          ) : (
            <ul className="inspector-guest-list">
              {guests.map((guest) => {
                const isMoved = movedGuestIds.has(guest.id);
                const isLate = lateGuestIds.has(guest.id);
                const isHighlighted = highlightedGuestId === guest.id;

                return (
                  <li
                    key={guest.id}
                    className={`inspector-guest-row ${
                      isHighlighted ? "inspector-guest-row--highlighted" : ""
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <GuestSprite
                        guest={guest}
                        moved={isMoved}
                        isLateRsvp={isLate}
                        showDiff={showDiff}
                        highlighted={isHighlighted}
                        size={26}
                      />
                      <div className="min-w-0">
                        <p className="m-0 font-semibold text-[12px] text-[#eef2ff] truncate">
                          {guest.name}
                        </p>
                        <p className="m-0 text-[10px] text-[#9aa8d4] flex flex-wrap items-center gap-1.5">
                          <span>Age {guest.age}</span>
                          {guest.familyId ? (
                            <span>· {guest.familyId}</span>
                          ) : null}
                          {guest.wheelchair ? (
                            <span className="text-[#84e6ff]">· Wheelchair</span>
                          ) : null}
                          {guest.elderly ? (
                            <span className="text-[#ffe594]">· Elderly</span>
                          ) : null}
                          {isLate ? (
                            <span className="text-[#ff8aad] font-bold">
                              · Late RSVP
                            </span>
                          ) : null}
                          {isMoved && showDiff ? (
                            <span className="text-[#f4c95d] font-bold">
                              · Moved
                            </span>
                          ) : null}
                        </p>
                      </div>
                    </div>

                    <select
                      aria-label={`Move ${guest.name} to another table`}
                      value={selectedTable.id}
                      onChange={(e) => onMoveGuest(guest.id, e.target.value)}
                      className="pixel-select text-[10px] min-h-0 py-1 px-1.5 w-[74px] flex-none"
                    >
                      {allTables.map((table) => (
                        <option key={table.id} value={table.id}>
                          {table.id}
                        </option>
                      ))}
                    </select>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    );
  }

  // Default state: Conflict Quest Log + Summary
  const hardConflicts = result.conflicts.filter((c) => c.severity === "hard");
  const softConflicts = result.conflicts.filter((c) => c.severity === "soft");

  return (
    <aside
      className="pixel-frame inspector-panel"
      aria-label="Seating Quest Log and Inspector"
    >
      <div className="inspector-panel__head">
        <div>
          <p className="pixel-label text-[10px] text-[#84e6ff] m-0">
            TABLE INSPECTOR
          </p>
          <h2 className="pixel-heading text-base font-bold text-[#ffe594] m-0 mt-0.5">
            Seating Quest Log
          </h2>
        </div>
        <span className="pixel-badge pixel-badge--gold">
          SCORE {result.plan.score}
        </span>
      </div>

      <p className="m-0 text-[12px] text-[#b8c4e8]">
        Click any table on the left to inspect its guests, or click a note below
        to jump directly to an affected table.
      </p>

      <div className="grid grid-cols-2 gap-2">
        <div className="p-2.5 border-2 border-[#353b6e] bg-[#0b1024]">
          <p className="pixel-label text-[9px] text-[#9aa8d4] m-0">
            HARD CONFLICTS
          </p>
          <p
            className={`pixel-heading text-xl font-bold m-0 mt-0.5 ${
              hardConflicts.length === 0 ? "text-[#63e6a0]" : "text-[#ff5c8a]"
            }`}
          >
            {hardConflicts.length}
          </p>
        </div>
        <div className="p-2.5 border-2 border-[#353b6e] bg-[#0b1024]">
          <p className="pixel-label text-[9px] text-[#9aa8d4] m-0">
            SOFT NOTES
          </p>
          <p className="pixel-heading text-xl font-bold text-[#ffe594] m-0 mt-0.5">
            {softConflicts.length}
          </p>
        </div>
      </div>

      {result.conflicts.length === 0 ? (
        <div className="p-3 border-2 border-[#3fa876] bg-[#0e3021] text-[#c7f9d4] text-[12px] flex items-start gap-2">
          <PixelIcon name="check" size={14} className="mt-0.5 flex-none" />
          <div>
            <strong>All quests complete!</strong> Every guest is seated with
            zero hard conflicts and zero soft warnings.
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <h3 className="pixel-label text-[10px] text-[#ffe594] m-0">
            ACTIVE NOTES ({result.conflicts.length})
          </h3>
          <ul className="quest-list">
            {result.conflicts.slice(0, 12).map((conflict, idx) => {
              const targetTableId =
                conflict.tableId ??
                result.plan.assignments.find((a) =>
                  conflict.guestIds.includes(a.guestId),
                )?.tableId;

              return (
                <li key={`${conflict.constraintId}-${idx}`}>
                  <button
                    type="button"
                    disabled={!targetTableId}
                    onClick={() => targetTableId && onSelectTable(targetTableId)}
                    className={`quest-item ${
                      conflict.severity === "hard" ? "quest-item--hard" : ""
                    }`}
                  >
                    <div className="text-[11px] leading-snug">
                      <span className="pixel-label text-[9px] block mb-0.5 opacity-85">
                        {conflict.severity} ·{" "}
                        {conflict.type.replaceAll("_", " ")}
                      </span>
                      {conflict.message}
                    </div>
                    {targetTableId ? (
                      <span className="pixel-badge pixel-badge--gold flex-none">
                        {targetTableId}
                        <PixelIcon name="arrow-right" size={10} />
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
          {result.conflicts.length > 12 ? (
            <p className="m-0 text-[11px] text-[#8a97c2]">
              +{result.conflicts.length - 12} more notes in Rules &amp; Backend
              tab.
            </p>
          ) : null}
        </div>
      )}
    </aside>
  );
}
