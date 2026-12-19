"use client";

import { useState } from "react";
import BrazierSprite from "@/components/BrazierSprite";
import ControlBar from "@/components/ControlBar";
import FloorPlan from "@/components/FloorPlan";
import QuickGuideDialog from "@/components/layout/QuickGuideDialog";
import TopHudBar from "@/components/layout/TopHudBar";
import WorkspaceTabs from "@/components/layout/WorkspaceTabs";
import PixelIcon from "@/components/pixel/PixelIcon";
import SnowLayer from "@/components/SnowLayer";
import PixelConfetti from "@/components/sprites/PixelConfetti";
import GuestDirectoryView from "@/components/views/GuestDirectoryView";
import RulesAndApiView from "@/components/views/RulesAndApiView";
import { useSeatingPlanner } from "@/hooks/useSeatingPlanner";

export default function Home() {
  const planner = useSeatingPlanner();
  const [guideOpen, setGuideOpen] = useState(false);

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to seating planner
      </a>

      <SnowLayer />
      <PixelConfetti nonce={planner.confettiNonce} />

      <main id="main-content" className="app-shell__main" tabIndex={-1}>
        <TopHudBar
          meta={planner.state.meta}
          tableCount={planner.state.tables.length}
          totalSeats={planner.totalSeats}
          result={planner.result}
          engineMode={planner.engineMode}
          onOpenGuide={() => setGuideOpen(true)}
          onOpenBackendTab={() => planner.setActiveTab("rules")}
        />

        <ControlBar
          isPending={planner.isPending}
          lateAdded={planner.lateAdded}
          showDiff={planner.showDiff}
          canDiff={Boolean(
            planner.result &&
              (planner.lateAdded || planner.movedGuestIds.size > 0),
          )}
          totalSeats={planner.totalSeats}
          totalGuests={planner.state.guests.length}
          result={planner.result}
          onSolve={planner.handleSolve}
          onSimulateRsvp={planner.handleSimulateRsvp}
          onToggleDiff={planner.toggleShowDiff}
          onReset={planner.handleReset}
        />

        {planner.error ? (
          <div role="alert" className="pixel-alert">
            <span className="flex items-center gap-2">
              <PixelIcon name="warning" size={14} />
              {planner.error}
            </span>
            <button
              type="button"
              onClick={planner.dismissError}
              className="pixel-btn pixel-btn--ghost pixel-btn--icon"
              aria-label="Dismiss error"
            >
              <PixelIcon name="close" size={12} />
            </button>
          </div>
        ) : null}

        <WorkspaceTabs
          activeTab={planner.activeTab}
          onChangeTab={planner.setActiveTab}
          tableCount={planner.state.tables.length}
          guestCount={planner.state.guests.length}
          conflictCount={planner.result?.conflicts.length ?? 0}
          statusMessage={planner.statusMessage}
        />

        {planner.result ? (
          <>
            <div
              role="tabpanel"
              aria-labelledby="tab-map"
              hidden={planner.activeTab !== "map"}
            >
              {planner.activeTab === "map" ? (
                <FloorPlan
                  state={planner.state}
                  result={planner.result}
                  guestsByTable={planner.guestsByTable}
                  conflictsByTable={planner.conflictsByTable}
                  movedGuestIds={planner.movedGuestIds}
                  lateGuestIds={planner.lateGuestIds}
                  selectedTableId={planner.selectedTableId}
                  highlightedGuestId={planner.highlightedGuestId}
                  tableFilter={planner.tableFilter}
                  searchQuery={planner.searchQuery}
                  showDiff={planner.showDiff}
                  onSelectTable={(id) => {
                    planner.setSelectedTableId(id);
                    planner.setHighlightedGuestId(null);
                  }}
                  onChangeFilter={planner.setTableFilter}
                  onChangeSearch={planner.setSearchQuery}
                  onMoveGuest={planner.moveGuestToTable}
                  onChangeCapacity={planner.changeTableCapacity}
                />
              ) : null}
            </div>

            <div
              role="tabpanel"
              aria-labelledby="tab-guests"
              hidden={planner.activeTab !== "guests"}
            >
              {planner.activeTab === "guests" ? (
                <GuestDirectoryView
                  state={planner.state}
                  result={planner.result}
                  tablesById={planner.tablesById}
                  guestTableMap={planner.guestTableMap}
                  movedGuestIds={planner.movedGuestIds}
                  lateGuestIds={planner.lateGuestIds}
                  onLocateGuest={planner.jumpToTable}
                />
              ) : null}
            </div>

            <div
              role="tabpanel"
              aria-labelledby="tab-rules"
              hidden={planner.activeTab !== "rules"}
            >
              {planner.activeTab === "rules" ? (
                <RulesAndApiView
                  state={planner.state}
                  result={planner.result}
                  engineMode={planner.engineMode}
                  apiConfigured={planner.apiConfigured}
                  apiHealth={planner.apiHealth}
                  onChangeEngineMode={planner.setEngineMode}
                  onPingBackend={planner.pingBackend}
                  onImportJson={planner.importWeddingJson}
                  onJumpToTable={(tableId) => planner.jumpToTable(tableId)}
                />
              ) : null}
            </div>
          </>
        ) : (
          <div className="rpg-board p-12 flex flex-col items-center justify-center gap-3 text-center">
            <BrazierSprite size="lg" />
            <h2 className="pixel-heading text-xl font-bold text-[#241a26] m-0">
              Preparing the Courtyard Mandap…
            </h2>
            <p className="m-0 text-[12px] text-[#5c4033]">
              {planner.statusMessage}
            </p>
          </div>
        )}
      </main>

      <QuickGuideDialog open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
