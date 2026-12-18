"use client";

import { useRef } from "react";
import PixelIcon from "@/components/pixel/PixelIcon";
import type {
  ApiHealthStatus,
  EngineMode,
  SolveResult,
  WeddingState,
} from "@/lib/types";

interface RulesAndApiViewProps {
  state: WeddingState;
  result: SolveResult;
  engineMode: EngineMode;
  apiConfigured: boolean;
  apiHealth: ApiHealthStatus;
  onChangeEngineMode: (mode: EngineMode) => void;
  onPingBackend: () => void;
  onImportJson: (rawJson: string) => void;
  onJumpToTable: (tableId: string) => void;
}

const RULE_CATALOG = [
  {
    severity: "hard",
    title: "No Feuding Guests Together",
    penalty: "+1000 / pair",
    description:
      "Guests marked with a mutual feud must never be seated at the same table.",
  },
  {
    severity: "hard",
    title: "Wheelchair Ramp Access",
    penalty: "+1000 / guest",
    description:
      "Guests using a wheelchair must sit at a table marked Ramp Accessible.",
  },
  {
    severity: "hard",
    title: "Table Seat Capacity",
    penalty: "+5000 / extra seat",
    description:
      "A table cannot hold more guests than its configured chair capacity.",
  },
  {
    severity: "soft",
    title: "Keep Elders Out of Draughts",
    penalty: "+500 / guest",
    description:
      "Elderly guests and grandparents are kept away from chilly tent door zones.",
  },
  {
    severity: "soft",
    title: "Keep Families Together",
    penalty: "+200 / split",
    description:
      "Guests sharing a familyId stay grouped at the same table whenever capacity allows.",
  },
  {
    severity: "soft",
    title: "Minimal-Disruption Late RSVP",
    penalty: "+150 / moved guest",
    description:
      "During incremental re-solving, moving an already-seated guest incurs a disruption penalty.",
  },
];

export default function RulesAndApiView({
  state,
  result,
  engineMode,
  apiConfigured,
  apiHealth,
  onChangeEngineMode,
  onPingBackend,
  onImportJson,
  onJumpToTable,
}: RulesAndApiViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleDownloadJson = (filename: string, payload: unknown) => {
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleFilePick = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    onImportJson(text);
    event.target.value = "";
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
      {/* Left: Scoring Rules & Full Conflict Ledger */}
      <section className="pixel-frame p-4 flex flex-col gap-4">
        <div>
          <p className="pixel-label text-[10px] text-[#ffe594] m-0">
            DETERMINISTIC SCORING GUIDE
          </p>
          <h2 className="pixel-heading text-lg font-bold text-[#fff6dc] m-0 mt-0.5">
            Seating Rules &amp; Penalties
          </h2>
          <p className="m-0 mt-1 text-[12px] text-[#9aa8d4]">
            These rules mirror <code>backend/internal/solver/score.go</code> so
            the local solver and Go Lambda produce identical penalty scores.
          </p>
        </div>

        <ul className="list-none m-0 p-0 flex flex-col gap-2">
          {RULE_CATALOG.map((rule) => (
            <li
              key={rule.title}
              className="p-3 border-2 border-[#353b6e] bg-[#0b1024] flex flex-col gap-1"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-semibold text-[13px] text-[#eef2ff] flex items-center gap-2">
                  <span
                    className={`pixel-badge ${
                      rule.severity === "hard"
                        ? "pixel-badge--bad"
                        : "pixel-badge--gold"
                    }`}
                  >
                    {rule.severity}
                  </span>
                  {rule.title}
                </span>
                <span className="text-[11px] text-[#84e6ff] font-mono">
                  {rule.penalty}
                </span>
              </div>
              <p className="m-0 text-[12px] text-[#9aa8d4]">
                {rule.description}
              </p>
            </li>
          ))}
        </ul>

        <div className="border-t-2 border-dashed border-[#353b6e] pt-3 flex flex-col gap-2">
          <h3 className="pixel-label text-[10px] text-[#ffe594] m-0">
            ALL ACTIVE CONFLICTS ({result.conflicts.length})
          </h3>
          {result.conflicts.length === 0 ? (
            <p className="m-0 text-[12px] text-[#63e6a0] flex items-center gap-1.5">
              <PixelIcon name="check" size={13} />
              Zero active conflicts in the current plan.
            </p>
          ) : (
            <ul className="quest-list max-h-64 overflow-y-auto">
              {result.conflicts.map((conflict, idx) => {
                const targetTable =
                  conflict.tableId ??
                  result.plan.assignments.find((a) =>
                    conflict.guestIds.includes(a.guestId),
                  )?.tableId;

                return (
                  <li key={`${conflict.constraintId}-${idx}`}>
                    <button
                      type="button"
                      disabled={!targetTable}
                      onClick={() => targetTable && onJumpToTable(targetTable)}
                      className={`quest-item ${
                        conflict.severity === "hard" ? "quest-item--hard" : ""
                      }`}
                    >
                      <span className="text-[12px]">{conflict.message}</span>
                      {targetTable ? (
                        <span className="pixel-badge pixel-badge--gold">
                          {targetTable}
                        </span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* Right: Backend Integration Console */}
      <section className="pixel-frame pixel-frame--gold p-4 flex flex-col gap-4">
        <div>
          <p className="pixel-label text-[10px] text-[#84e6ff] m-0">
            GO + AWS SAM INTEGRATION READY
          </p>
          <h2 className="pixel-heading text-lg font-bold text-[#ffe594] m-0 mt-0.5">
            Backend Connection &amp; Data
          </h2>
          <p className="m-0 mt-1 text-[12px] text-[#b8c4e8]">
            The frontend routes all <code>solve</code> and <code>resolve</code>{" "}
            calls through <code>SeatingProvider</code> in{" "}
            <code>src/lib/api/</code>. When you deploy your Go Lambdas, set{" "}
            <code>NEXT_PUBLIC_API_BASE_URL</code> and switch engines below.
          </p>
        </div>

        <div className="p-3 border-2 border-[#353b6e] bg-[#0b1024] flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="pixel-label text-[10px] text-[#ffe594]">
              SOLVER ENGINE
            </span>
            <span
              className={`pixel-badge ${
                apiHealth.status === "online"
                  ? "pixel-badge--ok"
                  : apiHealth.status === "offline"
                    ? "pixel-badge--bad"
                    : "pixel-badge--gold"
              }`}
            >
              {apiHealth.status.toUpperCase()}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={engineMode === "local"}
              onClick={() => onChangeEngineMode("local")}
              className={`pixel-btn pixel-btn--sm ${
                engineMode === "local"
                  ? "pixel-btn--primary"
                  : "pixel-btn--ghost"
              }`}
            >
              LOCAL SOLVER
            </button>
            <button
              type="button"
              disabled={!apiConfigured}
              aria-pressed={engineMode === "api"}
              onClick={() => onChangeEngineMode("api")}
              className={`pixel-btn pixel-btn--sm ${
                engineMode === "api" ? "pixel-btn--ice" : "pixel-btn--ghost"
              }`}
            >
              AWS API GATEWAY
            </button>
            <button
              type="button"
              onClick={onPingBackend}
              className="pixel-btn pixel-btn--ghost pixel-btn--sm"
            >
              <PixelIcon name="activity" size={11} />
              PING /HEALTH
            </button>
          </div>

          <p className="m-0 text-[11px] text-[#9aa8d4]">
            Base URL:{" "}
            <code className="text-[#84e6ff]">
              {apiHealth.baseUrl ?? "(not set — add to .env.local)"}
            </code>
          </p>
          <p className="m-0 text-[11px] text-[#b8c4e8]">{apiHealth.message}</p>
        </div>

        <div className="p-3 border-2 border-[#353b6e] bg-[#0b1024] flex flex-col gap-2">
          <h3 className="pixel-label text-[10px] text-[#ffe594] m-0">
            EXPECTED GO LAMBDA ENDPOINTS
          </h3>
          <ul className="list-none m-0 p-0 flex flex-col gap-1.5 text-[11px] text-[#dbe3ff]">
            <li>
              <code className="text-[#63e6a0]">POST /solve</code> → body:{" "}
              <code>WeddingState</code> → returns <code>SolveResult</code>
            </li>
            <li>
              <code className="text-[#63e6a0]">POST /resolve</code> → body:{" "}
              <code>{`{ state, previousPlan }`}</code> → returns{" "}
              <code>SolveResult</code>
            </li>
            <li>
              <code className="text-[#84e6ff]">GET /health</code> → optional
              status check for live indicator
            </li>
          </ul>
        </div>

        <div className="p-3 border-2 border-[#353b6e] bg-[#0b1024] flex flex-col gap-2.5">
          <h3 className="pixel-label text-[10px] text-[#ffe594] m-0">
            DATASET IMPORT / EXPORT (JSON)
          </h3>
          <p className="m-0 text-[11px] text-[#9aa8d4]">
            Load <code>backend/data/wedding_seed.json</code> directly or export
            your current state and seating plan to test your Go backend locally.
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFilePick}
              className="sr-only"
              aria-label="Import WeddingState JSON file"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="pixel-btn pixel-btn--ghost pixel-btn--sm"
            >
              <PixelIcon name="upload" size={11} />
              IMPORT WEDDING JSON
            </button>
            <button
              type="button"
              onClick={() => handleDownloadJson("wedding_state.json", state)}
              className="pixel-btn pixel-btn--ghost pixel-btn--sm"
            >
              <PixelIcon name="download" size={11} />
              EXPORT STATE
            </button>
            <button
              type="button"
              onClick={() =>
                handleDownloadJson("seating_plan.json", result.plan)
              }
              className="pixel-btn pixel-btn--ghost pixel-btn--sm"
            >
              <PixelIcon name="download" size={11} />
              EXPORT PLAN
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
