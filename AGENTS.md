# AGENTS.md — Shaadi Seating Solver

## Project Overview

A constraint-aware winter wedding seating solver built for AWS Winter Hacks (Dec 2026).

- **Goal:** Seat 400 guests across 42 garden tables (warm/heater zones, draught/door zones, wheelchair-accessible tables, stage-view tables) with zero hard conflicts, then handle last-minute RSVPs with _minimal disruption_.
- **Backend:** Python 3.12+, Google OR-Tools (`ortools` CP-SAT), Pydantic v2, AWS Lambda, API Gateway, AWS Step Functions, and AWS SAM (`backend/template.yaml`).
- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS, Motion, Lottie, with a local deterministic TypeScript solver fallback.
- **Persistence:** Not required for the demo; handlers are stateless. Keep solver pure and avoid adding database calls unless explicitly requested.

## Repository Structure

```text
shaadi-seating-solver/
├── AGENTS.md                  # This file
├── frontend/
│   ├── src/lib/
│   │   ├── types.ts           # Frontend/backend JSON type contract
│   │   ├── mockData.ts        # 400-guest seed + late RSVP (+8, 1 wheelchair)
│   │   ├── localSolver.ts     # Browser fallback solver + client scoring
│   │   └── api/               # HTTP/local seating providers
│   ├── src/components/        # Pixel-art garden map, tables, inspector, views
│   └── src/hooks/useSeatingPlanner.ts
└── backend/
    ├── requirements.txt       # ortools, pydantic, boto3 (Lambda runtime)
    ├── requirements-dev.txt   # includes requirements.txt + pytest, fastapi, uvicorn
    ├── template.yaml          # AWS SAM: API Gateway, Lambdas, Step Functions
    ├── pytest.ini             # Test Python path configuration
    ├── src/
    │   ├── __init__.py
    │   ├── models.py          # Pydantic models mirroring frontend/src/lib/types.ts
    │   ├── solver.py          # Pure OR-Tools CP-SAT solve/resolve/evaluate
    │   ├── local_server.py    # Optional FastAPI wrapper for local dev
    │   └── handlers/
    │       ├── __init__.py    # CORS / API Gateway helpers
    │       ├── solve.py       # POST /solve + Validate/Score task handlers
    │       ├── resolve.py     # POST /resolve (minimal-disruption late RSVP)
    │       └── health.py      # GET /health
    ├── data/
    │   └── wedding_seed.json  # Current frontend seed: 400 guests, 42 tables
    └── tests/
        └── test_solver.py     # Solver, scoring, API handler tests
```

## Backend API Contract

Preserve these exact frontend-facing JSON shapes; camelCase, optional fields omitted when empty (`exclude_none=True`):

- `POST /solve`: request body is `WeddingState`; returns `SolveResult`.
- `POST /resolve`: request body is `{ "state": WeddingState, "previousPlan": Plan }`; returns `SolveResult`.
- `GET /health`: returns an `ApiHealthStatus`-compatible JSON payload.

The frontend currently evaluates manual tweaks client-side, so no `/score` HTTP route is required. Step Functions uses internal Validate and Score task handlers, backed by the same pure solver scoring.

## Scoring Rules

Penalty weights live in `backend/src/solver.py` and must stay aligned with `frontend/src/lib/localSolver.ts`:

- **Hard capacity:** Table over capacity: `+5000` per overfull table.
- **Hard feud:** Feuding guests at the same table: `+1000` per pair.
- **Hard wheelchair:** Wheelchair guest at a non-accessible table: `+1000`.
- **Soft elderly:** Elderly guest in the draught/door zone: `+500`.
- **Soft family:** Family unit split across tables: `+200` per family.
- **Soft stage view:** Stage-view guest not at a stage-view table: `+50`.
- **Soft reserved:** Reserved-table guest not at their table: `+100`.
- **Resolve only:** Moving an already-seated guest during a late-RSVP re-solve: `+150`; report moved guests in `movedGuestIds`.

`plan.score = plan.hardPenalty + plan.softPenalty`.

## Solver Rules

- **Pure solver:** `backend/src/solver.py` takes Pydantic `WeddingState`/`Plan` objects and returns `SolveResult`. It must have zero AWS SDK, database, or network I/O.
- **Algorithm:** OR-Tools CP-SAT with Boolean `(guest, table)` assignments, `seated[guest]` indicators, capacity constraints, hard feud and wheelchair restrictions, and linearized soft penalties.
- **Family split linearization:** Use auxiliary `(family, table)` booleans plus a `split[family]` boolean; never encode split families with non-linear conditional penalties.
- **Resolve objective:** Lexicographic priority: maximize seated guests first, then minimize moved previously seated guests, then minimize other soft penalties. Supply previous-plan hints to CP-SAT.
- **Conflict analysis:** Emit typed `Conflict` entries and messages matching `frontend/src/lib/localSolver.ts`, including `capacity`, `feud`, `wheelchair`, `elderly_draught`, `family_together`, `stage_view`, and `reserved_table`.

## Architecture & Coding Rules

- **Thin Lambda handlers:** `src/handlers/solve.py` and `src/handlers/resolve.py` parse JSON into Pydantic models, call `src/solver.py`, and return CORS/API Gateway JSON. They must not contain solver logic.
- **Step Functions:** `template.yaml` orchestrates Validate → Solve/Resolve → Score; keep API Gateway routes direct and compatible with the frontend.
- **Type Parity:** Any field change in `backend/src/models.py` must be mirrored exactly in `frontend/src/lib/types.ts`, including camelCase names, optionality, and union literals. Backend responses must omit `None` optional fields.
- **Data Parity:** Keep `backend/data/wedding_seed.json` in sync with the current frontend `createMockWedding()` dataset (400 guests, 42 tables, 415 seats, accessible `T01`/`T17`, capacities 9/10).
- **Dependencies:** Keep runtime dependencies in `backend/requirements.txt`; put `pytest`, `fastapi`, and `uvicorn` in `backend/requirements-dev.txt` only so the Lambda zip stays lean.
- **Frontend Animations:** Preserve Motion `layout`/`layoutId` guest movement, typed API usage, and existing local solver behavior.

## Key Commands

Backend setup and tests:

```bash
cd backend
python3.12 -m venv .venv && . .venv/bin/activate
pip install -r requirements-dev.txt
pytest -v
```

Local FastAPI server (optional):

```bash
cd backend && uvicorn src.local_server:app --port 3001
```

AWS SAM local:

```bash
cd backend && sam build && sam local start-api
```

Frontend:

```bash
cd frontend && npm run dev
cd frontend && npm run build
```

## Hackathon Guardrails

- Never remove the pre-seeded 400-guest dataset or the **"Simulate Late RSVP (+8 guests, 1 wheelchair)"** trigger.
- Keep auth disabled so judges can test immediately.
- Preserve existing frontend features: Solve, Simulate Late RSVP, Show Changes diff, Reset, per-table 5–10 seat setting, and garden scene enhancements.
- Do not reintroduce Go backend files or Go deployment commands.

## Verification Checklist for Agents

Before finishing any backend change:

1. Run `cd backend && pytest -v` and confirm all tests pass.
2. Validate `backend/src/models.py` JSON round-trips the seed and matches frontend shapes.
3. If SAM or AWS CLI is available, validate/build `backend/template.yaml`; otherwise parse-check the YAML and confirm no Go artifacts remain under `backend/`.
4. For frontend changes, run `cd frontend && npm run build` and confirm zero TypeScript or Next.js build errors.
5. Keep diffs scoped to the requested slice — do not refactor unrelated files.
