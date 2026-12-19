from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from ..models import ApiHealthStatus, dump_jsonable
from . import is_api_event, json_response, request_method


def current_health_status() -> ApiHealthStatus:
    return ApiHealthStatus(
        configured=True,
        baseUrl=None,
        status="online",
        message="Python OR-Tools CP-SAT seating solver is ready.",
        checkedAt=datetime.now(timezone.utc).isoformat(),
    )


def lambda_handler(event: Any, context: Any = None) -> dict[str, Any]:
    if is_api_event(event):
        if request_method(event) == "OPTIONS":
            return json_response(204, {})
        return json_response(
            200, dump_jsonable(current_health_status(), exclude_none=False)
        )
    return dump_jsonable(current_health_status(), exclude_none=False)
