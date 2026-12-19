from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import solver
from .handlers.health import current_health_status
from .models import (
    ApiHealthStatus,
    ResolveRequest,
    SolveResult,
    WeddingState,
    dump_jsonable,
)

app = FastAPI(
    title="Shaadi Seating Solver",
    description="OR-Tools CP-SAT seating API for the Sharma-Verma winter wedding.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/health", response_model=ApiHealthStatus)
def health() -> dict:
    return dump_jsonable(current_health_status(), exclude_none=False)


@app.post("/solve", response_model=SolveResult, response_model_exclude_none=True)
def solve(state: WeddingState) -> dict:
    return dump_jsonable(solver.solve(state))


@app.post("/resolve", response_model=SolveResult, response_model_exclude_none=True)
def resolve(request: ResolveRequest) -> dict:
    return dump_jsonable(solver.resolve(request.state, request.previousPlan))


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("src.local_server:app", host="127.0.0.1", port=3001, reload=False)
