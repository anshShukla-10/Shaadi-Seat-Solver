"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  checkBackendHealth,
  getConfiguredApiBase,
  getDefaultEngineMode,
  getSeatingProvider,
} from "@/lib/api";
import { resolveLocal } from "@/lib/localSolver";
import { createLateRsvp, createMockWedding } from "@/lib/mockData";
import type {
  ApiHealthStatus,
  Conflict,
  EngineMode,
  Guest,
  Plan,
  SolveResult,
  Table,
  TableFilter,
  WeddingState,
  WorkspaceTab,
} from "@/lib/types";

function isValidWeddingState(value: unknown): value is WeddingState {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<WeddingState>;
  return (
    Boolean(candidate.meta && typeof candidate.meta.title === "string") &&
    Array.isArray(candidate.guests) &&
    Array.isArray(candidate.tables) &&
    Array.isArray(candidate.constraints)
  );
}

export function useSeatingPlanner() {
  const [state, setState] = useState<WeddingState>(() => createMockWedding());
  const [result, setResult] = useState<SolveResult | null>(null);
  const [previousPlan, setPreviousPlan] = useState<Plan | undefined>(undefined);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("map");
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [highlightedGuestId, setHighlightedGuestId] = useState<string | null>(
    null,
  );
  const [tableFilter, setTableFilter] = useState<TableFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showDiff, setShowDiff] = useState(false);
  const [lateAdded, setLateAdded] = useState(false);
  const [lateGuestIds, setLateGuestIds] = useState<Set<string>>(new Set());

  const [engineMode, setEngineMode] = useState<EngineMode>(() =>
    getDefaultEngineMode(),
  );
  const [apiHealth, setApiHealth] = useState<ApiHealthStatus>(() => ({
    configured: Boolean(getConfiguredApiBase()),
    baseUrl: getConfiguredApiBase(),
    status: getConfiguredApiBase() ? "checking" : "unconfigured",
    message: getConfiguredApiBase()
      ? "Configured — click Ping to verify endpoint."
      : "NEXT_PUBLIC_API_BASE_URL not set — running Local Deterministic Solver.",
  }));

  const [isPending, setIsPending] = useState(true);
  const [statusMessage, setStatusMessage] = useState(
    "Seating 400 guests across 42 garden tables…",
  );
  const [error, setError] = useState<string | null>(null);
  const [confettiNonce, setConfettiNonce] = useState(0);

  const abortRef = useRef<AbortController | null>(null);

  const triggerConfettiIfPerfect = useCallback((next: SolveResult) => {
    if (
      next.stats.hardConflictCount === 0 &&
      (next.plan.unseated?.length ?? 0) === 0
    ) {
      setConfettiNonce((n) => n + 1);
    }
  }, []);

  // Initial solve on mount (initial state values already reflect pending state)
  useEffect(() => {
    const controller = new AbortController();

    getSeatingProvider(engineMode)
      .solve(state, controller.signal)
      .then((next) => {
        if (controller.signal.aborted) return;
        setResult(next);
        setState(next.state);
        setPreviousPlan(undefined);
        setStatusMessage("Initial seating ready.");
        triggerConfettiIfPerfect(next);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Failed to solve seating");
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsPending(false);
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Manual health check trigger
  const pingBackend = useCallback(async () => {
    const base = getConfiguredApiBase();
    if (!base) {
      setApiHealth({
        configured: false,
        baseUrl: null,
        status: "unconfigured",
        message: "NEXT_PUBLIC_API_BASE_URL not set — running Local Solver.",
      });
      return;
    }
    setApiHealth((prev) => ({
      ...prev,
      status: "checking",
      message: "Checking backend /health…",
    }));
    const health = await checkBackendHealth();
    setApiHealth(health);
  }, []);

  useEffect(() => {
    if (!getConfiguredApiBase()) return;
    const controller = new AbortController();
    void checkBackendHealth(controller.signal).then((health) => {
      if (!controller.signal.aborted) setApiHealth(health);
    });
    return () => controller.abort();
  }, []);

  const handleSolve = useCallback(async () => {
    if (isPending) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsPending(true);
    setError(null);
    setStatusMessage("Optimizing all guest tables…");
    try {
      const next = await getSeatingProvider(engineMode).solve(
        state,
        controller.signal,
      );
      setResult(next);
      setState(next.state);
      setPreviousPlan(undefined);
      setShowDiff(false);
      setStatusMessage(
        next.stats.hardConflictCount === 0
          ? "Solved with zero hard conflicts!"
          : `Solved with ${next.stats.hardConflictCount} hard conflict(s).`,
      );
      triggerConfettiIfPerfect(next);
    } catch (err: unknown) {
      if ((err as Error)?.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "Failed to solve seating");
    } finally {
      setIsPending(false);
    }
  }, [engineMode, isPending, state, triggerConfettiIfPerfect]);

  const handleSimulateRsvp = useCallback(async () => {
    if (isPending || lateAdded || !result) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsPending(true);
    setError(null);
    setStatusMessage("Adding 8 late RSVP guests (1 wheelchair) with minimal disruption…");
    try {
      const { state: nextState, newGuests } = createLateRsvp(state);
      const next = await getSeatingProvider(engineMode).resolveLateRsvp(
        nextState,
        result.plan,
        controller.signal,
      );
      setPreviousPlan(result.plan);
      setState(next.state);
      setResult(next);
      setLateAdded(true);
      setLateGuestIds(new Set(newGuests.map((g) => g.id)));
      setShowDiff(true);
      setActiveTab("map");
      setStatusMessage(
        `Placed ${newGuests.length} late guests · moved ${next.movedGuestIds.length} seated guest(s).`,
      );
      triggerConfettiIfPerfect(next);
    } catch (err: unknown) {
      if ((err as Error)?.name === "AbortError") return;
      setError(
        err instanceof Error ? err.message : "Failed to resolve late RSVP",
      );
    } finally {
      setIsPending(false);
    }
  }, [engineMode, isPending, lateAdded, result, state, triggerConfettiIfPerfect]);

  const handleReset = useCallback(async () => {
    if (isPending) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const fresh = createMockWedding();
    setState(fresh);
    setResult(null);
    setPreviousPlan(undefined);
    setLateAdded(false);
    setLateGuestIds(new Set());
    setShowDiff(false);
    setSelectedTableId(null);
    setHighlightedGuestId(null);
    setTableFilter("all");
    setSearchQuery("");
    setError(null);
    setIsPending(true);
    setStatusMessage("Resetting to the original 400 guests…");

    try {
      const next = await getSeatingProvider(engineMode).solve(
        fresh,
        controller.signal,
      );
      setResult(next);
      setState(next.state);
      setStatusMessage("Reset complete — 400 guests seated.");
      triggerConfettiIfPerfect(next);
    } catch (err: unknown) {
      if ((err as Error)?.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "Failed to reset seating");
    } finally {
      setIsPending(false);
    }
  }, [engineMode, isPending, triggerConfettiIfPerfect]);

  const moveGuestToTable = useCallback(
    async (guestId: string, targetTableId: string) => {
      if (!result || isPending) return;
      const nextAssignments = result.plan.assignments.map((item) =>
        item.guestId === guestId ? { ...item, tableId: targetTableId } : item,
      );
      if (!nextAssignments.some((item) => item.guestId === guestId)) {
        nextAssignments.push({ guestId, tableId: targetTableId });
      }
      const draftPlan: Plan = {
        ...result.plan,
        assignments: nextAssignments,
      };
      const evaluated = await getSeatingProvider(engineMode).evaluatePlan(
        state,
        draftPlan,
        previousPlan,
      );
      setResult(evaluated);
      setSelectedTableId(targetTableId);
      setHighlightedGuestId(guestId);
      setStatusMessage(`Moved guest to ${targetTableId} and recalculated score.`);
    },
    [engineMode, isPending, previousPlan, result, state],
  );

  const changeTableCapacity = useCallback(
    async (tableId: string, capacity: number) => {
      if (
        !result ||
        isPending ||
        !Number.isInteger(capacity) ||
        capacity < 5 ||
        capacity > 10 ||
        !state.tables.some((table) => table.id === tableId)
      ) {
        return;
      }
      const nextState: WeddingState = {
        ...state,
        tables: state.tables.map((table) =>
          table.id === tableId ? { ...table, capacity } : table,
        ),
      };
      setError(null);
      try {
        const next = resolveLocal(nextState, result.plan);
        const moved = next.movedGuestIds.length;
        const unseated = next.plan.unseated?.length ?? 0;
        setState(next.state);
        setResult(next);
        setPreviousPlan(result.plan);
        if (moved > 0) setShowDiff(true);
        setStatusMessage(
          unseated > 0
            ? `${tableId} set to ${capacity} seats · ${unseated} guest(s) still need a seat — raise another table or press Solve.`
            : moved > 0
              ? `${tableId} set to ${capacity} seats · re-seated ${moved} displaced guest(s).`
              : `${tableId} set to ${capacity} seats · all guests seated.`,
        );
      } catch (err: unknown) {
        setError(
          err instanceof Error ? err.message : "Failed to change table seats",
        );
      }
    },
    [isPending, result, state],
  );

  const importWeddingJson = useCallback(
    async (rawJson: string) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(rawJson);
      } catch {
        setError("Invalid JSON file — could not parse WeddingState.");
        return;
      }

      if (!isValidWeddingState(parsed)) {
        setError(
          "JSON must match WeddingState ({ meta, guests, tables, constraints }).",
        );
        return;
      }

      setError(null);
      setIsPending(true);
      setLateAdded(false);
      setLateGuestIds(new Set());
      setPreviousPlan(undefined);
      setShowDiff(false);
      setSelectedTableId(null);
      setHighlightedGuestId(null);
      setStatusMessage(`Loaded ${parsed.guests.length} guests — solving…`);

      try {
        const next = await getSeatingProvider(engineMode).solve(parsed);
        setState(next.state);
        setResult(next);
        setActiveTab("map");
        setStatusMessage("Imported wedding dataset solved.");
        triggerConfettiIfPerfect(next);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Failed to solve dataset");
      } finally {
        setIsPending(false);
      }
    },
    [engineMode, triggerConfettiIfPerfect],
  );

  const jumpToTable = useCallback(
    (tableId: string, guestId?: string) => {
      setActiveTab("map");
      setSelectedTableId(tableId);
      setHighlightedGuestId(guestId ?? null);
      setTableFilter("all");
    },
    [],
  );

  // Derived lookup maps for fast rendering across all views
  const totalSeats = useMemo(
    () => state.tables.reduce((sum, table) => sum + table.capacity, 0),
    [state.tables],
  );

  const guestsById = useMemo(() => {
    const map = new Map<string, Guest>();
    for (const guest of state.guests) map.set(guest.id, guest);
    return map;
  }, [state.guests]);

  const tablesById = useMemo(() => {
    const map = new Map<string, Table>();
    for (const table of state.tables) map.set(table.id, table);
    return map;
  }, [state.tables]);

  const guestTableMap = useMemo(() => {
    const map = new Map<string, string>();
    if (!result) return map;
    for (const assignment of result.plan.assignments) {
      map.set(assignment.guestId, assignment.tableId);
    }
    return map;
  }, [result]);

  const guestsByTable = useMemo(() => {
    const map = new Map<string, Guest[]>();
    for (const table of state.tables) map.set(table.id, []);
    if (!result) return map;
    for (const assignment of result.plan.assignments) {
      const guest = guestsById.get(assignment.guestId);
      if (!guest) continue;
      const list = map.get(assignment.tableId);
      if (list) list.push(guest);
    }
    return map;
  }, [guestsById, result, state.tables]);

  const conflictsByTable = useMemo(() => {
    const map = new Map<string, Conflict[]>();
    for (const table of state.tables) map.set(table.id, []);
    if (!result) return map;
    for (const conflict of result.conflicts) {
      const touchedTables = new Set<string>();
      if (conflict.tableId) touchedTables.add(conflict.tableId);
      for (const guestId of conflict.guestIds) {
        const tableId = guestTableMap.get(guestId);
        if (tableId) touchedTables.add(tableId);
      }
      for (const tableId of touchedTables) {
        const list = map.get(tableId);
        if (list) list.push(conflict);
      }
    }
    return map;
  }, [guestTableMap, result, state.tables]);

  const movedGuestIds = useMemo(
    () => new Set(result?.movedGuestIds ?? []),
    [result?.movedGuestIds],
  );

  return {
    // Domain data
    state,
    result,
    totalSeats,
    guestsById,
    tablesById,
    guestTableMap,
    guestsByTable,
    conflictsByTable,
    movedGuestIds,
    lateGuestIds,

    // UI state
    activeTab,
    setActiveTab,
    selectedTableId,
    setSelectedTableId,
    highlightedGuestId,
    setHighlightedGuestId,
    tableFilter,
    setTableFilter,
    searchQuery,
    setSearchQuery,
    showDiff,
    toggleShowDiff: () => setShowDiff((prev) => !prev),
    lateAdded,
    confettiNonce,

    // Engine & status
    engineMode,
    setEngineMode,
    apiConfigured: Boolean(getConfiguredApiBase()),
    apiHealth,
    pingBackend,
    isPending,
    statusMessage,
    error,
    dismissError: () => setError(null),

    // Actions
    handleSolve,
    handleSimulateRsvp,
    handleReset,
    moveGuestToTable,
    changeTableCapacity,
    importWeddingJson,
    jumpToTable,
  };
}
