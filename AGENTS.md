# AGENTS.md — Shaadi Seating Solver

## Project Overview

A constraint-aware winter wedding seating solver built for AWS Winter Hacks (Dec 2026).

- **Goal:** Seat ~400 guests across ~40 winter-tent tables (warm/heater zones, draught/door zones, wheelchair-accessible, stage view) with zero hard conflicts, then handle last-minute RSVPs with _minimal disruption_.
- **Backend:** Go (pure deterministic heuristic solver + AWS Lambda handlers).
- **Infra:** AWS SAM (`template.yaml`), AWS Step Functions (orchestrating solve -> verify -> persist), DynamoDB (optional/local via SAM or mock store).
- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS, Motion (layout animations), Lottie (`lottie-react` for confetti/loader).

## Repository Structure

```text
shaadi-seating-solver/
├── AGENTS.md                  # This file
├── README.md                  # Architecture, demo steps, AWS setup
├── backend/
│   ├── go.mod
│   ├── go.sum
│   ├── cmd/
│   │   ├── solve/main.go      # Lambda handler: full seating solve
│   │   ├── resolve/main.go    # Lambda handler: minimal-disruption RSVP re-solve
│   │   └── seed/main.go       # CLI tool to generate 400-guest mock JSON
│   ├── internal/
│   │   ├── model/
│   │   │   └── types.go       # Guest, Table, Zone, Constraint, Plan structs
│   │   ├── solver/
│   │   │   ├── score.go       # Pure penalty/scoring function
│   │   │   ├── solver.go      # Simulated annealing / hill-climbing solver
│   │   │   ├── resolve.go     # Incremental re-solver (penalizes moving seated guests)
│   │   │   └── solver_test.go # Unit tests (must verify 0 hard conflicts & fast runtime)
│   │   └── store/
│   │       └── store.go       # DynamoDB / in-memory snapshot interface
│   ├── data/
│   │   └── wedding_seed.json  # Pre-seeded 400-guest Sharma-Verma winter wedding
│   └── template.yaml          # AWS SAM template (Lambda, API Gateway, Step Functions)
└── frontend/
    ├── package.json
    ├── next.config.ts
    ├── src/
    │   ├── app/
    │   │   ├── layout.tsx
    │   │   ├── page.tsx       # Main floor plan + controls
    │   │   └── globals.css
    │   ├── components/
    │   │   ├── FloorPlan.tsx      # Interactive grid of tables with zone badges
    │   │   ├── TableCard.tsx      # Individual table + click-to-inspect popover
    │   │   ├── GuestPill.tsx      # Animated guest badge using Motion `layout`
    │   │   ├── ControlBar.tsx     # Solve, Simulate Late RSVP, Diff toggle, Reset
    │   │   └── ScorePanel.tsx     # Live conflict count + hard/soft breakdown
    │   ├── lib/
    │   │   ├── api.ts             # Calls AWS API Gateway (or local fallback)
    │   │   └── types.ts           # Mirrors backend/internal/model/types.go
    │   └── assets/
    │       └── confetti.json      # Lottie animation for 0 hard conflicts


    Key Commands
    Run these from the repo root (or respective subfolder):

    Backend tests: cd backend && go test -v ./...

    Build Go Lambda binaries: cd backend && GOOS=linux GOARCH=arm64 go build -o bootstrap ./cmd/solve

    Generate seed data: cd backend && go run ./cmd/seed > data/wedding_seed.json

    Run SAM locally: cd backend && sam local start-api

    Frontend dev: cd frontend && npm run dev

    Frontend build/typecheck: cd frontend && npm run build

    Architecture & Coding Rules
    Pure Solver: backend/internal/solver/ must have ZERO AWS SDK calls, ZERO database calls, and ZERO network I/O. It takes model.WeddingState and returns model.SolveResult.

    Deterministic Scoring: Hard and soft penalties live ONLY in backend/internal/solver/score.go:

    Hard: Feuding guests at same table (+1000)

    Hard: Wheelchair guest at non-accessible table (+1000)

    Hard: Table over capacity (+5000)

    Soft: Elderly/grandparent near draught/door (+500)

    Soft: Split family unit across tables (+200)

    Re-solve only: Moving an already-seated guest during a last-minute RSVP (+150 per moved guest)

    Solver Algorithm: Use greedy initial placement followed by hill-climbing / simulated annealing swaps (500–2,000 iterations). Do NOT replace this with a naive first-fit loop or pull in heavy external LP/SAT solvers.

    Thin Lambda Handlers: cmd/solve and cmd/resolve only unmarshal JSON, call internal/solver, optionally save via internal/store, and return structured JSON with CORS headers.

    UI Animations: Use motion (framer-motion) with layoutId / layout on GuestPill so guests glide smoothly between tables when re-solving. Keep guest pills lightweight (icons/initials, not heavy 400-node SVGs).

    Type Parity: Any field change in backend/internal/model/types.go must be mirrored in frontend/src/lib/types.ts.

    Hackathon Guardrail: Never remove the pre-seeded 400-guest dataset or the "Simulate Late RSVP (+8 guests, 1 wheelchair)" trigger. Keep auth disabled so judges can test immediately.

    Verification Checklist for Agents
    Before finishing any task:

    For backend changes: run go test ./... inside backend/.

    For frontend changes: run npm run build inside frontend/ to confirm zero TypeScript or Next.js build errors.

    Keep diffs scoped to the requested slice—do not refactor unrelated files.
```
