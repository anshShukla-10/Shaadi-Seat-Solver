"use client";

import type { KeyboardEvent } from "react";
import PixelIcon, { type PixelIconName } from "@/components/pixel/PixelIcon";
import type { WorkspaceTab } from "@/lib/types";

interface WorkspaceTabsProps {
  activeTab: WorkspaceTab;
  onChangeTab: (tab: WorkspaceTab) => void;
  tableCount: number;
  guestCount: number;
  conflictCount: number;
  statusMessage: string;
}

const TABS: Array<{
  id: WorkspaceTab;
  label: string;
  icon: PixelIconName;
}> = [
  { id: "map", label: "Tent Map", icon: "map" },
  { id: "guests", label: "Guest Roster", icon: "users" },
  { id: "rules", label: "Rules & Backend", icon: "server" },
];

export default function WorkspaceTabs({
  activeTab,
  onChangeTab,
  tableCount,
  guestCount,
  conflictCount,
  statusMessage,
}: WorkspaceTabsProps) {
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const idx = TABS.findIndex((t) => t.id === activeTab);
    if (event.key === "ArrowRight") {
      event.preventDefault();
      onChangeTab(TABS[(idx + 1) % TABS.length].id);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      onChangeTab(TABS[(idx - 1 + TABS.length) % TABS.length].id);
    }
  };

  return (
    <div className="workspace-nav">
      <div
        role="tablist"
        aria-label="Planner views"
        className="tablist"
        onKeyDown={handleKeyDown}
      >
        {TABS.map((tab) => {
          const selected = activeTab === tab.id;
          const badge =
            tab.id === "map"
              ? `${tableCount}`
              : tab.id === "guests"
                ? `${guestCount}`
                : conflictCount > 0
                  ? `${conflictCount}`
                  : "OK";

          return (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChangeTab(tab.id)}
              className="tab-btn"
            >
              <PixelIcon name={tab.icon} size={13} />
              <span>{tab.label}</span>
              <span className="text-[10px] opacity-80">({badge})</span>
            </button>
          );
        })}
      </div>

      <p
        className="m-0 text-[11px] text-[#9aa8d4] flex items-center gap-1.5"
        aria-live="polite"
      >
        <PixelIcon name="activity" size={12} className="text-[#f4c95d]" />
        <span>{statusMessage}</span>
      </p>
    </div>
  );
}
