from __future__ import annotations

import base64
import json
from typing import Any

from pydantic import ValidationError

CORS_HEADERS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
}


def json_response(status_code: int, payload: Any) -> dict[str, Any]:
    return {
        "statusCode": status_code,
        "headers": {
            "Content-Type": "application/json",
            **CORS_HEADERS,
        },
        "body": json.dumps(payload, separators=(",", ":")),
    }


def error_response(
    status_code: int,
    message: str,
    details: Any | None = None,
) -> dict[str, Any]:
    payload: dict[str, Any] = {"error": message}
    if details is not None:
        payload["details"] = details
    return json_response(status_code, payload)


def validation_details(exc: ValidationError) -> list[dict[str, Any]]:
    try:
        parsed = json.loads(exc.json(include_url=False))
        if isinstance(parsed, list):
            return parsed
    except Exception:
        pass
    return [{"msg": str(exc)}]


def is_api_event(event: Any) -> bool:
    return isinstance(event, dict) and any(
        key in event
        for key in ("httpMethod", "requestContext", "rawPath", "version", "body")
    )


def request_method(event: dict[str, Any]) -> str:
    method = event.get("httpMethod")
    if isinstance(method, str):
        return method.upper()
    context = event.get("requestContext")
    if isinstance(context, dict):
        http = context.get("http")
        if isinstance(http, dict) and isinstance(http.get("method"), str):
            return http["method"].upper()
    return "GET"


def parse_json_body(event: dict[str, Any]) -> Any:
    body = event.get("body")
    if body is None:
        raise ValueError("Request body is required")
    if event.get("isBase64Encoded") and isinstance(body, str):
        body = base64.b64decode(body).decode("utf-8")
    if isinstance(body, (dict, list)):
        return body
    if not isinstance(body, str):
        raise ValueError("Request body must be JSON")
    if not body.strip():
        raise ValueError("Request body is required")
    return json.loads(body)
