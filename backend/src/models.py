from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict

Zone = Literal["warm", "neutral", "draught"]

ConstraintType = Literal[
    "feud",
    "wheelchair",
    "elderly_draught",
    "family_together",
    "stage_view",
    "reserved_table",
]

ConflictType = Literal[
    "feud",
    "wheelchair",
    "elderly_draught",
    "family_together",
    "stage_view",
    "reserved_table",
    "capacity",
]


class WeddingModel(BaseModel):
    model_config = ConfigDict(extra="ignore", populate_by_name=True)


class Guest(WeddingModel):
    id: str
    name: str
    familyId: str | None = None
    age: int
    elderly: bool
    wheelchair: bool
    feuds: list[str] | None = None
    notes: str | None = None


class Table(WeddingModel):
    id: str
    name: str
    capacity: int
    zone: Zone
    wheelchairAccessible: bool
    stageView: bool
    heater: bool


class Constraint(WeddingModel):
    id: str
    type: ConstraintType
    guestIds: list[str] | None = None
    tableId: str | None = None
    note: str | None = None


class Meta(WeddingModel):
    title: str
    couple: str
    date: str
    venue: str


class WeddingState(WeddingModel):
    meta: Meta
    guests: list[Guest]
    tables: list[Table]
    constraints: list[Constraint]


class SeatAssignment(WeddingModel):
    guestId: str
    tableId: str


class Plan(WeddingModel):
    assignments: list[SeatAssignment]
    unseated: list[str] | None = None
    hardPenalty: int
    softPenalty: int
    score: int


class Conflict(WeddingModel):
    constraintId: str
    type: ConflictType
    severity: Literal["hard", "soft"]
    guestIds: list[str]
    tableId: str | None = None
    message: str


class SolveStats(WeddingModel):
    iterations: int
    durationMs: int
    hardConflictCount: int
    softConflictCount: int


class SolveResult(WeddingModel):
    state: WeddingState
    plan: Plan
    conflicts: list[Conflict]
    movedGuestIds: list[str]
    stats: SolveStats


class ResolveRequest(WeddingModel):
    state: WeddingState
    previousPlan: Plan


class ApiHealthStatus(WeddingModel):
    configured: bool = True
    baseUrl: str | None = None
    status: Literal["unconfigured", "checking", "online", "offline"]
    message: str
    checkedAt: str | None = None


def dump_jsonable(model: BaseModel, *, exclude_none: bool = True) -> dict[str, Any]:
    return model.model_dump(mode="json", exclude_none=exclude_none)
