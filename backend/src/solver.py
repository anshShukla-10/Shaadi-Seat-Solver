from __future__ import annotations

import os
import time
from dataclasses import dataclass, field

from ortools.sat.python import cp_model

from .models import (
    Conflict,
    Constraint,
    Guest,
    Meta,
    Plan,
    SeatAssignment,
    SolveResult,
    SolveStats,
    Table,
    WeddingState,
)

HARD_FEUD = 1000
HARD_WHEELCHAIR = 1000
HARD_CAPACITY = 5000

SOFT_ELDERLY_DRAUGHT = 500
SOFT_FAMILY_SPLIT = 200
SOFT_MOVED = 150
SOFT_STAGE_VIEW = 50
SOFT_RESERVED = 100

DEFAULT_TIME_LIMIT_SECONDS = 5.0
DEFAULT_WORKERS = 8
DEFAULT_SEED = 42


@dataclass
class ReservedConstraint:
    constraintId: str
    tableId: str
    guestIds: list[str]


@dataclass
class Problem:
    state: WeddingState
    guestsById: dict[str, Guest]
    tablesById: dict[str, Table]
    feudPairs: list[tuple[str, str]] = field(default_factory=list)
    guestFeuds: dict[str, set[str]] = field(default_factory=dict)
    feudConstraintByKey: dict[str, str] = field(default_factory=dict)
    familyGroups: dict[str, list[str]] = field(default_factory=dict)
    familyConstraintByKey: dict[str, str] = field(default_factory=dict)
    stageViewGuests: set[str] = field(default_factory=set)
    reservedByGuest: dict[str, str] = field(default_factory=dict)
    reservedConstraints: list[ReservedConstraint] = field(default_factory=list)
    wheelchairConstraintByGuest: dict[str, str] = field(default_factory=dict)
    elderlyConstraintByGuest: dict[str, str] = field(default_factory=dict)
    previousAssignment: dict[str, str] | None = None


@dataclass
class Analysis:
    hardPenalty: int
    softPenalty: int
    conflicts: list[Conflict]
    movedGuestIds: list[str]


def _feud_key(a: str, b: str) -> str:
    return f"{a}|{b}" if a < b else f"{b}|{a}"


def _prepare_problem(
    state: WeddingState, previous_plan: Plan | None = None
) -> Problem:
    guests_by_id = {guest.id: guest for guest in state.guests}
    tables_by_id = {table.id: table for table in state.tables}
    family_groups: dict[str, list[str]] = {}

    for guest in state.guests:
        if guest.familyId:
            family_groups.setdefault(guest.familyId, []).append(guest.id)

    problem = Problem(
        state=state,
        guestsById=guests_by_id,
        tablesById=tables_by_id,
        familyGroups=family_groups,
    )

    seen_feuds: set[str] = set()

    def add_feud(a: str, b: str, constraint_id: str | None = None) -> None:
        if a == b or a not in guests_by_id or b not in guests_by_id:
            return
        key = _feud_key(a, b)
        if key not in seen_feuds:
            seen_feuds.add(key)
            problem.feudPairs.append((a, b))
        if constraint_id and key not in problem.feudConstraintByKey:
            problem.feudConstraintByKey[key] = constraint_id
        problem.guestFeuds.setdefault(a, set()).add(b)
        problem.guestFeuds.setdefault(b, set()).add(a)

    for guest in state.guests:
        for feud_id in guest.feuds or []:
            add_feud(guest.id, feud_id)

    for constraint in state.constraints:
        guest_ids = constraint.guestIds or []
        if constraint.type == "feud":
            for i in range(len(guest_ids)):
                for j in range(i + 1, len(guest_ids)):
                    add_feud(guest_ids[i], guest_ids[j], constraint.id)
        elif constraint.type == "family_together":
            if len(guest_ids) > 1:
                problem.familyConstraintByKey["|".join(sorted(guest_ids))] = (
                    constraint.id
                )
        elif constraint.type == "stage_view":
            for guest_id in guest_ids:
                if guest_id in guests_by_id:
                    problem.stageViewGuests.add(guest_id)
        elif constraint.type == "reserved_table":
            if constraint.tableId and len(guest_ids) > 0:
                problem.reservedConstraints.append(
                    ReservedConstraint(
                        constraintId=constraint.id,
                        tableId=constraint.tableId,
                        guestIds=[gid for gid in guest_ids if gid in guests_by_id],
                    )
                )
                for guest_id in guest_ids:
                    if guest_id not in problem.reservedByGuest:
                        problem.reservedByGuest[guest_id] = constraint.tableId
        elif constraint.type == "wheelchair":
            for guest_id in guest_ids:
                if guest_id not in problem.wheelchairConstraintByGuest:
                    problem.wheelchairConstraintByGuest[guest_id] = constraint.id
        elif constraint.type == "elderly_draught":
            for guest_id in guest_ids:
                if guest_id not in problem.elderlyConstraintByGuest:
                    problem.elderlyConstraintByGuest[guest_id] = constraint.id

    if previous_plan is not None:
        previous: dict[str, str] = {}
        for assignment in previous_plan.assignments:
            previous[assignment.guestId] = assignment.tableId
        problem.previousAssignment = previous

    return problem


def _compute_penalty(assignment: dict[str, str], problem: Problem) -> tuple[int, int]:
    hard = 0
    soft = 0
    counts: dict[str, int] = {}
    for table_id in assignment.values():
        counts[table_id] = counts.get(table_id, 0) + 1

    for table in problem.state.tables:
        if counts.get(table.id, 0) > table.capacity:
            hard += HARD_CAPACITY

    for a, b in problem.feudPairs:
        table_a = assignment.get(a)
        if table_a and table_a == assignment.get(b):
            hard += HARD_FEUD

    for guest in problem.state.guests:
        table_id = assignment.get(guest.id)
        if not table_id:
            continue
        table = problem.tablesById.get(table_id)
        if not table:
            continue
        if guest.wheelchair and not table.wheelchairAccessible:
            hard += HARD_WHEELCHAIR
        if guest.elderly and table.zone == "draught":
            soft += SOFT_ELDERLY_DRAUGHT

    for members in problem.familyGroups.values():
        if len(members) < 2:
            continue
        tables: set[str] = set()
        for member_id in members:
            table_id = assignment.get(member_id)
            if table_id:
                tables.add(table_id)
        if len(tables) > 1:
            soft += SOFT_FAMILY_SPLIT

    for guest_id in problem.stageViewGuests:
        table_id = assignment.get(guest_id)
        if not table_id:
            continue
        table = problem.tablesById.get(table_id)
        if table and not table.stageView:
            soft += SOFT_STAGE_VIEW

    for reserved in problem.reservedConstraints:
        for guest_id in reserved.guestIds:
            table_id = assignment.get(guest_id)
            if table_id and table_id != reserved.tableId:
                soft += SOFT_RESERVED

    if problem.previousAssignment:
        for guest_id, previous_table in problem.previousAssignment.items():
            table_id = assignment.get(guest_id)
            if table_id and table_id != previous_table:
                soft += SOFT_MOVED

    return hard, soft


def _analyze(assignment: dict[str, str], problem: Problem) -> Analysis:
    hard_penalty, soft_penalty = _compute_penalty(assignment, problem)
    conflicts: list[Conflict] = []
    occupants_by_table: dict[str, list[str]] = {}

    for guest_id, table_id in assignment.items():
        occupants_by_table.setdefault(table_id, []).append(guest_id)

    for table in problem.state.tables:
        occupants = occupants_by_table.get(table.id, [])
        if len(occupants) > table.capacity:
            conflicts.append(
                Conflict(
                    constraintId=f"capacity:{table.id}",
                    type="capacity",
                    severity="hard",
                    guestIds=occupants,
                    tableId=table.id,
                    message=(
                        f"{table.name} is over capacity "
                        f"({len(occupants)}/{table.capacity})"
                    ),
                )
            )

    for a, b in problem.feudPairs:
        table_a = assignment.get(a)
        table_b = assignment.get(b)
        if table_a and table_b and table_a == table_b:
            table = problem.tablesById.get(table_a)
            guest_a = problem.guestsById.get(a)
            guest_b = problem.guestsById.get(b)
            conflict_id = problem.feudConstraintByKey.get(
                _feud_key(a, b), f"feud:{a}:{b}"
            )
            conflicts.append(
                Conflict(
                    constraintId=conflict_id,
                    type="feud",
                    severity="hard",
                    guestIds=[a, b],
                    tableId=table_a,
                    message=(
                        f"{guest_a.name if guest_a else a} and "
                        f"{guest_b.name if guest_b else b} are feuding guests "
                        f"sharing {table.name if table else table_a}"
                    ),
                )
            )

    for guest in problem.state.guests:
        table_id = assignment.get(guest.id)
        if not table_id:
            continue
        table = problem.tablesById.get(table_id)
        if not table:
            continue

        if guest.wheelchair and not table.wheelchairAccessible:
            conflict_id = problem.wheelchairConstraintByGuest.get(
                guest.id, f"wheelchair:{guest.id}"
            )
            conflicts.append(
                Conflict(
                    constraintId=conflict_id,
                    type="wheelchair",
                    severity="hard",
                    guestIds=[guest.id],
                    tableId=table_id,
                    message=(
                        f"{guest.name} needs wheelchair-accessible seating "
                        f"but is at {table.name}"
                    ),
                )
            )

        if guest.elderly and table.zone == "draught":
            conflict_id = problem.elderlyConstraintByGuest.get(
                guest.id, f"elderly_draught:{guest.id}"
            )
            conflicts.append(
                Conflict(
                    constraintId=conflict_id,
                    type="elderly_draught",
                    severity="soft",
                    guestIds=[guest.id],
                    tableId=table_id,
                    message=(
                        f"{guest.name} (elderly) is in the draught zone at "
                        f"{table.name}"
                    ),
                )
            )

    for family_id, members in problem.familyGroups.items():
        if len(members) < 2:
            continue
        tables: set[str] = set()
        for member_id in members:
            table_id = assignment.get(member_id)
            if table_id:
                tables.add(table_id)
        if len(tables) > 1:
            conflict_id = problem.familyConstraintByKey.get(
                "|".join(sorted(members)), f"family:{family_id}"
            )
            conflicts.append(
                Conflict(
                    constraintId=conflict_id,
                    type="family_together",
                    severity="soft",
                    guestIds=list(members),
                    message=f"Family {family_id} is split across {len(tables)} tables",
                )
            )

    for constraint in problem.state.constraints:
        if constraint.type != "stage_view":
            continue
        for guest_id in constraint.guestIds or []:
            table_id = assignment.get(guest_id)
            if not table_id:
                continue
            table = problem.tablesById.get(table_id)
            if not table or table.stageView:
                continue
            guest = problem.guestsById.get(guest_id)
            conflicts.append(
                Conflict(
                    constraintId=constraint.id,
                    type="stage_view",
                    severity="soft",
                    guestIds=[guest_id],
                    tableId=table_id,
                    message=(
                        f"{guest.name if guest else guest_id} requested stage "
                        f"view but is at {table.name}"
                    ),
                )
            )

    for reserved in problem.reservedConstraints:
        missed = [
            guest_id
            for guest_id in reserved.guestIds
            if assignment.get(guest_id) is not None
            and assignment.get(guest_id) != reserved.tableId
        ]
        if missed:
            table = problem.tablesById.get(reserved.tableId)
            conflicts.append(
                Conflict(
                    constraintId=reserved.constraintId,
                    type="reserved_table",
                    severity="soft",
                    guestIds=missed,
                    tableId=reserved.tableId,
                    message=(
                        f"{len(missed)} reserved guest(s) not at "
                        f"{table.name if table else reserved.tableId}"
                    ),
                )
            )

    moved_guest_ids: list[str] = []
    if problem.previousAssignment:
        for guest_id, previous_table in problem.previousAssignment.items():
            table_id = assignment.get(guest_id)
            if table_id and table_id != previous_table:
                moved_guest_ids.append(guest_id)
        moved_guest_ids.sort()

    return Analysis(
        hardPenalty=hard_penalty,
        softPenalty=soft_penalty,
        conflicts=conflicts,
        movedGuestIds=moved_guest_ids,
    )


def _build_result(
    state: WeddingState,
    problem: Problem,
    assignment: dict[str, str],
    iterations: int,
    started_at: float,
) -> SolveResult:
    analysis = _analyze(assignment, problem)
    assignments: list[SeatAssignment] = []
    unseated: list[str] = []

    for guest in state.guests:
        table_id = assignment.get(guest.id)
        if table_id:
            assignments.append(SeatAssignment(guestId=guest.id, tableId=table_id))
        else:
            unseated.append(guest.id)

    plan = Plan(
        assignments=assignments,
        unseated=unseated if unseated else None,
        hardPenalty=analysis.hardPenalty,
        softPenalty=analysis.softPenalty,
        score=analysis.hardPenalty + analysis.softPenalty,
    )

    duration_ms = max(0, int(round((time.perf_counter() - started_at) * 1000)))
    hard_count = sum(1 for c in analysis.conflicts if c.severity == "hard")
    soft_count = sum(1 for c in analysis.conflicts if c.severity == "soft")

    return SolveResult(
        state=state,
        plan=plan,
        conflicts=analysis.conflicts,
        movedGuestIds=analysis.movedGuestIds,
        stats=SolveStats(
            iterations=iterations,
            durationMs=duration_ms,
            hardConflictCount=hard_count,
            softConflictCount=soft_count,
        ),
    )


def _solver_parameters(
    time_limit_seconds: float | None,
    workers: int | None,
    seed: int | None,
) -> tuple[float, int, int]:
    if time_limit_seconds is None:
        time_limit_seconds = float(
            os.getenv("SOLVER_TIME_LIMIT_SECONDS", str(DEFAULT_TIME_LIMIT_SECONDS))
        )
    if workers is None:
        workers = int(os.getenv("SOLVER_WORKERS", str(DEFAULT_WORKERS)))
    if seed is None:
        seed = int(os.getenv("SOLVER_SEED", str(DEFAULT_SEED)))
    return max(0.1, float(time_limit_seconds)), max(1, int(workers)), int(seed)


def _resolve_hints(
    state: WeddingState, problem: Problem
) -> dict[str, str]:
    assignment: dict[str, str] = {}
    counts: dict[str, int] = {}
    occupants: dict[str, list[str]] = {}

    for guest_id, table_id in (problem.previousAssignment or {}).items():
        if guest_id in problem.guestsById and table_id in problem.tablesById:
            assignment[guest_id] = table_id
            counts[table_id] = counts.get(table_id, 0) + 1
            occupants.setdefault(table_id, []).append(guest_id)

    new_guests = [g for g in state.guests if g.id not in assignment]
    wheelchairs = [g for g in new_guests if g.wheelchair]
    others = [g for g in new_guests if not g.wheelchair]
    others.sort(key=lambda g: (g.familyId or "", g.id))
    ordered = sorted(wheelchairs, key=lambda g: (g.familyId or "", g.id)) + others

    unplaced: list[Guest] = []
    for guest in ordered:
        feuds = problem.guestFeuds.get(guest.id, set())
        best_table: Table | None = None
        best_key: tuple[int, int, int] | None = None
        for table in state.tables:
            if guest.wheelchair and not table.wheelchairAccessible:
                continue
            if counts.get(table.id, 0) >= table.capacity:
                continue
            table_occupants = occupants.get(table.id, [])
            if any(other in feuds for other in table_occupants):
                continue
            family_count = 0
            if guest.familyId:
                family_count = sum(
                    1
                    for other in table_occupants
                    if problem.guestsById[other].familyId == guest.familyId
                )
            cost = 0
            if family_count > 0:
                cost -= 5000 * family_count
            if guest.elderly and table.zone == "draught":
                cost += SOFT_ELDERLY_DRAUGHT
            if guest.id in problem.stageViewGuests and not table.stageView:
                cost += SOFT_STAGE_VIEW
            reserved = problem.reservedByGuest.get(guest.id)
            if reserved and table.id != reserved:
                cost += SOFT_RESERVED
            if not guest.wheelchair and table.wheelchairAccessible:
                cost += 300
            occupancy = counts.get(table.id, 0)
            key = (cost, occupancy, len(assignment))
            if best_key is None or key < best_key:
                best_key = key
                best_table = table
        if best_table is not None:
            assignment[guest.id] = best_table.id
            counts[best_table.id] = counts.get(best_table.id, 0) + 1
            occupants.setdefault(best_table.id, []).append(guest.id)
        else:
            unplaced.append(guest)

    for guest in unplaced:
        if guest.id in assignment:
            continue
        feuds = problem.guestFeuds.get(guest.id, set())
        placed = False
        for table in state.tables:
            if placed:
                break
            if guest.wheelchair and not table.wheelchairAccessible:
                continue
            table_occupants = occupants.get(table.id, [])
            for occupant_id in list(table_occupants):
                if len(table_occupants) - 1 >= table.capacity:
                    continue
                remaining = [
                    other for other in table_occupants if other != occupant_id
                ]
                if any(other in feuds for other in remaining):
                    continue
                occupant = problem.guestsById[occupant_id]
                occupant_feuds = problem.guestFeuds.get(occupant_id, set())
                for destination in state.tables:
                    if destination.id == table.id:
                        continue
                    if (
                        occupant.wheelchair
                        and not destination.wheelchairAccessible
                    ):
                        continue
                    if counts.get(destination.id, 0) >= destination.capacity:
                        continue
                    if any(
                        other in occupant_feuds
                        for other in occupants.get(destination.id, [])
                    ):
                        continue
                    occupants[table.id] = remaining
                    counts[table.id] = counts.get(table.id, 0) - 1
                    assignment[occupant_id] = destination.id
                    counts[destination.id] = (
                        counts.get(destination.id, 0) + 1
                    )
                    occupants.setdefault(destination.id, []).append(
                        occupant_id
                    )
                    assignment[guest.id] = table.id
                    counts[table.id] = counts.get(table.id, 0) + 1
                    occupants[table.id].append(guest.id)
                    placed = True
                    break
                if placed:
                    break
    return assignment


def _greedy_hints(
    state: WeddingState, problem: Problem
) -> dict[str, str]:
    counts: dict[str, int] = {}
    occupants: dict[str, list[str]] = {}
    assignment: dict[str, str] = {}

    wheelchairs = [g for g in state.guests if g.wheelchair]
    others = [g for g in state.guests if not g.wheelchair]
    others.sort(key=lambda g: (g.familyId or "", g.id))
    ordered = sorted(wheelchairs, key=lambda g: (g.familyId or "", g.id)) + others

    for guest in ordered:
        feuds = problem.guestFeuds.get(guest.id, set())
        best_table: Table | None = None
        best_key: tuple[int, int, int] | None = None
        for table in state.tables:
            if guest.wheelchair and not table.wheelchairAccessible:
                continue
            if counts.get(table.id, 0) >= table.capacity:
                continue
            table_occupants = occupants.get(table.id, [])
            if any(other in feuds for other in table_occupants):
                continue
            family_count = 0
            if guest.familyId:
                family_count = sum(
                    1
                    for other in table_occupants
                    if problem.guestsById[other].familyId == guest.familyId
                )
            cost = 0
            if family_count > 0:
                cost -= 5000 * family_count
            if guest.elderly and table.zone == "draught":
                cost += SOFT_ELDERLY_DRAUGHT
            if guest.id in problem.stageViewGuests and not table.stageView:
                cost += SOFT_STAGE_VIEW
            reserved = problem.reservedByGuest.get(guest.id)
            if reserved and table.id != reserved:
                cost += SOFT_RESERVED
            if not guest.wheelchair and table.wheelchairAccessible:
                cost += 300
            occupancy = counts.get(table.id, 0)
            key = (cost, occupancy, len(assignment))
            if best_key is None or key < best_key:
                best_key = key
                best_table = table
        if best_table is not None:
            assignment[guest.id] = best_table.id
            counts[best_table.id] = counts.get(best_table.id, 0) + 1
            occupants.setdefault(best_table.id, []).append(guest.id)
    return assignment


def _solve_with_cp_sat(
    state: WeddingState,
    previous_plan: Plan | None,
    time_limit_seconds: float | None,
    workers: int | None,
    seed: int | None,
) -> SolveResult:
    started_at = time.perf_counter()
    limit, worker_count, seed_value = _solver_parameters(
        time_limit_seconds, workers, seed
    )
    problem = _prepare_problem(state, previous_plan)
    model = cp_model.CpModel()

    x: dict[tuple[str, str], cp_model.IntVar] = {}
    seated: dict[str, cp_model.IntVar] = {}

    for guest in state.guests:
        guest_vars: list[cp_model.IntVar] = []
        for table in state.tables:
            if guest.wheelchair and not table.wheelchairAccessible:
                continue
            var = model.NewBoolVar(f"x_{guest.id}_{table.id}")
            x[(guest.id, table.id)] = var
            guest_vars.append(var)
        seated_var = model.NewBoolVar(f"seated_{guest.id}")
        seated[guest.id] = seated_var
        model.Add(sum(guest_vars) == seated_var)

    for table in state.tables:
        table_vars = [
            x[(guest.id, table.id)]
            for guest in state.guests
            if (guest.id, table.id) in x
        ]
        model.Add(sum(table_vars) <= table.capacity)

    for a, b in problem.feudPairs:
        for table in state.tables:
            var_a = x.get((a, table.id))
            var_b = x.get((b, table.id))
            if var_a is not None and var_b is not None:
                model.Add(var_a + var_b <= 1)

    family_split_vars: dict[str, cp_model.IntVar] = {}
    family_usage_vars: dict[tuple[str, str], cp_model.IntVar] = {}
    for family_id, members in problem.familyGroups.items():
        if len(members) < 2:
            continue
        usage_vars: list[cp_model.IntVar] = []
        for table in state.tables:
            usage = model.NewBoolVar(f"family_{family_id}_{table.id}")
            member_vars = [
                x[(member_id, table.id)]
                for member_id in members
                if (member_id, table.id) in x
            ]
            if member_vars:
                for member_var in member_vars:
                    model.Add(usage >= member_var)
                model.Add(usage <= sum(member_vars))
            else:
                model.Add(usage == 0)
            usage_vars.append(usage)
            family_usage_vars[(family_id, table.id)] = usage
        split = model.NewBoolVar(f"split_{family_id}")
        model.Add(sum(usage_vars) <= 1 + (len(usage_vars) - 1) * split)
        family_split_vars[family_id] = split

    soft_terms: list[tuple[cp_model.IntVar, int]] = []

    for guest in state.guests:
        if not guest.elderly:
            continue
        for table in state.tables:
            if table.zone != "draught":
                continue
            var = x.get((guest.id, table.id))
            if var is not None:
                soft_terms.append((var, SOFT_ELDERLY_DRAUGHT))

    for family_id, split_var in family_split_vars.items():
        soft_terms.append((split_var, SOFT_FAMILY_SPLIT))

    for guest_id in problem.stageViewGuests:
        for table in state.tables:
            if table.stageView:
                continue
            var = x.get((guest_id, table.id))
            if var is not None:
                soft_terms.append((var, SOFT_STAGE_VIEW))

    for reserved in problem.reservedConstraints:
        for guest_id in reserved.guestIds:
            for table in state.tables:
                if table.id == reserved.tableId:
                    continue
                var = x.get((guest_id, table.id))
                if var is not None:
                    soft_terms.append((var, SOFT_RESERVED))

    moved_terms: list[cp_model.IntVar] = []
    seeded_assignment = (
        _resolve_hints(state, problem)
        if problem.previousAssignment
        else _greedy_hints(state, problem)
    )
    for (guest_id, table_id), var in x.items():
        model.AddHint(
            var, 1 if seeded_assignment.get(guest_id) == table_id else 0
        )
    for guest_id, var in seated.items():
        model.AddHint(var, 1 if guest_id in seeded_assignment else 0)
    for (family_id, table_id), usage in family_usage_vars.items():
        members = problem.familyGroups[family_id]
        model.AddHint(
            usage,
            1
            if any(
                seeded_assignment.get(member_id) == table_id
                for member_id in members
            )
            else 0,
        )
    for family_id, split in family_split_vars.items():
        members = problem.familyGroups[family_id]
        used_tables = {
            seeded_assignment[member_id]
            for member_id in members
            if member_id in seeded_assignment
        }
        model.AddHint(split, 1 if len(used_tables) > 1 else 0)

    if problem.previousAssignment:
        for guest_id, previous_table in problem.previousAssignment.items():
            for table in state.tables:
                if table.id == previous_table:
                    continue
                var = x.get((guest_id, table.id))
                if var is not None:
                    moved_terms.append(var)
                    soft_terms.append((var, SOFT_MOVED))


    deadline = started_at + limit
    total_iterations = 0

    def run_phase() -> cp_model.CpSolver:
        remaining = max(0.1, deadline - time.perf_counter())
        phase_solver = cp_model.CpSolver()
        phase_solver.parameters.max_time_in_seconds = remaining
        phase_solver.parameters.num_search_workers = worker_count
        phase_solver.parameters.random_seed = seed_value
        phase_solver.parameters.symmetry_level = 0
        return phase_solver

    def phase_branches(phase_solver: cp_model.CpSolver) -> int:
        try:
            return int(phase_solver.NumBranches())
        except (AttributeError, TypeError):
            return 0

    model.Maximize(sum(seated.values()))
    solver = run_phase()
    status = solver.Solve(model)
    total_iterations += phase_branches(solver)
    if status not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        raise RuntimeError(
            "OR-Tools CP-SAT failed to find a seating plan "
            f"(status={solver.StatusName(status)})"
        )
    last_solver = solver
    best_seated = sum(solver.Value(var) for var in seated.values())
    model.Add(sum(seated.values()) == best_seated)

    if moved_terms:
        model.Minimize(sum(moved_terms))
        if deadline - time.perf_counter() > 0.1:
            move_solver = run_phase()
            move_status = move_solver.Solve(model)
            total_iterations += phase_branches(move_solver)
            if move_status in (cp_model.OPTIMAL, cp_model.FEASIBLE):
                last_solver = move_solver
                best_moved = sum(move_solver.Value(var) for var in moved_terms)
                model.Add(sum(moved_terms) == best_moved)

    if soft_terms and deadline - time.perf_counter() > 0.1:
        model.Minimize(
            sum(weight * var for var, weight in soft_terms)
        )
        soft_solver = run_phase()
        soft_status = soft_solver.Solve(model)
        total_iterations += phase_branches(soft_solver)
        if soft_status in (cp_model.OPTIMAL, cp_model.FEASIBLE):
            last_solver = soft_solver

    assignment: dict[str, str] = {}
    for guest in state.guests:
        for table in state.tables:
            var = x.get((guest.id, table.id))
            if var is not None and last_solver.Value(var) == 1:
                assignment[guest.id] = table.id
                break

    return _build_result(
        state, problem, assignment, max(1, total_iterations), started_at
    )


def solve(
    state: WeddingState,
    *,
    time_limit_seconds: float | None = None,
    workers: int | None = None,
    seed: int | None = None,
) -> SolveResult:
    return _solve_with_cp_sat(
        state, None, time_limit_seconds, workers, seed
    )


def resolve(
    state: WeddingState,
    previous_plan: Plan,
    *,
    time_limit_seconds: float | None = None,
    workers: int | None = None,
    seed: int | None = None,
) -> SolveResult:
    return _solve_with_cp_sat(
        state, previous_plan, time_limit_seconds, workers, seed
    )


def evaluate_plan(
    state: WeddingState,
    plan: Plan,
    previous_plan: Plan | None = None,
) -> SolveResult:
    started_at = time.perf_counter()
    problem = _prepare_problem(state, previous_plan)
    guest_ids = {guest.id for guest in state.guests}
    table_ids = {table.id for table in state.tables}

    assignment: dict[str, str] = {}
    for item in plan.assignments:
        if item.guestId in guest_ids and item.tableId in table_ids:
            assignment[item.guestId] = item.tableId

    ordered_assignment = {
        guest.id: assignment[guest.id]
        for guest in state.guests
        if guest.id in assignment
    }
    return _build_result(state, problem, ordered_assignment, 0, started_at)
