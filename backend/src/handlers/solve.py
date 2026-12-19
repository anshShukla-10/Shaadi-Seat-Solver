from __future__ import annotations

from typing import Any

from pydantic import ValidationError

from .. import solver
from ..models import Plan, WeddingState, dump_jsonable
from . import (
    error_response,
    is_api_event,
    json_response,
    parse_json_body,
    request_method,
    validation_details,
)


def validate_handler(event: dict[str, Any], context: Any = None) -> dict[str, Any]:
    if not isinstance(event, dict):
        raise ValueError("Validate payload must be an object")
    operation = event.get("operation", "solve")
    if operation not in ("solve", "resolve"):
        raise ValueError("operation must be 'solve' or 'resolve'")

    raw_state = event.get("state", event)
    state = WeddingState.model_validate(raw_state)
    payload: dict[str, Any] = {
        "operation": operation,
        "state": dump_jsonable(state),
    }

    raw_previous = event.get("previousPlan")
    if raw_previous is not None:
        previous_plan = Plan.model_validate(raw_previous)
        payload["previousPlan"] = dump_jsonable(previous_plan)
    elif operation == "resolve":
        raise ValueError("previousPlan is required for resolve")

    return payload


def score_handler(event: dict[str, Any], context: Any = None) -> dict[str, Any]:
    if not isinstance(event, dict):
        raise ValueError("Score payload must be an object")

    state = WeddingState.model_validate(event["state"])
    result_payload = event.get("result")
    raw_plan: Any = event.get("plan")
    if raw_plan is None and isinstance(result_payload, dict):
        raw_plan = result_payload.get("plan")
    if raw_plan is None:
        raise ValueError("Score payload requires a plan or result.plan")

    plan = Plan.model_validate(raw_plan)
    raw_previous = event.get("previousPlan")
    previous_plan = (
        Plan.model_validate(raw_previous) if raw_previous is not None else None
    )
    scored = solver.evaluate_plan(state, plan, previous_plan)
    return dump_jsonable(scored)


def _direct_solve(event: Any) -> dict[str, Any]:
    if not isinstance(event, dict):
        raise ValueError("Solve event must be an object")
    raw_state = event.get("state", event)
    state = WeddingState.model_validate(raw_state)
    result = solver.solve(state)
    return dump_jsonable(result)


def lambda_handler(event: dict[str, Any], context: Any = None) -> dict[str, Any]:
    if not is_api_event(event):
        return _direct_solve(event)

    if request_method(event) == "OPTIONS":
        return json_response(204, {})

    try:
        payload = parse_json_body(event)
        state = WeddingState.model_validate(payload)
        result = solver.solve(state)
        return json_response(200, dump_jsonable(result))
    except ValidationError as exc:
        return error_response(
            400, "Invalid WeddingState payload", validation_details(exc)
        )
    except ValueError as exc:
        return error_response(400, str(exc))
    except Exception as exc:
        return error_response(500, f"Solve failed: {exc}")
