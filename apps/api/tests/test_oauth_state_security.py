"""Threat-negative tests for opaque browser-bound Google Drive OAuth state."""

import hashlib
import secrets
from unittest.mock import AsyncMock
from urllib.parse import parse_qs, urlparse

import pytest

import app.routers.social as social_router
from app.config import settings
from app.services.connect_state_store import ConnectStateStoreError

_COOKIE = "ittera_drive_oauth_nonce"
_CALLBACK_PATH = "/api/v1/social/callback/google-drive"


def _authenticate(client, user_id: str = "drive-user") -> None:
    user = type("AuthenticatedUser", (), {"id": user_id})()
    client.app.dependency_overrides[social_router.get_current_user] = lambda: user


def _start(client) -> tuple[str, str]:
    response = client.get("/api/v1/social/connect/google-drive")
    assert response.status_code == 200
    assert set(response.json()) == {"authorization_url"}
    state = parse_qs(
        urlparse(response.json()["authorization_url"]).query
    )["state"][0]
    nonce = client.cookies.get(_COOKIE)
    assert nonce is not None
    return state, nonce


def _callback(client, state: str, nonce: str, code: str = "provider-code"):
    client.cookies.clear()
    client.cookies.set(_COOKIE, nonce, path=_CALLBACK_PATH)
    return client.get(
        _CALLBACK_PATH,
        params={"code": code, "state": state},
        follow_redirects=False,
    )


def test_drive_start_issues_opaque_state_and_scoped_secure_cookie(
    client, monkeypatch
):
    _authenticate(client, "private-user-id")
    bound: list[tuple[str, str, str]] = []
    monkeypatch.setattr(
        social_router,
        "bind_drive_state",
        lambda state, user_id, digest: bound.append((state, user_id, digest)),
    )
    monkeypatch.setattr(settings, "ENVIRONMENT", "staging")

    response = client.get("/api/v1/social/connect/google-drive")

    assert response.status_code == 200
    assert set(response.json()) == {"authorization_url"}
    state = parse_qs(urlparse(response.json()["authorization_url"]).query)["state"][0]
    assert len(state) == 43
    assert "private-user-id" not in state
    assert bound[0][0:2] == (state, "private-user-id")
    set_cookie = response.headers["set-cookie"]
    assert f"{_COOKIE}=" in set_cookie
    assert "HttpOnly" in set_cookie
    assert "Secure" in set_cookie
    assert "SameSite=lax" in set_cookie
    assert f"Path={_CALLBACK_PATH}" in set_cookie
    assert "Max-Age=600" in set_cookie


def test_drive_valid_state_completes_once_for_bound_user(client, monkeypatch):
    _authenticate(client, "bound-user")
    records: dict[str, tuple[str, str]] = {}

    def bind(state: str, user_id: str, digest: str) -> None:
        records[state] = (user_id, digest)

    def take(state: str, digest: str) -> str | None:
        record = records.get(state)
        if record is None or record[1] != digest:
            return None
        records.pop(state)
        return record[0]

    provider = AsyncMock(return_value=object())
    monkeypatch.setattr(social_router, "bind_drive_state", bind)
    monkeypatch.setattr(social_router, "take_matching_drive_state", take)
    monkeypatch.setattr(
        social_router.social_service, "handle_google_drive_callback", provider
    )

    state, nonce = _start(client)
    response = _callback(client, state, nonce)

    assert response.status_code == 302
    assert response.headers["location"].endswith("/dashboard?drive=connected")
    provider.assert_awaited_once()
    assert provider.await_args.kwargs == {"code": "provider-code", "user_id": "bound-user"}
    assert "Max-Age=0" in response.headers["set-cookie"]
    assert f"Path={_CALLBACK_PATH}" in response.headers["set-cookie"]

    replay = _callback(client, state, nonce)
    assert replay.status_code == 302
    assert "reason=invalid_state" in replay.headers["location"]
    assert provider.await_count == 1


def test_wrong_browser_does_not_consume_valid_drive_state(client, monkeypatch):
    _authenticate(client)
    records: dict[str, tuple[str, str]] = {}

    def bind(state: str, user_id: str, digest: str) -> None:
        records[state] = (user_id, digest)

    def take(state: str, digest: str) -> str | None:
        record = records.get(state)
        if record is None or record[1] != digest:
            return None
        records.pop(state)
        return record[0]

    provider = AsyncMock(return_value=object())
    monkeypatch.setattr(social_router, "bind_drive_state", bind)
    monkeypatch.setattr(social_router, "take_matching_drive_state", take)
    monkeypatch.setattr(
        social_router.social_service, "handle_google_drive_callback", provider
    )

    state, nonce = _start(client)
    wrong = _callback(client, state, secrets.token_urlsafe(32))
    assert "reason=invalid_state" in wrong.headers["location"]
    assert state in records
    provider.assert_not_awaited()

    valid = _callback(client, state, nonce)
    assert valid.headers["location"].endswith("/dashboard?drive=connected")
    provider.assert_awaited_once()


@pytest.mark.parametrize(
    ("state", "nonce", "code", "expected_reason", "store_called"),
    [
        (None, secrets.token_urlsafe(32), "code", "invalid_state", False),
        ("short", secrets.token_urlsafe(32), "code", "invalid_state", False),
        (secrets.token_urlsafe(32), None, "code", "invalid_state", False),
        (secrets.token_urlsafe(32), "bad!" * 11, "code", "invalid_state", False),
        (secrets.token_urlsafe(32), secrets.token_urlsafe(32), "", "invalid_request", False),
        (secrets.token_urlsafe(32), secrets.token_urlsafe(32), "x" * 4097, "invalid_request", False),
        (secrets.token_urlsafe(32), secrets.token_urlsafe(32), "code", "invalid_state", True),
    ],
)
def test_drive_absent_random_tampered_expired_or_replayed_state_has_no_side_effect(
    client,
    monkeypatch,
    state: str | None,
    nonce: str | None,
    code: str,
    expected_reason: str,
    store_called: bool,
):
    take_calls: list[tuple[str, str]] = []

    def missing_state(candidate: str, digest: str) -> None:
        take_calls.append((candidate, digest))
        return None

    provider = AsyncMock()
    monkeypatch.setattr(social_router, "take_matching_drive_state", missing_state)
    monkeypatch.setattr(
        social_router.social_service, "handle_google_drive_callback", provider
    )
    client.cookies.clear()
    if nonce is not None:
        client.cookies.set(_COOKIE, nonce, path=_CALLBACK_PATH)
    params = {"code": code}
    if state is not None:
        params["state"] = state

    response = client.get(_CALLBACK_PATH, params=params, follow_redirects=False)

    assert response.status_code == 302
    assert f"reason={expected_reason}" in response.headers["location"]
    assert bool(take_calls) is store_called
    provider.assert_not_awaited()
    assert "Max-Age=0" in response.headers["set-cookie"]


def test_drive_substituted_state_and_nonce_pair_is_rejected(client, monkeypatch):
    state_a = secrets.token_urlsafe(32)
    state_b = secrets.token_urlsafe(32)
    nonce_a = secrets.token_urlsafe(32)
    nonce_b = secrets.token_urlsafe(32)
    records = {
        state_a: hashlib.sha256(nonce_a.encode("ascii")).hexdigest(),
        state_b: hashlib.sha256(nonce_b.encode("ascii")).hexdigest(),
    }

    def take(state: str, digest: str) -> str | None:
        if records.get(state) != digest:
            return None
        records.pop(state)
        return "bound-user"

    provider = AsyncMock()
    monkeypatch.setattr(social_router, "take_matching_drive_state", take)
    monkeypatch.setattr(
        social_router.social_service, "handle_google_drive_callback", provider
    )

    response = _callback(client, state_a, nonce_b)

    assert "reason=invalid_state" in response.headers["location"]
    assert state_a in records and state_b in records
    provider.assert_not_awaited()


def test_drive_state_store_outages_fail_closed(client, monkeypatch):
    _authenticate(client)

    def unavailable(*_args) -> None:
        raise ConnectStateStoreError("redis unavailable")

    monkeypatch.setattr(social_router, "bind_drive_state", unavailable)
    start = client.get("/api/v1/social/connect/google-drive")
    assert start.status_code == 503
    assert "temporarily unavailable" in start.json()["error"]["message"]
    assert _COOKIE not in start.headers.get("set-cookie", "")

    provider = AsyncMock()
    monkeypatch.setattr(social_router, "take_matching_drive_state", unavailable)
    monkeypatch.setattr(
        social_router.social_service, "handle_google_drive_callback", provider
    )
    callback = _callback(
        client, secrets.token_urlsafe(32), secrets.token_urlsafe(32)
    )
    assert "reason=state_store_unavailable" in callback.headers["location"]
    provider.assert_not_awaited()
    assert "Max-Age=0" in callback.headers["set-cookie"]


def test_drive_provider_failure_consumes_state_and_requires_restart(
    client, monkeypatch
):
    state = secrets.token_urlsafe(32)
    nonce = secrets.token_urlsafe(32)
    consumed = False

    def take(candidate: str, digest: str) -> str | None:
        nonlocal consumed
        expected = hashlib.sha256(nonce.encode("ascii")).hexdigest()
        if candidate != state or digest != expected or consumed:
            return None
        consumed = True
        return "bound-user"

    provider = AsyncMock(side_effect=RuntimeError("controlled provider failure"))
    monkeypatch.setattr(social_router, "take_matching_drive_state", take)
    monkeypatch.setattr(
        social_router.social_service, "handle_google_drive_callback", provider
    )

    failed = _callback(client, state, nonce)
    replay = _callback(client, state, nonce)

    assert "reason=provider_failed" in failed.headers["location"]
    assert "reason=invalid_state" in replay.headers["location"]
    provider.assert_awaited_once()
