import type {
  ApiHealthStatus,
  EngineMode,
  Plan,
  SolveResult,
  WeddingState,
} from "../types";

/**
 * Transport-agnostic seating solver & persistence contract.
 * Swap or extend implementations in src/lib/api/ when wiring the Python + AWS backend.
 */
export interface SeatingProvider {
  readonly mode: EngineMode;
  readonly label: string;
  solve(state: WeddingState, signal?: AbortSignal): Promise<SolveResult>;
  resolveLateRsvp(
    state: WeddingState,
    previousPlan: Plan,
    signal?: AbortSignal,
  ): Promise<SolveResult>;
  evaluatePlan(
    state: WeddingState,
    plan: Plan,
    previousPlan?: Plan,
  ): Promise<SolveResult>;
  loadInitialState?(signal?: AbortSignal): Promise<WeddingState>;
  checkHealth?(signal?: AbortSignal): Promise<ApiHealthStatus>;
}
