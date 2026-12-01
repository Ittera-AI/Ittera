"""CORS regressions for direct browser-to-API workspace requests."""

from app.config import settings
from main import _PRODUCTION_CORS_ALLOWED_HEADERS


def _preflight(client, origin: str):
    return client.options(
        "/api/v1/workspaces/workspace-a/contents",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": (
                "authorization,content-type,x-workspace-id"
            ),
        },
    )


def test_workspace_header_preflight_allows_configured_origin_and_rejects_other_origin(
    client,
) -> None:
    assert "X-Workspace-ID" in _PRODUCTION_CORS_ALLOWED_HEADERS

    allowed_origin = settings.ALLOWED_ORIGINS[0]
    allowed = _preflight(client, allowed_origin)
    assert allowed.status_code == 200
    assert allowed.headers["access-control-allow-origin"] == allowed_origin
    allowed_headers = allowed.headers["access-control-allow-headers"].lower()
    assert "authorization" in allowed_headers
    assert "content-type" in allowed_headers
    assert "x-workspace-id" in allowed_headers

    denied = _preflight(client, "https://untrusted.example")
    assert denied.status_code == 400
    assert "access-control-allow-origin" not in denied.headers
