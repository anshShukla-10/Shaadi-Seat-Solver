"use client";

import { LayoutGroup } from "motion/react";
import { useMemo, useState } from "react";
import BrazierSprite from "./BrazierSprite";
import DraughtDoor from "./DraughtDoor";
import InspectorPanel from "./InspectorPanel";
import PixelIcon from "./pixel/PixelIcon";
import {
  MarigoldGarlandSprite,
  PineTreeSprite,
  PixelTreeSprite,
  PottedPlantSprite,
  RoseBushSprite,
  StoneFountainSprite,
  StoneLanternSprite,
} from "./sprites/GardenProps";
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
  onChangeCapacity: (tableId: string, capacity: number) => void;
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
  onChangeCapacity,
}: FloorPlanProps) {
  const [detailedZoom, setDetailedZoom] = useState(false);

  const { leftTables, rightTables, annexTables } = useMemo(() => {
    const left: Table[] = [];
    const right: Table[] = [];
    state.tables.slice(0, 40).forEach((table, index) => {
      const column = index % 8;
      if (column < 4) left.push(table);
      else right.push(table);
    });
    return {
      leftTables: left,
      rightTables: right,
      annexTables: state.tables.slice(40),
    };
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
        <div className="rpg-board map-toolbar">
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
            <div>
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
            className="courtyard-viewport"
            tabIndex={0}
            aria-label="Floral garden wedding courtyard map"
          >
            <div
              className={`courtyard-canvas ${detailedZoom ? "courtyard-canvas--detailed" : ""}`}
            >
              {/* North Garden Flora flanking the Rose Archway Mandap */}
              <div className="courtyard-north-flora">
                <div
                  className="hidden sm:flex items-end gap-1.5"
                  aria-hidden="true"
                >
                  <PineTreeSprite size={54} />
                  <PixelTreeSprite size={78} />
                  <RoseBushSprite size={42} />
                </div>

                <MandapStageSprite />

                <div
                  className="hidden sm:flex items-end gap-1.5"
                  aria-hidden="true"
                >
                  <RoseBushSprite size={42} />
                  <PixelTreeSprite size={78} />
                  <PineTreeSprite size={54} />
                </div>
              </div>

              {/* Sandstone Terrace + Lush Dining Lawns + Central Fountain Walkway */}
              <div className="courtyard-terrace">
                <div className="courtyard-swag" aria-hidden="true">
                  <MarigoldGarlandSprite count={22} />
                </div>
                <div className="courtyard-corner-prop courtyard-corner-prop--tl">
                  <div className="flex items-end gap-1">
                    <BrazierSprite size="md" />
                    <RoseBushSprite size={28} />
                  </div>
                </div>
                <div className="courtyard-corner-prop courtyard-corner-prop--tr">
                  <div className="flex items-end gap-1">
                    <RoseBushSprite size={28} />
                    <BrazierSprite size="md" />
                  </div>
                </div>
                <div className="courtyard-corner-prop courtyard-corner-prop--bl">
                  <div className="flex items-end gap-1">
                    <PottedPlantSprite size={28} />
                    <PixelTreeSprite size={42} />
                  </div>
                </div>
                <div className="courtyard-corner-prop courtyard-corner-prop--br">
                  <div className="flex items-end gap-1">
                    <PixelTreeSprite size={42} />
                    <PottedPlantSprite size={28} />
                  </div>
                </div>

                <div className="courtyard-door-slot courtyard-door-slot--left">
                  <DraughtDoor side="left" />
                </div>
                <div className="courtyard-door-slot courtyard-door-slot--right">
                  <DraughtDoor side="right" />
                </div>

                <div className="courtyard-wings">
                  <div className="courtyard-lawn-wing">
                    {leftTables.map(renderTable)}
                  </div>

                  <div className="courtyard-walkway" aria-hidden="true">
                    <div className="courtyard-walkway__landing">
                      <StoneLanternSprite size={24} />
                      <span>GARDEN WALK</span>
                    </div>
                    <div className="courtyard-walkway__stones">
                      <i /><i /><i /><i /><i />
                    </div>
                    <div className="courtyard-walkway__petals">
                      <i /><i /><i /><i /><i />
                    </div>
                    <RoseBushSprite size={32} />
                    <StoneFountainSprite size={46} />
                    <RoseBushSprite size={32} />
                    <div className="courtyard-walkway__petals">
                      <i /><i /><i /><i /><i />
                    </div>
                    <div className="courtyard-walkway__stones">
                      <i /><i /><i /><i /><i />
                    </div>
                    <StoneLanternSprite size={24} />
                  </div>

                  <div className="courtyard-lawn-wing">
                    {rightTables.map(renderTable)}
                  </div>
                </div>

                {annexTables.length > 0 ? (
                  <div
                    className="courtyard-annex"
                    aria-label="Garden annex tables"
                  >
                    <span className="courtyard-annex__label">
                      GARDEN ANNEX · EXTRA SEATING
                    </span>
                    <div className="courtyard-annex__tables">
                      {annexTables.map(renderTable)}
                    </div>
                  </div>
                ) : null}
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
        onChangeCapacity={onChangeCapacity}
      />
    </div>
  );
}
