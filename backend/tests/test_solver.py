from __future__ import annotations

import json
import re
from pathlib import Path

import pytest
from pydantic import ValidationError

from src import solver
from src.handlers.health import lambda_handler as health_lambda
from src.handlers.resolve import lambda_handler as resolve_lambda
from src.handlers.solve import (
    lambda_handler as solve_lambda,
    score_handler,
    validate_handler,
)
from src.models import (
    Constraint,
    Guest,
    Meta,
    Plan,
    SeatAssignment,
    Table,
    WeddingState,
    dump_jsonable,
)

DATA_PATH = Path(__file__).resolve().parents[1] / "data" / "wedding_seed.json"
META = Meta(
    title="Test Wedding",
    couple="A & B",
    date="2026-12-20",
    venue="Test Garden",
)


def make_state(
    guests: list[Guest],
    tables: list[Table],
    constraints: list[Constraint] | None = None,
) -> WeddingState:
    return WeddingState(
        meta=META, guests=guests, tables=tables, constraints=constraints or []
    )


def table(
    table_id: str,
    capacity: int,
    *,
    zone: str = "warm",
    accessible: bool = False,
    stage: bool = False,
) -> Table:
    return Table(
        id=table_id,
        name=f"Table {table_id}",
        capacity=capacity,
        zone=zone,
        wheelchairAccessible=accessible,
        stageView=stage,
        heater=zone != "draught",
    )


def guest(
    guest_id: str,
    *,
    family_id: str | None = None,
    age: int = 30,
    elderly: bool = False,
    wheelchair: bool = False,
    feuds: list[str] | None = None,
) -> Guest:
    return Guest(
        id=guest_id,
        name=f"Guest {guest_id}",
        familyId=family_id,
        age=age,
        elderly=elderly,
        wheelchair=wheelchair,
        feuds=feuds,
    )


def plan_of(assignments: list[tuple[str, str]]) -> Plan:
    return Plan(
        assignments=[
            SeatAssignment(guestId=guest_id, tableId=table_id)
            for guest_id, table_id in assignments
        ],
        hardPenalty=0,
        softPenalty=0,
        score=0,
    )


def next_numeric(values: list[str]) -> int:
    maximum = 0
    for value in values:
        match = re.search(r"(\d+)$", value)
        if match:
            maximum = max(maximum, int(match.group(1)))
    return maximum + 1


def add_late_rsvps(state: WeddingState) -> WeddingState:
    guest_number = next_numeric([g.id for g in state.guests])
    family_number = next_numeric(
        [g.familyId for g in state.guests if g.familyId]
    )
    constraint_number = next_numeric([c.id for c in state.constraints])
    new_guests: list[Guest] = []
    new_constraints: list[Constraint] = []

    groups = [
        [
            ("Nikhil Deshpande", 34, False),
            ("Aparna Deshpande", 32, False),
            ("Ira Deshpande", 8, False),
            ("Reyansh Deshpande", 6, False),
        ],
        [
            ("Rakesh Agarwal", 60, False),
            ("Sunita Agarwal", 58, False),
            ("Mahima Agarwal", 25, False),
        ],
        [("Sameer Kulkarni", 29, True)],
    ]
    for members in groups:
        family_id = f"F{family_number:03d}"
        family_number += 1
        member_ids: list[str] = []
        for name, age, wheelchair in members:
            guest_id = f"G{guest_number:03d}"
            guest_number += 1
            member_ids.append(guest_id)
            new_guests.append(
                Guest(
                    id=guest_id,
                    name=name,
                    familyId=family_id,
                    age=age,
                    elderly=age >= 65,
                    wheelchair=wheelchair,
                )
            )
        if len(member_ids) > 1:
            new_constraints.append(
                Constraint(
                    id=f"C{constraint_number:03d}",
                    type="family_together",
                    guestIds=member_ids,
                    note=f"Late RSVP family {family_id} should stay together",
                )
            )
            constraint_number += 1
        for new_guest in new_guests[-len(member_ids) :]:
            if new_guest.wheelchair:
                new_constraints.append(
                    Constraint(
                        id=f"C{constraint_number:03d}",
                        type="wheelchair",
                        guestIds=[new_guest.id],
                        note="Late RSVP wheelchair guest needs accessible seating",
                    )
                )
                constraint_number += 1

    return state.model_copy(
        update={
            "guests": [*state.guests, *new_guests],
            "constraints": [*state.constraints, *new_constraints],
        }
    )


@pytest.fixture(scope="module")
def seed_state() -> WeddingState:
    return WeddingState.model_validate_json(DATA_PATH.read_text())


@pytest.fixture(scope="module")
def solved_seed(seed_state: WeddingState):
    return solver.solve(seed_state, time_limit_seconds=1.5)


@pytest.fixture(scope="module")
def late_seed(seed_state: WeddingState) -> WeddingState:
    return add_late_rsvps(seed_state)


def test_seed_dataset_contract(seed_state: WeddingState) -> None:
    assert len(seed_state.guests) == 400
    assert len(seed_state.tables) == 42
    assert sum(t.capacity for t in seed_state.tables) == 415
    assert len(seed_state.constraints) == 135
    assert {t.id for t in seed_state.tables if t.wheelchairAccessible} == {
        "T01",
        "T17",
    }
    assert {t.capacity for t in seed_state.tables} == {9, 10}
    assert len({g.id for g in seed_state.guests}) == 400


def test_seed_json_round_trip_omits_none_fields(seed_state: WeddingState) -> None:
    payload = dump_jsonable(seed_state)
    restored = WeddingState.model_validate(payload)
    assert restored == seed_state
    assert "familyId" not in payload["guests"][0] or payload["guests"][0][
        "familyId"
    ] is not None
    assert all(
        value is not None for value in payload["guests"][0].values()
    )


def test_solve_seed_has_no_hard_conflicts(
    seed_state: WeddingState, solved_seed
) -> None:
    result = solved_seed
    assert len(result.state.guests) == len(seed_state.guests)
    assert len(result.plan.assignments) == 400
    assert result.plan.unseated is None or result.plan.unseated == []
    assert result.plan.hardPenalty == 0
    assert result.plan.score == result.plan.hardPenalty + result.plan.softPenalty
    assert result.stats.hardConflictCount == 0
    assert all(conflict.severity != "hard" for conflict in result.conflicts)

    assignment = {a.guestId: a.tableId for a in result.plan.assignments}
    assert len(assignment) == 400
    tables = {t.id: t for t in result.state.tables}
    guests = {g.id: g for g in result.state.guests}
    counts: dict[str, int] = {}
    for table_id in assignment.values():
        counts[table_id] = counts.get(table_id, 0) + 1
    assert all(counts[t.id] <= t.capacity for t in result.state.tables)
    assert all(
        tables[assignment[g.id]].wheelchairAccessible
        for g in result.state.guests
        if g.wheelchair
    )
    for constraint in result.state.constraints:
        if constraint.type == "feud":
            ids = constraint.guestIds or []
            for i, first in enumerate(ids):
                for second in ids[i + 1 :]:
                    if first in assignment and second in assignment:
                        assert assignment[first] != assignment[second]
    assert all(
        g.id in assignment for g in guests.values()
    )


def test_small_solve_respects_hard_and_soft_constraints() -> None:
    state = make_state(
        [
            guest("g1", family_id="F1", wheelchair=True),
            guest("g2", family_id="F1"),
            guest("g3", family_id="F2"),
            guest("g4", family_id="F2"),
        ],
        [
            table("t1", 2, accessible=True),
            table("t2", 2, stage=True),
        ],
        [
            Constraint(id="c1", type="wheelchair", guestIds=["g1"]),
            Constraint(id="c2", type="family_together", guestIds=["g1", "g2"]),
            Constraint(id="c3", type="family_together", guestIds=["g3", "g4"]),
            Constraint(id="c4", type="stage_view", guestIds=["g3"]),
        ],
    )
    result = solver.solve(state, time_limit_seconds=2.0)
    assignment = {a.guestId: a.tableId for a in result.plan.assignments}
    assert len(assignment) == 4
    assert result.plan.hardPenalty == 0
    assert result.plan.softPenalty == 0
    assert assignment["g1"] == "t1"
    assert assignment["g2"] == "t1"
    assert assignment["g3"] == "t2"
    assert assignment["g4"] == "t2"


def test_evaluate_hard_conflicts_and_capacity() -> None:
    state = make_state(
        [
            guest("g1", wheelchair=True),
            guest("g2"),
            guest("g3"),
            guest("g4"),
        ],
        [
            table("t1", 2, accessible=False),
            table("t2", 1, accessible=True, stage=True),
        ],
        [Constraint(id="feud1", type="feud", guestIds=["g2", "g3"])],
    )
    result = solver.evaluate_plan(
        state,
        plan_of([("g1", "t1"), ("g2", "t1"), ("g3", "t1"), ("g4", "t2")]),
    )
    assert result.plan.hardPenalty == 7000
    assert result.plan.softPenalty == 0
    assert result.plan.score == 7000
    assert result.plan.hardPenalty == (
        solver.HARD_CAPACITY + solver.HARD_WHEELCHAIR + solver.HARD_FEUD
    )
    assert {c.type for c in result.conflicts} == {
        "capacity",
        "wheelchair",
        "feud",
    }
    assert all(c.severity == "hard" for c in result.conflicts)
    assert result.stats.hardConflictCount == 3
    capacity = next(c for c in result.conflicts if c.type == "capacity")
    assert capacity.guestIds == ["g1", "g2", "g3"]


def test_evaluate_soft_conflicts_and_score() -> None:
    state = make_state(
        [
            guest("g1", family_id="F1", age=72, elderly=True),
            guest("g2", family_id="F1", age=32),
            guest("g3", family_id="F2", age=30),
            guest("g4", family_id="F3", age=30),
            guest("g5", family_id="F4", age=30),
        ],
        [
            table("t1", 3, zone="draught", accessible=False),
            table("t2", 3, accessible=True, stage=True),
            table("t3", 3, accessible=True, stage=False),
        ],
        [
            Constraint(id="fam1", type="family_together", guestIds=["g1", "g2"]),
            Constraint(id="stage1", type="stage_view", guestIds=["g4"]),
            Constraint(
                id="res1",
                type="reserved_table",
                guestIds=["g5"],
                tableId="t2",
            ),
        ],
    )
    result = solver.evaluate_plan(
        state,
        plan_of(
            [
                ("g1", "t1"),
                ("g2", "t2"),
                ("g3", "t2"),
                ("g4", "t3"),
                ("g5", "t1"),
            ]
        ),
    )
    assert result.plan.hardPenalty == 0
    assert result.plan.softPenalty == 850
    assert result.plan.score == 850
    assert result.plan.softPenalty == (
        solver.SOFT_ELDERLY_DRAUGHT
        + solver.SOFT_FAMILY_SPLIT
        + solver.SOFT_STAGE_VIEW
        + solver.SOFT_RESERVED
    )
    assert {c.type for c in result.conflicts} == {
        "elderly_draught",
        "family_together",
        "stage_view",
        "reserved_table",
    }
    assert all(c.severity == "soft" for c in result.conflicts)
    assert result.stats.softConflictCount == 4
    assert result.movedGuestIds == []


def test_evaluate_moved_guest_penalty_and_ids() -> None:
    state = make_state(
        [guest("g1"), guest("g2")],
        [table("t1", 2), table("t2", 2)],
    )
    previous = plan_of([("g1", "t1"), ("g2", "t2")])
    result = solver.evaluate_plan(
        state,
        plan_of([("g1", "t2"), ("g2", "t2")]),
        previous,
    )
    assert result.plan.hardPenalty == 0
    assert result.plan.softPenalty == solver.SOFT_MOVED
    assert result.movedGuestIds == ["g1"]
    assert result.conflicts == []


def test_resolve_minimal_move_on_small_case() -> None:
    state = make_state(
        [guest("g1"), guest("g2"), guest("g3", wheelchair=True)],
        [
            table("t1", 1, accessible=True),
            table("t2", 2, accessible=False),
        ],
        [Constraint(id="wc1", type="wheelchair", guestIds=["g3"])],
    )
    previous = plan_of([("g1", "t1"), ("g2", "t2")])
    result = solver.resolve(state, previous, time_limit_seconds=2.0)
    assignment = {a.guestId: a.tableId for a in result.plan.assignments}
    assert len(assignment) == 3
    assert assignment["g3"] == "t1"
    assert assignment["g1"] == "t2"
    assert result.movedGuestIds == ["g1"]
    assert result.plan.hardPenalty == 0
    assert any(c.type == "wheelchair" for c in state.constraints)


def test_resolve_late_rsvps_minimizes_disruption(
    late_seed: WeddingState, solved_seed
) -> None:
    result = solver.resolve(
        late_seed, solved_seed.plan, time_limit_seconds=2.5
    )
    assert len(result.plan.assignments) == 408
    assert result.plan.unseated is None or result.plan.unseated == []
    assert result.plan.hardPenalty == 0
    assert result.stats.hardConflictCount == 0
    assert len(result.movedGuestIds) <= 1
    old_guest_ids = {g.id for g in solved_seed.state.guests}
    assert set(result.movedGuestIds).issubset(old_guest_ids)
    late_ids = {g.id for g in late_seed.guests if g.id not in old_guest_ids}
    assignment = {a.guestId: a.tableId for a in result.plan.assignments}
    assert late_ids.issubset(assignment)
    tables = {t.id: t for t in late_seed.tables}
    for late_guest in late_seed.guests:
        if late_guest.id in late_ids and late_guest.wheelchair:
            assert tables[assignment[late_guest.id]].wheelchairAccessible


def test_health_handler_contract() -> None:
    response = health_lambda({"httpMethod": "GET", "path": "/health"})
    assert response["statusCode"] == 200
    assert response["headers"]["Access-Control-Allow-Origin"] == "*"
    assert response["headers"]["Content-Type"] == "application/json"
    payload = json.loads(response["body"])
    assert payload["configured"] is True
    assert payload["status"] == "online"
    assert payload["baseUrl"] is None
    assert "CP-SAT" in payload["message"]
    assert payload["checkedAt"]


def test_solve_handler_success_options_and_validation() -> None:
    state = make_state(
        [guest("g1", wheelchair=True), guest("g2")],
        [table("t1", 2, accessible=True)],
        [Constraint(id="wc", type="wheelchair", guestIds=["g1"])],
    )
    body = dump_jsonable(state)
    response = solve_lambda(
        {
            "httpMethod": "POST",
            "path": "/solve",
            "headers": {"Content-Type": "application/json"},
            "body": json.dumps(body),
            "isBase64Encoded": False,
        }
    )
    assert response["statusCode"] == 200
    assert response["headers"]["Access-Control-Allow-Origin"] == "*"
    payload = json.loads(response["body"])
    assert len(payload["plan"]["assignments"]) == 2
    assert payload["plan"]["hardPenalty"] == 0
    assert "unseated" not in payload["plan"]
    assert payload["stats"]["hardConflictCount"] == 0

    options = solve_lambda({"httpMethod": "OPTIONS", "path": "/solve"})
    assert options["statusCode"] == 204

    missing_body = solve_lambda({"httpMethod": "POST", "path": "/solve"})
    assert missing_body["statusCode"] == 400
    assert "error" in json.loads(missing_body["body"])

    invalid = solve_lambda(
        {
            "httpMethod": "POST",
            "path": "/solve",
            "body": json.dumps({"meta": {}, "guests": [], "tables": []}),
        }
    )
    assert invalid["statusCode"] == 400
    error_payload = json.loads(invalid["body"])
    assert error_payload["error"] == "Invalid WeddingState payload"
    assert isinstance(error_payload["details"], list)


def test_resolve_handler_contract() -> None:
    state = make_state(
        [guest("g1"), guest("g2"), guest("g3", wheelchair=True)],
        [table("t1", 1, accessible=True), table("t2", 2)],
        [Constraint(id="wc", type="wheelchair", guestIds=["g3"])],
    )
    previous = plan_of([("g1", "t1"), ("g2", "t2")])
    response = resolve_lambda(
        {
            "httpMethod": "POST",
            "path": "/resolve",
            "body": json.dumps(
                {
                    "state": dump_jsonable(state),
                    "previousPlan": dump_jsonable(previous),
                }
            ),
        }
    )
    assert response["statusCode"] == 200
    payload = json.loads(response["body"])
    assert len(payload["plan"]["assignments"]) == 3
    assert payload["movedGuestIds"] == ["g1"]
    assert payload["plan"]["hardPenalty"] == 0
    assert "unseated" not in payload["plan"]

    invalid = resolve_lambda(
        {
            "httpMethod": "POST",
            "path": "/resolve",
            "body": json.dumps({"state": dump_jsonable(state)}),
        }
    )
    assert invalid["statusCode"] == 400
    assert json.loads(invalid["body"])["error"] == "Invalid resolve payload"

    options = resolve_lambda({"httpMethod": "OPTIONS"})
    assert options["statusCode"] == 204


def test_step_functions_validate_and_score_handlers() -> None:
    state = make_state(
        [
            guest("g1", family_id="F1", age=70, elderly=True),
            guest("g2", family_id="F1"),
            guest("g3"),
        ],
        [
            table("t1", 2, zone="draught"),
            table("t2", 2, accessible=True, stage=True),
            table("t3", 2, accessible=True),
        ],
        [
            Constraint(id="fam", type="family_together", guestIds=["g1", "g2"]),
            Constraint(id="res", type="reserved_table", guestIds=["g3"], tableId="t2"),
        ],
    )
    previous = plan_of([("g1", "t1"), ("g2", "t1"), ("g3", "t2")])
    state_payload = dump_jsonable(state)
    previous_payload = dump_jsonable(previous)

    validated = validate_handler(
        {
            "operation": "resolve",
            "state": state_payload,
            "previousPlan": previous_payload,
        }
    )
    assert validated["operation"] == "resolve"
    assert validated["state"]["guests"][0]["id"] == "g1"
    assert validated["previousPlan"]["assignments"] == previous_payload[
        "assignments"
    ]

    with pytest.raises(ValueError):
        validate_handler({"operation": "unknown", "state": state_payload})
    with pytest.raises(ValueError):
        validate_handler({"operation": "resolve", "state": state_payload})

    scored = score_handler(
        {
            "state": state_payload,
            "result": {
                "plan": dump_jsonable(
                    plan_of([("g1", "t1"), ("g2", "t2"), ("g3", "t1")])
                )
            },
        }
    )
    assert scored["plan"]["hardPenalty"] == 0
    assert scored["plan"]["softPenalty"] == (
        solver.SOFT_ELDERLY_DRAUGHT
        + solver.SOFT_FAMILY_SPLIT
        + solver.SOFT_RESERVED
    )
    assert scored["plan"]["score"] == scored["plan"]["softPenalty"]

    with pytest.raises(ValueError):
        score_handler({"state": state_payload})

    with pytest.raises(ValidationError):
        WeddingState.model_validate({"meta": {}, "guests": [], "tables": []})
