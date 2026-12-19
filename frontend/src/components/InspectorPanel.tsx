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
  onChangeCapacity: (tableId: string, capacity: number) => void;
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
  onChangeCapacity,
}: InspectorPanelProps) {
  if (selectedTable) {
    const guests = guestsByTable.get(selectedTable.id) ?? [];
    const conflicts = conflictsByTable.get(selectedTable.id) ?? [];
    const overCapacity = guests.length > selectedTable.capacity;

    return (
      <aside
        className="rpg-board inspector-panel"
        aria-label={`Details for ${selectedTable.name}`}
      >
        <div className="inspector-panel__head">
          <div>
            <div className="flex items-center gap-2">
              <span className="pixel-badge pixel-badge--gold">
                {selectedTable.id}
              </span>
              <h2 className="pixel-heading text-lg font-bold text-[#241a26] m-0">
                {selectedTable.name}
              </h2>
            </div>
            <p className="m-0 mt-1 text-[11px] text-[#5c4033]">
              <strong
                className={overCapacity ? "text-[#b81632]" : "text-[#1e6b35]"}
              >
                {guests.length}/{selectedTable.capacity} seats
              </strong>{" "}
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

        <div className="table-capacity-setting">
          <div>
            <h3 className="pixel-label text-[10px] text-[#5c4033] m-0">TABLE SEATS</h3>
            <p className="m-0 mt-1 text-[11px] text-[#6a4e3d]">Choose 5 to 10 chairs for this table.</p>
          </div>
          <label className="table-capacity-setting__control">
            <span className="sr-only">Seats at {selectedTable.name}</span>
            <select
              value={selectedTable.capacity}
              onChange={(event) => onChangeCapacity(selectedTable.id, Number(event.target.value))}
              className="pixel-select"
            >
              {Array.from({ length: 6 }, (_, index) => index + 5).map((seats) => (
                <option key={seats} value={seats}>{seats} seats</option>
              ))}
            </select>
          </label>
        </div>

        {conflicts.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            <h3 className="pixel-label text-[10px] text-[#8c172e] m-0">
              TABLE ALERTS ({conflicts.length})
            </h3>
            <ul className="quest-list">
              {conflicts.map((conflict, idx) => (
                <li
                  key={`${conflict.constraintId}-${idx}`}
                  className={`p-2 border-2 text-[11px] ${
                    conflict.severity === "hard"
                      ? "border-[#8c172e] bg-[#ffd5dc] text-[#5c0c1c]"
                      : "border-[#8a5a1e] bg-[#ffe89e] text-[#3d2204]"
                  }`}
                >
                  <strong className="uppercase">{conflict.severity}:</strong>{" "}
                  {conflict.message}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="p-2 border-2 border-[#1e4b27] bg-[#c8f2b8] text-[#15381c] text-[11px] flex items-center gap-2 font-medium">
            <PixelIcon name="check" size={13} />
            <span>Zero broken rules at this table.</span>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <h3 className="pixel-label text-[10px] text-[#5c4033] m-0">
            SEATED GUESTS ({guests.length})
          </h3>

          {guests.length === 0 ? (
            <p className="text-[12px] text-[#6a4e3d] m-0">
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
                        <p className="m-0 font-semibold text-[12px] text-[#241a26] truncate">
                          {guest.name}
                        </p>
                        <p className="m-0 text-[10px] text-[#5c4033] flex flex-wrap items-center gap-1.5">
                          <span>Age {guest.age}</span>
                          {guest.familyId ? (
                            <span>· {guest.familyId}</span>
                          ) : null}
                          {guest.wheelchair ? (
                            <span className="text-[#196566] font-semibold">
                              · Wheelchair
                            </span>
                          ) : null}
                          {guest.elderly ? (
                            <span className="text-[#8a4c09] font-semibold">
                              · Elderly
                            </span>
                          ) : null}
                          {isLate ? (
                            <span className="text-[#b81632] font-bold">
                              · Late RSVP
                            </span>
                          ) : null}
                          {isMoved && showDiff ? (
                            <span className="text-[#8a4c09] font-bold">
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

  const hardConflicts = result.conflicts.filter((c) => c.severity === "hard");
  const softConflicts = result.conflicts.filter((c) => c.severity === "soft");

  return (
    <aside
      className="rpg-board inspector-panel"
      aria-label="Seating Quest Log and Inspector"
    >
      <div className="inspector-panel__head">
        <div>
          <p className="pixel-label text-[10px] text-[#7b4426] m-0">
            COURTYARD INSPECTOR
          </p>
          <h2 className="pixel-heading text-lg font-bold text-[#241a26] m-0 mt-0.5">
            Wedding Quest Log
          </h2>
        </div>
        <span className="pixel-badge pixel-badge--gold">
          SCORE {result.plan.score}
        </span>
      </div>

      <p className="m-0 text-[12px] text-[#5c4033]">
        Click any table on the lawn to inspect seated guests, or click a quest
        note below to jump to that table.
      </p>

      <div className="grid grid-cols-2 gap-2">
        <div className="p-2.5 border-2 border-[#7b4426] bg-[#fff8e6]">
          <p className="pixel-label text-[9px] text-[#5c4033] m-0">
            HARD CONFLICTS
          </p>
          <p
            className={`pixel-heading text-xl font-bold m-0 mt-0.5 ${
              hardConflicts.length === 0 ? "text-[#1e6b35]" : "text-[#b81632]"
            }`}
          >
            {hardConflicts.length}
          </p>
        </div>
        <div className="p-2.5 border-2 border-[#7b4426] bg-[#fff8e6]">
          <p className="pixel-label text-[9px] text-[#5c4033] m-0">
            SOFT NOTES
          </p>
          <p className="pixel-heading text-xl font-bold text-[#8a4c09] m-0 mt-0.5">
            {softConflicts.length}
          </p>
        </div>
      </div>

      {result.conflicts.length === 0 ? (
        <div className="p-3 border-2 border-[#1e4b27] bg-[#c8f2b8] text-[#15381c] text-[12px] flex items-start gap-2">
          <PixelIcon name="check" size={14} className="mt-0.5 flex-none" />
          <div>
            <strong>All quests complete!</strong> Every guest is seated with
            zero hard conflicts and zero soft warnings.
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <h3 className="pixel-label text-[10px] text-[#5c4033] m-0">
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
                      <span className="pixel-label text-[9px] block mb-0.5 text-[#7b4426]">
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
            <p className="m-0 text-[11px] text-[#5c4033]">
              +{result.conflicts.length - 12} more notes in Rules &amp; Backend.
            </p>
          ) : null}
        </div>
      )}
    </aside>
  );
}
