import { HttpSeatingProvider } from "./api/httpProvider";
import { LocalSeatingProvider } from "./api/localProvider";
import type { SeatingProvider } from "./api/provider";
import type {
  ApiHealthStatus,
  EngineMode,
  Plan,
  SolveResult,
  WeddingState,
} from "./types";

const CONFIGURED_API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, "") || null;

const localProvider = new LocalSeatingProvider();
const httpProvider = CONFIGURED_API_BASE
  ? new HttpSeatingProvider(CONFIGURED_API_BASE)
  : null;

export function getConfiguredApiBase(): string | null {
  return CONFIGURED_API_BASE;
}

export function getDefaultEngineMode(): EngineMode {
  return httpProvider ? "api" : "local";
}

export function getSeatingProvider(mode?: EngineMode): SeatingProvider {
  const resolvedMode = mode ?? getDefaultEngineMode();
  if (resolvedMode === "api" && httpProvider) {
    return httpProvider;
  }
  return localProvider;
}

export async function checkBackendHealth(
  signal?: AbortSignal,
): Promise<ApiHealthStatus> {
  if (!httpProvider) {
    return {
      configured: false,
      baseUrl: null,
      status: "unconfigured",
      message: "NEXT_PUBLIC_API_BASE_URL is not set — using Local Solver.",
    };
  }
  return httpProvider.checkHealth(signal);
}

export async function solveWedding(
  state: WeddingState,
  mode?: EngineMode,
  signal?: AbortSignal,
): Promise<SolveResult> {
  return getSeatingProvider(mode).solve(state, signal);
}

export async function resolveLateRsvp(
  state: WeddingState,
  previousPlan: Plan,
  mode?: EngineMode,
  signal?: AbortSignal,
): Promise<SolveResult> {
  return getSeatingProvider(mode).resolveLateRsvp(state, previousPlan, signal);
}

export type { SeatingProvider } from "./api/provider";
export { HttpSeatingProvider } from "./api/httpProvider";
export { LocalSeatingProvider } from "./api/localProvider";
