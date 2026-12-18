import { evaluatePlanLocal } from "../localSolver";
import type {
  ApiHealthStatus,
  Plan,
  SolveResult,
  WeddingState,
} from "../types";
import type { SeatingProvider } from "./provider";

const DEFAULT_TIMEOUT_MS = 15000;

/**
 * HTTP client targeting AWS API Gateway / Lambda handlers (cmd/solve, cmd/resolve).
 * Base URL is read from NEXT_PUBLIC_API_BASE_URL (or passed explicitly).
 */
export class HttpSeatingProvider implements SeatingProvider {
  readonly mode = "api" as const;
  readonly label = "AWS API Gateway";
  readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
  }

  private async requestJson<T>(
    path: string,
    init: RequestInit = {},
    externalSignal?: AbortSignal,
  ): Promise<T> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) {
        clearTimeout(timeoutId);
        throw new DOMException("Request aborted", "AbortError");
      }
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }

    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers: {
          "Content-Type": "application/json",
          ...(init.headers ?? {}),
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw new Error(
          `Backend ${path} failed (${response.status})${detail ? `: ${detail}` : ""}`,
        );
      }

      return (await response.json()) as T;
    } finally {
      clearTimeout(timeoutId);
      externalSignal?.removeEventListener("abort", onExternalAbort);
    }
  }

  async solve(
    state: WeddingState,
    signal?: AbortSignal,
  ): Promise<SolveResult> {
    return this.requestJson<SolveResult>(
      "/solve",
      {
        method: "POST",
        body: JSON.stringify(state),
      },
      signal,
    );
  }

  async resolveLateRsvp(
    state: WeddingState,
    previousPlan: Plan,
    signal?: AbortSignal,
  ): Promise<SolveResult> {
    return this.requestJson<SolveResult>(
      "/resolve",
      {
        method: "POST",
        body: JSON.stringify({ state, previousPlan }),
      },
      signal,
    );
  }

  async evaluatePlan(
    state: WeddingState,
    plan: Plan,
    previousPlan?: Plan,
  ): Promise<SolveResult> {
    // Manual table tweaks score deterministically on the client until a dedicated /score endpoint exists.
    return evaluatePlanLocal(state, plan, previousPlan);
  }

  async checkHealth(signal?: AbortSignal): Promise<ApiHealthStatus> {
    try {
      const response = await fetch(`${this.baseUrl}/health`, {
        method: "GET",
        signal,
      });
      return {
        configured: true,
        baseUrl: this.baseUrl,
        status: response.ok ? "online" : "offline",
        message: response.ok
          ? `Connected (${response.status})`
          : `Endpoint returned HTTP ${response.status}`,
        checkedAt: new Date().toLocaleTimeString(),
      };
    } catch (err: unknown) {
      return {
        configured: true,
        baseUrl: this.baseUrl,
        status: "offline",
        message:
          err instanceof Error ? err.message : "Could not reach backend URL",
        checkedAt: new Date().toLocaleTimeString(),
      };
    }
  }
}
