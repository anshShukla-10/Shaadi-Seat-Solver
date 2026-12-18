import {
  evaluatePlanLocal,
  resolveLocal,
  solveLocal,
} from "../localSolver";
import { createMockWedding } from "../mockData";
import type { Plan, SolveResult, WeddingState } from "../types";
import type { SeatingProvider } from "./provider";

/**
 * In-browser deterministic solver backed by localSolver.ts and mockData.ts.
 * Used out-of-the-box for zero-config demos and automatic offline fallback.
 */
export class LocalSeatingProvider implements SeatingProvider {
  readonly mode = "local" as const;
  readonly label = "Local Deterministic Solver";

  async solve(state: WeddingState): Promise<SolveResult> {
    return solveLocal(state);
  }

  async resolveLateRsvp(
    state: WeddingState,
    previousPlan: Plan,
  ): Promise<SolveResult> {
    return resolveLocal(state, previousPlan);
  }

  async evaluatePlan(
    state: WeddingState,
    plan: Plan,
    previousPlan?: Plan,
  ): Promise<SolveResult> {
    return evaluatePlanLocal(state, plan, previousPlan);
  }

  async loadInitialState(): Promise<WeddingState> {
    return createMockWedding();
  }
}
