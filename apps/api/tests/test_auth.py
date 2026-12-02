from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock

import pytest
from jose import jwt

from app.config import settings
from app.core.token_claims import (
    ACCESS_TOKEN_AUDIENCE,
    ACCESS_TOKEN_TYPE,
    issue_access_token,
    issue_connect_state,
    issue_login_state,
)


def test_health_check(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "iterra-api"}


def test_register_creates_user(client):
    response = client.post(
        "/api/v1/auth/register",
        json={"email": "test@example.com", "password": "secret", "name": "Test User"},
    )
    assert response.status_code == 201
    assert response.json()["email"] == "test@example.com"
    assert response.json()["name"] == "Test User"


def test_login_returns_bearer_token_and_me(client):
    client.post(
        "/api/v1/auth/register",
        json={"email": "test@example.com", "password": "secret", "name": "Test User"},
    )

    response = client.post(
        "/api/v1/auth/login",
        json={"email": "test@example.com", "password": "secret"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["access_token"]
    assert body["user"]["email"] == "test@example.com"

    me = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {body['access_token']}"},
    )
    assert me.status_code == 200
    assert me.json()["email"] == "test@example.com"
    assert me.json()["name"] == "Test User"


def test_login_sets_http_only_cookie(client):
    client.post(
        "/api/v1/auth/register",
        json={"email": "cookie@example.com", "password": "secret", "name": "Cookie User"},
    )

    response = client.post(
        "/api/v1/auth/login",
        json={"email": "cookie@example.com", "password": "secret"},
    )

    assert "ittera_token=" in response.headers["set-cookie"]
    assert "HttpOnly" in response.headers["set-cookie"]


def test_duplicate_register_returns_conflict(client):
    payload = {"email": "dupe@example.com", "password": "secret", "name": "Dupe User"}
    assert client.post("/api/v1/auth/register", json=payload).status_code == 201

    response = client.post("/api/v1/auth/register", json=payload)

    assert response.status_code == 409


def test_me_requires_authentication(client):
    response = client.get("/api/v1/auth/me")

    assert response.status_code == 401


def test_complete_onboarding(client):
    client.post(
        "/api/v1/auth/register",
        json={"email": "onboarding@example.com", "password": "secret", "name": "New User"},
    )
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "onboarding@example.com", "password": "secret"},
    ).json()

    response = client.post(
        "/api/v1/auth/onboarding",
        json={
            "full_name": "New User",
            "niche": "AI operations",
            "goals": "Build a consistent LinkedIn presence",
            "primary_platform": "linkedin",
        },
        headers={"Authorization": f"Bearer {login['access_token']}"},
    )

    assert response.status_code == 200
    assert response.json()["onboarding_complete"] is True
    assert response.json()["niche"] == "AI operations"


def test_login_access_token_has_exact_class_claims(client):
    client.post(
        "/api/v1/auth/register",
        json={"email": "claims@example.com", "password": "secret", "name": "Claims"},
    )
    token = client.post(
        "/api/v1/auth/login",
        json={"email": "claims@example.com", "password": "secret"},
    ).json()["access_token"]

    payload = jwt.decode(
        token,
        settings.SECRET_KEY,
        algorithms=[settings.ALGORITHM],
        audience=ACCESS_TOKEN_AUDIENCE,
    )
    assert payload["aud"] == ACCESS_TOKEN_AUDIENCE
    assert payload["typ"] == ACCESS_TOKEN_TYPE
    assert payload["sub"]
    assert isinstance(payload["iat"], int)


@pytest.mark.parametrize(
    "token_kind",
    [
        "untyped",
        "wrong-audience",
        "audience-list",
        "wrong-type",
        "expired",
        "missing-subject",
        "empty-subject",
        "login-state",
        "connect-state",
    ],
)
def test_me_rejects_invalid_or_wrong_class_local_tokens_without_supabase_fallback(
    client, monkeypatch, token_kind: str
):
    registered = client.post(
        "/api/v1/auth/register",
        json={
            "email": f"{token_kind}@example.com",
            "password": "secret",
            "name": "Token Class",
        },
    ).json()
    user_id = registered["id"]
    now = datetime.now(timezone.utc)
    base = {
        "sub": user_id,
        "aud": ACCESS_TOKEN_AUDIENCE,
        "typ": ACCESS_TOKEN_TYPE,
        "iat": now,
        "exp": now + timedelta(minutes=10),
    }
    if token_kind == "untyped":
        payload = {"sub": user_id, "exp": now + timedelta(minutes=10)}
        token = jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    elif token_kind == "wrong-audience":
        token = jwt.encode(
            {**base, "aud": "other-api"},
            settings.SECRET_KEY,
            algorithm=settings.ALGORITHM,
        )
    elif token_kind == "audience-list":
        token = jwt.encode(
            {**base, "aud": [ACCESS_TOKEN_AUDIENCE]},
            settings.SECRET_KEY,
            algorithm=settings.ALGORITHM,
        )
    elif token_kind == "wrong-type":
        token = jwt.encode(
            {**base, "typ": "oauth-login-state"},
            settings.SECRET_KEY,
            algorithm=settings.ALGORITHM,
        )
    elif token_kind == "expired":
        token = issue_access_token(user_id, now - timedelta(seconds=1))
    elif token_kind == "missing-subject":
        payload = dict(base)
        payload.pop("sub")
        token = jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    elif token_kind == "empty-subject":
        token = jwt.encode(
            {**base, "sub": "  "},
            settings.SECRET_KEY,
            algorithm=settings.ALGORITHM,
        )
    elif token_kind == "login-state":
        token = issue_login_state(
            "google_oauth", "nonce", now + timedelta(minutes=10)
        )
    else:
        token = issue_connect_state(
            user_id, "linkedin", now + timedelta(minutes=10)
        )

    fallback = AsyncMock(return_value=None)
    monkeypatch.setattr("app.dependencies.auth._fetch_supabase_user", fallback)
    response = client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}
    )

    assert response.status_code == 401
    fallback.assert_not_awaited()
