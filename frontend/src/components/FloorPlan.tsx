"use client";

import { LayoutGroup } from "motion/react";
import { useMemo, useState } from "react";
import BrazierSprite from "./BrazierSprite";
import DraughtDoor from "./DraughtDoor";
import InspectorPanel from "./InspectorPanel";
import PixelIcon from "./pixel/PixelIcon";
import MandapStageSprite from "./sprites/MandapStageSprite";
import TableCard from "./TableCard";
import type {
  Conflict,
  Guest,
  SolveResult,
  Table,
  TableFilter,
  WeddingState,
} from "@/lib/types";

interface FloorPlanProps {
  state: WeddingState;
  result: SolveResult;
  guestsByTable: Map<string, Guest[]>;
  conflictsByTable: Map<string, Conflict[]>;
  movedGuestIds: Set<string>;
  lateGuestIds: Set<string>;
  selectedTableId: string | null;
  highlightedGuestId: string | null;
  tableFilter: TableFilter;
  searchQuery: string;
  showDiff: boolean;
  onSelectTable: (tableId: string | null) => void;
  onChangeFilter: (filter: TableFilter) => void;
  onChangeSearch: (query: string) => void;
  onMoveGuest: (guestId: string, targetTableId: string) => void;
}

const FILTER_OPTIONS: Array<{ id: TableFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "warm", label: "Warm" },
  { id: "neutral", label: "Neutral" },
  { id: "draught", label: "Draught" },
  { id: "accessible", label: "Ramp" },
  { id: "stage", label: "Stage View" },
  { id: "conflicts", label: "Conflicts" },
  { id: "moved", label: "Changed" },
];

export default function FloorPlan({
  state,
  result,
  guestsByTable,
  conflictsByTable,
  movedGuestIds,
  lateGuestIds,
  selectedTableId,
  highlightedGuestId,
  tableFilter,
  searchQuery,
  showDiff,
  onSelectTable,
  onChangeFilter,
  onChangeSearch,
  onMoveGuest,
}: FloorPlanProps) {
  const [detailedZoom, setDetailedZoom] = useState(false);

  const { leftTables, rightTables } = useMemo(() => {
    const left: Table[] = [];
    const right: Table[] = [];
    state.tables.forEach((table, index) => {
      const column = index % 8;
      if (column < 4) left.push(table);
      else right.push(table);
    });
    return { leftTables: left, rightTables: right };
  }, [state.tables]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchesFilter = (table: Table): boolean => {
    const guests = guestsByTable.get(table.id) ?? [];
    const conflicts = conflictsByTable.get(table.id) ?? [];

    if (normalizedQuery) {
      const tableMatch =
        table.id.toLowerCase().includes(normalizedQuery) ||
        table.name.toLowerCase().includes(normalizedQuery);
      const guestMatch = guests.some(
        (g) =>
          g.name.toLowerCase().includes(normalizedQuery) ||
          (g.familyId ?? "").toLowerCase().includes(normalizedQuery),
      );
      if (!tableMatch && !guestMatch) return false;
    }

    switch (tableFilter) {
      case "warm":
        return table.zone === "warm";
      case "neutral":
        return table.zone === "neutral";
      case "draught":
        return table.zone === "draught";
      case "accessible":
        return table.wheelchairAccessible;
      case "stage":
        return table.stageView;
      case "conflicts":
        return conflicts.length > 0;
      case "moved":
        return guests.some(
          (g) => movedGuestIds.has(g.id) || lateGuestIds.has(g.id),
        );
      default:
        return true;
    }
  };

  const selectedTable =
    state.tables.find((table) => table.id === selectedTableId) ?? null;

  const renderTable = (table: Table) => {
    const isMatch = matchesFilter(table);
    return (
      <TableCard
        key={table.id}
        table={table}
        guests={guestsByTable.get(table.id) ?? []}
        conflicts={conflictsByTable.get(table.id) ?? []}
        movedGuestIds={movedGuestIds}
        lateGuestIds={lateGuestIds}
        highlightedGuestId={highlightedGuestId}
        showDiff={showDiff}
        selected={selectedTableId === table.id}
        dimmed={!isMatch}
        detailed={detailedZoom}
        onSelect={(tableId) =>
          onSelectTable(selectedTableId === tableId ? null : tableId)
        }
      />
    );
  };

  return (
    <div className="map-workspace">
      <div className="map-stage-column">
        <div className="pixel-frame map-toolbar">
          <div
            className="filter-pills"
            role="group"
            aria-label="Filter tables by zone or status"
          >
            {FILTER_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={tableFilter === option.id}
                onClick={() => onChangeFilter(option.id)}
                className="filter-pill"
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative flex items-center">
              <label htmlFor="map-search" className="sr-only">
                Find guest, family, or table
              </label>
              <input
                id="map-search"
                type="search"
                value={searchQuery}
                onChange={(e) => onChangeSearch(e.target.value)}
                placeholder="Find guest or T01…"
                className="pixel-input w-44"
              />
            </div>

            <button
              type="button"
              onClick={() => setDetailedZoom((z) => !z)}
              aria-pressed={detailedZoom}
              className="pixel-btn pixel-btn--ghost pixel-btn--sm"
              title="Toggle between Fit-to-Screen and Detailed Zoom"
            >
              <PixelIcon
                name={detailedZoom ? "zoom-out" : "zoom-in"}
                size={12}
              />
              {detailedZoom ? "FIT VIEW" : "ZOOM IN"}
            </button>
          </div>
        </div>

        <LayoutGroup id="floor-plan">
          <div
            className="tent-viewport"
            tabIndex={0}
            aria-label="Winter wedding tent floor plan"
          >
            <div
              className={`tent-canvas ${detailedZoom ? "tent-canvas--detailed" : ""}`}
            >
              <MandapStageSprite />

              <div className="tent-perimeter">
                <BrazierSprite
                  size="md"
                  className="tent-brazier-corner tent-brazier-corner--tl"
                />
                <BrazierSprite
                  size="md"
                  className="tent-brazier-corner tent-brazier-corner--tr"
                />
                <BrazierSprite
                  size="md"
                  className="tent-brazier-corner tent-brazier-corner--bl"
                />
                <BrazierSprite
                  size="md"
                  className="tent-brazier-corner tent-brazier-corner--br"
                />

                <div className="tent-door-slot tent-door-slot--left">
                  <DraughtDoor side="left" />
                </div>
                <div className="tent-door-slot tent-door-slot--right">
                  <DraughtDoor side="right" />
                </div>

                <div className="tent-wings">
                  <div className="tent-wing-grid">
                    {leftTables.map(renderTable)}
                  </div>

                  <div className="tent-aisle" aria-hidden="true">
                    {Array.from({ length: 6 }, (_, idx) => (
                      <span
                        key={idx}
                        className="tent-aisle__lantern"
                        style={{ animationDelay: `${(idx % 3) * 0.35}s` }}
                      />
                    ))}
                  </div>

                  <div className="tent-wing-grid">
                    {rightTables.map(renderTable)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </LayoutGroup>
      </div>

      <InspectorPanel
        selectedTable={selectedTable}
        allTables={state.tables}
        guestsByTable={guestsByTable}
        conflictsByTable={conflictsByTable}
        result={result}
        movedGuestIds={movedGuestIds}
        lateGuestIds={lateGuestIds}
        highlightedGuestId={highlightedGuestId}
        showDiff={showDiff}
        onSelectTable={onSelectTable}
        onMoveGuest={onMoveGuest}
      />
    </div>
  );
}
