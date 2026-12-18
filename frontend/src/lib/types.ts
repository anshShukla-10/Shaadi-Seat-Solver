export type Zone = "warm" | "neutral" | "draught";

export type ConstraintType =
  | "feud"
  | "wheelchair"
  | "elderly_draught"
  | "family_together"
  | "stage_view"
  | "reserved_table";

export interface Guest {
  id: string;
  name: string;
  familyId?: string;
  age: number;
  elderly: boolean;
  wheelchair: boolean;
  feuds?: string[];
  notes?: string;
}

export interface Table {
  id: string;
  name: string;
  capacity: number;
  zone: Zone;
  wheelchairAccessible: boolean;
  stageView: boolean;
  heater: boolean;
}

export interface Constraint {
  id: string;
  type: ConstraintType;
  guestIds?: string[];
  tableId?: string;
  note?: string;
}

export interface Meta {
  title: string;
  couple: string;
  date: string;
  venue: string;
}

export interface WeddingState {
  meta: Meta;
  guests: Guest[];
  tables: Table[];
  constraints: Constraint[];
}

export interface SeatAssignment {
  guestId: string;
  tableId: string;
}

export interface Plan {
  assignments: SeatAssignment[];
  unseated?: string[];
  hardPenalty: number;
  softPenalty: number;
  score: number;
}

export interface Conflict {
  constraintId: string;
  type: ConstraintType | "capacity";
  severity: "hard" | "soft";
  guestIds: string[];
  tableId?: string;
  message: string;
}

export interface SolveStats {
  iterations: number;
  durationMs: number;
  hardConflictCount: number;
  softConflictCount: number;
}

export interface SolveResult {
  state: WeddingState;
  plan: Plan;
  conflicts: Conflict[];
  movedGuestIds: string[];
  stats: SolveStats;
}

/* -------------------------------------------------------------------------- */
/* Frontend View & Service Adapter Types (kept separate from backend models)  */
/* -------------------------------------------------------------------------- */

export type EngineMode = "local" | "api";

export type WorkspaceTab = "map" | "guests" | "rules";

export type TableFilter =
  | "all"
  | "warm"
  | "neutral"
  | "draught"
  | "accessible"
  | "stage"
  | "conflicts"
  | "moved";

export type GuestFilter =
  | "all"
  | "wheelchair"
  | "elderly"
  | "feuds"
  | "late"
  | "moved"
  | "conflicts";

export interface ApiHealthStatus {
  configured: boolean;
  baseUrl: string | null;
  status: "unconfigured" | "checking" | "online" | "offline";
  message: string;
  checkedAt?: string;
}
