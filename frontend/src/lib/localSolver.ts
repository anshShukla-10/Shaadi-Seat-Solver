import type {
  Conflict,
  Constraint,
  Guest,
  Plan,
  SeatAssignment,
  SolveResult,
  Table,
  WeddingState,
} from "./types";

const HARD_FEUD = 1000;
const HARD_WHEELCHAIR = 1000;
const HARD_CAPACITY = 5000;
const SOFT_ELDERLY_DRAUGHT = 500;
const SOFT_FAMILY_SPLIT = 200;
const SOFT_MOVED = 150;
const SOFT_STAGE_VIEW = 50;
const SOFT_RESERVED = 100;

const DEFAULT_ITERATIONS = 1200;

interface ReservedConstraint {
  constraintId: string;
  tableId: string;
  guestIds: string[];
}

interface Problem {
  state: WeddingState;
  guestsById: Map<string, Guest>;
  tablesById: Map<string, Table>;
  feudPairs: Array<[string, string]>;
  guestFeuds: Map<string, Set<string>>;
  feudConstraintByKey: Map<string, string>;
  familyGroups: Map<string, string[]>;
  familyConstraintByKey: Map<string, string>;
  stageViewGuests: Set<string>;
  reservedByGuest: Map<string, string>;
  reservedConstraints: ReservedConstraint[];
  wheelchairConstraintByGuest: Map<string, string>;
  elderlyConstraintByGuest: Map<string, string>;
  previousAssignment?: Map<string, string>;
}

interface WorkingState {
  assignment: Map<string, string>;
  occupancy: Map<string, Set<string>>;
  counts: Map<string, number>;
}

interface Penalty {
  hard: number;
  soft: number;
}

interface SolveOptions {
  iterations?: number;
  seed?: number;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function feudKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function buildProblem(
  state: WeddingState,
  previousPlan?: Plan,
): Problem {
  const guestsById = new Map<string, Guest>();
  const familyGroups = new Map<string, string[]>();

  for (const guest of state.guests) {
    guestsById.set(guest.id, guest);
    if (guest.familyId) {
      const members = familyGroups.get(guest.familyId) ?? [];
      members.push(guest.id);
      familyGroups.set(guest.familyId, members);
    }
  }

  const tablesById = new Map<string, Table>();
  for (const table of state.tables) {
    tablesById.set(table.id, table);
  }

  const feudPairs: Array<[string, string]> = [];
  const seenFeuds = new Set<string>();
  const guestFeuds = new Map<string, Set<string>>();
  const feudConstraintByKey = new Map<string, string>();

  const addFeud = (a: string, b: string, constraintId?: string) => {
    if (a === b || !guestsById.has(a) || !guestsById.has(b)) return;
    const key = feudKey(a, b);
    if (!seenFeuds.has(key)) {
      seenFeuds.add(key);
      feudPairs.push([a, b]);
    }
    if (constraintId && !feudConstraintByKey.has(key)) {
      feudConstraintByKey.set(key, constraintId);
    }
    const aSet = guestFeuds.get(a) ?? new Set<string>();
    aSet.add(b);
    guestFeuds.set(a, aSet);
    const bSet = guestFeuds.get(b) ?? new Set<string>();
    bSet.add(a);
    guestFeuds.set(b, bSet);
  };

  for (const guest of state.guests) {
    for (const feudId of guest.feuds ?? []) {
      addFeud(guest.id, feudId);
    }
  }

  const familyConstraintByKey = new Map<string, string>();
  const reservedConstraints: ReservedConstraint[] = [];
  const reservedByGuest = new Map<string, string>();
  const stageViewGuests = new Set<string>();
  const wheelchairConstraintByGuest = new Map<string, string>();
  const elderlyConstraintByGuest = new Map<string, string>();

  for (const constraint of state.constraints) {
    const guestIds = constraint.guestIds ?? [];
    switch (constraint.type) {
      case "feud":
        for (let i = 0; i < guestIds.length; i++) {
          for (let j = i + 1; j < guestIds.length; j++) {
            addFeud(guestIds[i], guestIds[j], constraint.id);
          }
        }
        break;
      case "family_together": {
        if (guestIds.length > 1) {
          familyConstraintByKey.set(
            [...guestIds].sort().join("|"),
            constraint.id,
          );
        }
        break;
      }
      case "stage_view":
        for (const guestId of guestIds) {
          if (guestsById.has(guestId)) stageViewGuests.add(guestId);
        }
        break;
      case "reserved_table":
        if (constraint.tableId && guestIds.length > 0) {
          reservedConstraints.push({
            constraintId: constraint.id,
            tableId: constraint.tableId,
            guestIds: guestIds.filter((id) => guestsById.has(id)),
          });
          for (const guestId of guestIds) {
            if (!reservedByGuest.has(guestId)) {
              reservedByGuest.set(guestId, constraint.tableId);
            }
          }
        }
        break;
      case "wheelchair":
        for (const guestId of guestIds) {
          if (!wheelchairConstraintByGuest.has(guestId)) {
            wheelchairConstraintByGuest.set(guestId, constraint.id);
          }
        }
        break;
      case "elderly_draught":
        for (const guestId of guestIds) {
          if (!elderlyConstraintByGuest.has(guestId)) {
            elderlyConstraintByGuest.set(guestId, constraint.id);
          }
        }
        break;
    }
  }

  const previousAssignment = previousPlan
    ? new Map(previousPlan.assignments.map((a) => [a.guestId, a.tableId]))
    : undefined;

  return {
    state,
    guestsById,
    tablesById,
    feudPairs,
    guestFeuds,
    feudConstraintByKey,
    familyGroups,
    familyConstraintByKey,
    stageViewGuests,
    reservedByGuest,
    reservedConstraints,
    wheelchairConstraintByGuest,
    elderlyConstraintByGuest,
    previousAssignment,
  };
}

function createWorking(initial?: Map<string, string>): WorkingState {
  const working: WorkingState = {
    assignment: new Map(),
    occupancy: new Map(),
    counts: new Map(),
  };

  if (initial) {
    for (const [guestId, tableId] of initial) {
      addGuest(working, guestId, tableId);
    }
  }

  return working;
}

function addGuest(working: WorkingState, guestId: string, tableId: string) {
  working.assignment.set(guestId, tableId);
  let occupants = working.occupancy.get(tableId);
  if (!occupants) {
    occupants = new Set<string>();
    working.occupancy.set(tableId, occupants);
  }
  occupants.add(guestId);
  working.counts.set(tableId, (working.counts.get(tableId) ?? 0) + 1);
}

function removeGuest(working: WorkingState, guestId: string) {
  const tableId = working.assignment.get(guestId);
  if (!tableId) return;
  working.assignment.delete(guestId);
  working.occupancy.get(tableId)?.delete(guestId);
  working.counts.set(
    tableId,
    Math.max(0, (working.counts.get(tableId) ?? 1) - 1),
  );
}

function hasFeudAtTable(
  guestId: string,
  tableId: string,
  working: WorkingState,
  problem: Problem,
): boolean {
  const feuds = problem.guestFeuds.get(guestId);
  if (!feuds || feuds.size === 0) return false;
  const occupants = working.occupancy.get(tableId);
  if (!occupants) return false;
  for (const feudId of feuds) {
    if (occupants.has(feudId)) return true;
  }
  return false;
}

function canPlaceAt(
  guest: Guest,
  table: Table,
  working: WorkingState,
  problem: Problem,
): boolean {
  if ((working.counts.get(table.id) ?? 0) >= table.capacity) return false;
  if (guest.wheelchair && !table.wheelchairAccessible) return false;
  if (hasFeudAtTable(guest.id, table.id, working, problem)) return false;
  return true;
}

function familyTablesFor(
  guest: Guest,
  working: WorkingState,
  problem: Problem,
): Set<string> {
  const tables = new Set<string>();
  if (!guest.familyId) return tables;
  const members = problem.familyGroups.get(guest.familyId) ?? [];
  for (const memberId of members) {
    if (memberId === guest.id) continue;
    const tableId = working.assignment.get(memberId);
    if (tableId) tables.add(tableId);
  }
  return tables;
}

function familyMembersAtTable(
  guest: Guest,
  tableId: string,
  working: WorkingState,
  problem: Problem,
): number {
  if (!guest.familyId) return 0;
  const members = problem.familyGroups.get(guest.familyId) ?? [];
  let count = 0;
  for (const memberId of members) {
    if (memberId !== guest.id && working.assignment.get(memberId) === tableId) {
      count++;
    }
  }
  return count;
}

function incrementalCost(
  guest: Guest,
  table: Table,
  familyTables: Set<string>,
  problem: Problem,
): number {
  let cost = 0;

  if (guest.elderly && table.zone === "draught") {
    cost += SOFT_ELDERLY_DRAUGHT;
  }
  if (familyTables.size > 0 && !familyTables.has(table.id)) {
    cost += SOFT_FAMILY_SPLIT;
  }
  if (problem.stageViewGuests.has(guest.id) && !table.stageView) {
    cost += SOFT_STAGE_VIEW;
  }

  const reservedTable = problem.reservedByGuest.get(guest.id);
  if (reservedTable && table.id !== reservedTable) {
    cost += SOFT_RESERVED;
  }

  const previousTable = problem.previousAssignment?.get(guest.id);
  if (previousTable && previousTable !== table.id) {
    cost += SOFT_MOVED;
  }

  return cost;
}

function findBestTable(
  guest: Guest,
  working: WorkingState,
  problem: Problem,
  excludedTableId?: string,
): Table | null {
  const familyTables = familyTablesFor(guest, working, problem);
  let best: Table | null = null;
  let bestCost = Number.POSITIVE_INFINITY;
  let bestFamilyCount = -1;
  let bestOccupancy = Number.POSITIVE_INFINITY;
  let bestAccessiblePriority = -1;
  let bestFamilyFit = -1;
  let bestIndex = Number.POSITIVE_INFINITY;
  const familySize = guest.familyId
    ? (problem.familyGroups.get(guest.familyId)?.length ?? 1)
    : 1;

  problem.state.tables.forEach((table, index) => {
    if (table.id === excludedTableId) return;
    if (!canPlaceAt(guest, table, working, problem)) return;

    const cost = incrementalCost(guest, table, familyTables, problem);
    const familyCount = familyMembersAtTable(
      guest,
      table.id,
      working,
      problem,
    );
    const occupancy = working.counts.get(table.id) ?? 0;
    const familyFit =
      familyTables.size === 0 && table.capacity - occupancy >= familySize
        ? 1
        : 0;
    const accessiblePriority =
      !guest.wheelchair && table.wheelchairAccessible ? 1 : 0;

    const better =
      cost < bestCost ||
      (cost === bestCost && familyCount > bestFamilyCount) ||
      (cost === bestCost &&
        familyCount === bestFamilyCount &&
        familyFit > bestFamilyFit) ||
      (cost === bestCost &&
        familyCount === bestFamilyCount &&
        familyFit === bestFamilyFit &&
        accessiblePriority > bestAccessiblePriority) ||
      (cost === bestCost &&
        familyCount === bestFamilyCount &&
        familyFit === bestFamilyFit &&
        accessiblePriority === bestAccessiblePriority &&
        occupancy < bestOccupancy) ||
      (cost === bestCost &&
        familyCount === bestFamilyCount &&
        familyFit === bestFamilyFit &&
        accessiblePriority === bestAccessiblePriority &&
        occupancy === bestOccupancy &&
        index < bestIndex);

    if (better) {
      best = table;
      bestCost = cost;
      bestFamilyCount = familyCount;
      bestFamilyFit = familyFit;
      bestAccessiblePriority = accessiblePriority;
      bestOccupancy = occupancy;
      bestIndex = index;
    }
  });

  return best;
}

function orderedGuestsForGreedy(problem: Problem): Guest[] {
  const guests = [...problem.state.guests];
  const byId = (a: Guest, b: Guest) => a.id.localeCompare(b.id);

  const wheelchair = guests.filter((g) => g.wheelchair).sort(byId);
  const elderly = guests
    .filter((g) => !g.wheelchair && g.elderly)
    .sort(byId);
  const rest = guests
    .filter((g) => !g.wheelchair && !g.elderly)
    .sort(
      (a, b) =>
        (a.familyId ?? "").localeCompare(b.familyId ?? "") ||
        a.id.localeCompare(b.id),
    );

  return [...wheelchair, ...elderly, ...rest];
}

function tryEvictForGuest(
  guest: Guest,
  working: WorkingState,
  problem: Problem,
): boolean {
  const candidateTables = problem.state.tables.filter(
    (table) => !guest.wheelchair || table.wheelchairAccessible,
  );

  for (const table of candidateTables) {
    const occupants = working.occupancy.get(table.id);
    if (!occupants || occupants.size === 0) continue;

    for (const victimId of [...occupants]) {
      const victim = problem.guestsById.get(victimId);
      if (!victim) continue;

      const destination = findBestTable(
        victim,
        working,
        problem,
        table.id,
      );
      if (!destination) continue;

      removeGuest(working, victimId);
      addGuest(working, victimId, destination.id);

      if (canPlaceAt(guest, table, working, problem)) {
        addGuest(working, guest.id, table.id);
        return true;
      }

      removeGuest(working, victimId);
      addGuest(working, victimId, table.id);
    }
  }

  return false;
}

function greedyPlace(problem: Problem, working: WorkingState): void {
  const order = orderedGuestsForGreedy(problem).filter(
    (guest) => !working.assignment.has(guest.id),
  );

  for (const guest of order) {
    const table = findBestTable(guest, working, problem);
    if (table) {
      addGuest(working, guest.id, table.id);
      continue;
    }

    if (!tryEvictForGuest(guest, working, problem)) {
      // Leave unseated; analyzed in the final plan.
    }
  }
}

function computePenalty(
  assignment: Map<string, string>,
  problem: Problem,
): Penalty {
  let hard = 0;
  let soft = 0;

  const counts = new Map<string, number>();
  for (const tableId of assignment.values()) {
    counts.set(tableId, (counts.get(tableId) ?? 0) + 1);
  }

  for (const table of problem.state.tables) {
    if ((counts.get(table.id) ?? 0) > table.capacity) {
      hard += HARD_CAPACITY;
    }
  }

  for (const [a, b] of problem.feudPairs) {
    const tableA = assignment.get(a);
    const tableB = assignment.get(b);
    if (tableA && tableB && tableA === tableB) {
      hard += HARD_FEUD;
    }
  }

  for (const guest of problem.state.guests) {
    const tableId = assignment.get(guest.id);
    if (!tableId) continue;
    const table = problem.tablesById.get(tableId);
    if (!table) continue;

    if (guest.wheelchair && !table.wheelchairAccessible) {
      hard += HARD_WHEELCHAIR;
    }
    if (guest.elderly && table.zone === "draught") {
      soft += SOFT_ELDERLY_DRAUGHT;
    }
  }

  for (const members of problem.familyGroups.values()) {
    if (members.length < 2) continue;
    const tables = new Set<string>();
    for (const memberId of members) {
      const tableId = assignment.get(memberId);
      if (tableId) tables.add(tableId);
    }
    if (tables.size > 1) {
      soft += SOFT_FAMILY_SPLIT;
    }
  }

  for (const guestId of problem.stageViewGuests) {
    const tableId = assignment.get(guestId);
    if (!tableId) continue;
    const table = problem.tablesById.get(tableId);
    if (table && !table.stageView) {
      soft += SOFT_STAGE_VIEW;
    }
  }

  for (const reserved of problem.reservedConstraints) {
    for (const guestId of reserved.guestIds) {
      const tableId = assignment.get(guestId);
      if (tableId && tableId !== reserved.tableId) {
        soft += SOFT_RESERVED;
      }
    }
  }

  if (problem.previousAssignment) {
    for (const [guestId, previousTable] of problem.previousAssignment) {
      const tableId = assignment.get(guestId);
      if (tableId && tableId !== previousTable) {
        soft += SOFT_MOVED;
      }
    }
  }

  return { hard, soft };
}

function hillClimb(
  problem: Problem,
  working: WorkingState,
  iterations: number,
  rng: () => number,
): number {
  const seatedIds = [...working.assignment.keys()];
  const tableIds = problem.state.tables.map((table) => table.id);
  if (seatedIds.length === 0 || tableIds.length === 0) return iterations;

  let current = computePenalty(working.assignment, problem);

  for (let iteration = 0; iteration < iterations; iteration++) {
    const guestId = seatedIds[Math.floor(rng() * seatedIds.length)];
    const fromTable = working.assignment.get(guestId);
    if (!fromTable) continue;

    if (rng() < 0.6) {
      const toTable = tableIds[Math.floor(rng() * tableIds.length)];
      if (toTable === fromTable) continue;
      const target = problem.tablesById.get(toTable);
      if (!target) continue;
      if ((working.counts.get(toTable) ?? 0) >= target.capacity) continue;

      removeGuest(working, guestId);
      addGuest(working, guestId, toTable);
      const next = computePenalty(working.assignment, problem);
      if (next.hard === 0 && next.soft <= current.soft) {
        current = next;
      } else {
        removeGuest(working, guestId);
        addGuest(working, guestId, fromTable);
      }
    } else {
      const otherId = seatedIds[Math.floor(rng() * seatedIds.length)];
      if (otherId === guestId) continue;
      const otherTable = working.assignment.get(otherId);
      if (!otherTable || otherTable === fromTable) continue;

      removeGuest(working, guestId);
      removeGuest(working, otherId);
      addGuest(working, guestId, otherTable);
      addGuest(working, otherId, fromTable);

      const next = computePenalty(working.assignment, problem);
      if (next.hard === 0 && next.soft <= current.soft) {
        current = next;
      } else {
        removeGuest(working, guestId);
        removeGuest(working, otherId);
        addGuest(working, guestId, fromTable);
        addGuest(working, otherId, otherTable);
      }
    }
  }

  return iterations;
}

function analyze(assignment: Map<string, string>, problem: Problem) {
  const penalty = computePenalty(assignment, problem);
  const conflicts: Conflict[] = [];
  const occupantsByTable = new Map<string, string[]>();

  for (const [guestId, tableId] of assignment) {
    const occupants = occupantsByTable.get(tableId) ?? [];
    occupants.push(guestId);
    occupantsByTable.set(tableId, occupants);
  }

  for (const table of problem.state.tables) {
    const occupants = occupantsByTable.get(table.id) ?? [];
    if (occupants.length > table.capacity) {
      conflicts.push({
        constraintId: `capacity:${table.id}`,
        type: "capacity",
        severity: "hard",
        guestIds: occupants,
        tableId: table.id,
        message: `${table.name} is over capacity (${occupants.length}/${table.capacity})`,
      });
    }
  }

  for (const [a, b] of problem.feudPairs) {
    const tableA = assignment.get(a);
    const tableB = assignment.get(b);
    if (tableA && tableB && tableA === tableB) {
      const table = problem.tablesById.get(tableA);
      const guestA = problem.guestsById.get(a);
      const guestB = problem.guestsById.get(b);
      conflicts.push({
        constraintId:
          problem.feudConstraintByKey.get(feudKey(a, b)) ??
          `feud:${a}:${b}`,
        type: "feud",
        severity: "hard",
        guestIds: [a, b],
        tableId: tableA,
        message: `${guestA?.name ?? a} and ${guestB?.name ?? b} are feuding guests sharing ${table?.name ?? tableA}`,
      });
    }
  }

  for (const guest of problem.state.guests) {
    const tableId = assignment.get(guest.id);
    if (!tableId) continue;
    const table = problem.tablesById.get(tableId);
    if (!table) continue;

    if (guest.wheelchair && !table.wheelchairAccessible) {
      conflicts.push({
        constraintId:
          problem.wheelchairConstraintByGuest.get(guest.id) ??
          `wheelchair:${guest.id}`,
        type: "wheelchair",
        severity: "hard",
        guestIds: [guest.id],
        tableId,
        message: `${guest.name} needs wheelchair-accessible seating but is at ${table.name}`,
      });
    }

    if (guest.elderly && table.zone === "draught") {
      conflicts.push({
        constraintId:
          problem.elderlyConstraintByGuest.get(guest.id) ??
          `elderly_draught:${guest.id}`,
        type: "elderly_draught",
        severity: "soft",
        guestIds: [guest.id],
        tableId,
        message: `${guest.name} (elderly) is in the draught zone at ${table.name}`,
      });
    }
  }

  for (const [familyId, members] of problem.familyGroups) {
    if (members.length < 2) continue;
    const tables = new Set<string>();
    for (const memberId of members) {
      const tableId = assignment.get(memberId);
      if (tableId) tables.add(tableId);
    }
    if (tables.size > 1) {
      conflicts.push({
        constraintId:
          problem.familyConstraintByKey.get([...members].sort().join("|")) ??
          `family:${familyId}`,
        type: "family_together",
        severity: "soft",
        guestIds: [...members],
        message: `Family ${familyId} is split across ${tables.size} tables`,
      });
    }
  }

  for (const constraint of problem.state.constraints) {
    if (constraint.type !== "stage_view") continue;
    for (const guestId of constraint.guestIds ?? []) {
      const tableId = assignment.get(guestId);
      if (!tableId) continue;
      const table = problem.tablesById.get(tableId);
      if (!table || table.stageView) continue;
      const guest = problem.guestsById.get(guestId);
      conflicts.push({
        constraintId: constraint.id,
        type: "stage_view",
        severity: "soft",
        guestIds: [guestId],
        tableId,
        message: `${guest?.name ?? guestId} requested stage view but is at ${table.name}`,
      });
    }
  }

  for (const reserved of problem.reservedConstraints) {
    const missed = reserved.guestIds.filter((guestId) => {
      const tableId = assignment.get(guestId);
      return tableId !== undefined && tableId !== reserved.tableId;
    });
    if (missed.length > 0) {
      const table = problem.tablesById.get(reserved.tableId);
      conflicts.push({
        constraintId: reserved.constraintId,
        type: "reserved_table",
        severity: "soft",
        guestIds: missed,
        tableId: reserved.tableId,
        message: `${missed.length} reserved guest(s) not at ${table?.name ?? reserved.tableId}`,
      });
    }
  }

  const movedGuestIds: string[] = [];
  if (problem.previousAssignment) {
    for (const [guestId, previousTable] of problem.previousAssignment) {
      const tableId = assignment.get(guestId);
      if (tableId && tableId !== previousTable) {
        movedGuestIds.push(guestId);
      }
    }
    movedGuestIds.sort();
  }

  return {
    hardPenalty: penalty.hard,
    softPenalty: penalty.soft,
    conflicts,
    movedGuestIds,
  };
}

function buildResult(
  state: WeddingState,
  problem: Problem,
  working: WorkingState,
  iterations: number,
  startedAt: number,
): SolveResult {
  const analysis = analyze(working.assignment, problem);

  const assignments: SeatAssignment[] = [];
  const unseated: string[] = [];
  for (const guest of state.guests) {
    const tableId = working.assignment.get(guest.id);
    if (tableId) {
      assignments.push({ guestId: guest.id, tableId });
    } else {
      unseated.push(guest.id);
    }
  }

  const plan: Plan = {
    assignments,
    unseated: unseated.length > 0 ? unseated : undefined,
    hardPenalty: analysis.hardPenalty,
    softPenalty: analysis.softPenalty,
    score: analysis.hardPenalty + analysis.softPenalty,
  };

  const finishedAt =
    typeof performance !== "undefined" ? performance.now() : Date.now();

  return {
    state,
    plan,
    conflicts: analysis.conflicts,
    movedGuestIds: analysis.movedGuestIds,
    stats: {
      iterations,
      durationMs: Math.max(0, Math.round(finishedAt - startedAt)),
      hardConflictCount: analysis.conflicts.filter(
        (conflict) => conflict.severity === "hard",
      ).length,
      softConflictCount: analysis.conflicts.filter(
        (conflict) => conflict.severity === "soft",
      ).length,
    },
  };
}

export function solveLocal(
  state: WeddingState,
  options: SolveOptions = {},
): SolveResult {
  const startedAt =
    typeof performance !== "undefined" ? performance.now() : Date.now();
  const iterations = options.iterations ?? DEFAULT_ITERATIONS;
  const rng = mulberry32(options.seed ?? 7);
  const problem = buildProblem(state);
  const working = createWorking();

  greedyPlace(problem, working);
  hillClimb(problem, working, iterations, rng);

  return buildResult(state, problem, working, iterations, startedAt);
}

export function resolveLocal(
  state: WeddingState,
  previousPlan: Plan,
  options: SolveOptions = {},
): SolveResult {
  const startedAt =
    typeof performance !== "undefined" ? performance.now() : Date.now();
  const iterations = options.iterations ?? DEFAULT_ITERATIONS;
  const rng = mulberry32(options.seed ?? 11);
  const problem = buildProblem(state, previousPlan);

  const guestIds = new Set(state.guests.map((guest) => guest.id));
  const tableIds = new Set(state.tables.map((table) => table.id));
  const initial = new Map<string, string>();
  for (const assignment of previousPlan.assignments) {
    if (
      guestIds.has(assignment.guestId) &&
      tableIds.has(assignment.tableId)
    ) {
      initial.set(assignment.guestId, assignment.tableId);
    }
  }

  const occupantsByTable = new Map<string, string[]>();
  for (const [guestId, tableId] of initial) {
    const occupants = occupantsByTable.get(tableId) ?? [];
    occupants.push(guestId);
    occupantsByTable.set(tableId, occupants);
  }
  for (const table of state.tables) {
    const occupants = occupantsByTable.get(table.id);
    if (!occupants || occupants.length <= table.capacity) continue;
    const priority = (guestId: string) => {
      const guest = problem.guestsById.get(guestId);
      if (!guest) return 0;
      if (guest.wheelchair) return 3;
      if (guest.elderly) return 2;
      return guest.familyId ? 1 : 0;
    };
    occupants.sort(
      (a, b) => priority(b) - priority(a) || a.localeCompare(b),
    );
    for (const guestId of occupants.slice(table.capacity)) {
      initial.delete(guestId);
    }
  }

  const working = createWorking(initial);
  greedyPlace(problem, working);
  hillClimb(problem, working, iterations, rng);

  return buildResult(state, problem, working, iterations, startedAt);
}

/**
 * Re-evaluates an existing plan (e.g. after a manual guest reassignment)
 * using the exact same deterministic scoring and conflict analysis rules.
 */
export function evaluatePlanLocal(
  state: WeddingState,
  plan: Plan,
  previousPlan?: Plan,
): SolveResult {
  const startedAt =
    typeof performance !== "undefined" ? performance.now() : Date.now();
  const problem = buildProblem(state, previousPlan);

  const guestIds = new Set(state.guests.map((guest) => guest.id));
  const tableIds = new Set(state.tables.map((table) => table.id));
  const initial = new Map<string, string>();
  for (const assignment of plan.assignments) {
    if (
      guestIds.has(assignment.guestId) &&
      tableIds.has(assignment.tableId)
    ) {
      initial.set(assignment.guestId, assignment.tableId);
    }
  }

  const working = createWorking(initial);
  return buildResult(state, problem, working, 0, startedAt);
}
