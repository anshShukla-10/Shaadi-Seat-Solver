from __future__ import annotations

from typing import Any

from pydantic import ValidationError

from .. import solver
from ..models import Plan, ResolveRequest, WeddingState, dump_jsonable
from . import (
    error_response,
    is_api_event,
    json_response,
    parse_json_body,
    request_method,
    validation_details,
)


def _resolve_from_event(event: dict[str, Any]) -> dict[str, Any]:
    raw_state = event.get("state")
    raw_previous = event.get("previousPlan")
    if raw_state is None:
        raise ValueError("state is required")
    if raw_previous is None:
        raise ValueError("previousPlan is required")
    state = WeddingState.model_validate(raw_state)
    previous_plan = Plan.model_validate(raw_previous)
    result = solver.resolve(state, previous_plan)
    return dump_jsonable(result)


def lambda_handler(event: dict[str, Any], context: Any = None) -> dict[str, Any]:
    if not is_api_event(event):
        return _resolve_from_event(event)

    if request_method(event) == "OPTIONS":
        return json_response(204, {})

    try:
        payload = parse_json_body(event)
        request = ResolveRequest.model_validate(payload)
        result = solver.resolve(request.state, request.previousPlan)
        return json_response(200, dump_jsonable(result))
    except ValidationError as exc:
        return error_response(
            400, "Invalid resolve payload", validation_details(exc)
        )
    except ValueError as exc:
        return error_response(400, str(exc))
    except Exception as exc:
        return error_response(500, f"Resolve failed: {exc}")
