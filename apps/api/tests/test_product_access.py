"""Server-side product gate: approved waitlist members and admins only."""

import re

import pytest
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient

from app.dependencies.access import PRODUCT_ACCESS_DENIED, require_product_access
from app.dependencies.auth import get_current_user
from app.dependencies.db import get_db
from app.models.user import User
from app.models.waitlist import WaitlistEntry
from main import app

PRODUCT_PROBE = "/api/v1/users/me/publishing-settings"

# Routers that stay open before approval (sign-in, waitlist, OAuth connect, health).
UNGATED_PREFIXES = ("/api/v1/auth", "/api/v1/waitlist", "/api/v1/connect", "/health")


@pytest.fixture()
def gate(db):
    """A client with the real gate on, plus a helper to act as a given email.

    Identities are injected (no HTTP sign-up) and waitlist rows are added to the
    test session directly, so nothing here commits."""
    app.dependency_overrides.pop(require_product_access, None)

    def override_get_db():
        yield db

    app.dependency_overrides[get_db] = override_get_db

    def act_as(email: str, *, waitlist: str | None = None) -> None:
        user = User(id=f"user-{email}", email=email, name="Tester", hashed_password="x")
        app.dependency_overrides[get_current_user] = lambda: user
        if waitlist is not None:
            db.add(WaitlistEntry(email=email, access_approved=(waitlist == "approved")))
            db.flush()

    with TestClient(app) as client:
        yield client, act_as, db
    app.dependency_overrides.pop(get_current_user, None)
    app.dependency_overrides.pop(get_db, None)


def test_signed_in_but_not_on_waitlist_is_refused(gate):
    client, act_as, _ = gate
    act_as("stranger@example.com")

    response = client.get(PRODUCT_PROBE)

    assert response.status_code == 403
    assert PRODUCT_ACCESS_DENIED in response.text


def test_waitlisted_but_not_approved_is_refused(gate):
    client, act_as, _ = gate
    act_as("waiting@example.com", waitlist="pending")

    assert client.get(PRODUCT_PROBE).status_code == 403


def test_approved_member_gets_in_and_loses_access_on_revoke(gate):
    client, act_as, db = gate
    act_as("member@example.com", waitlist="approved")
    assert client.get(PRODUCT_PROBE).status_code != 403

    entry = db.query(WaitlistEntry).filter(WaitlistEntry.email == "member@example.com").one()
    entry.access_approved = False
    db.flush()
    assert client.get(PRODUCT_PROBE).status_code == 403


def test_admin_gets_in_without_a_waitlist_seat(gate, monkeypatch):
    client, act_as, _ = gate
    monkeypatch.setattr("app.dependencies.access.settings.ADMIN_EMAILS", "Boss@Example.com")
    act_as("boss@example.com")

    assert client.get(PRODUCT_PROBE).status_code != 403


def test_no_token_is_401_not_403(gate):
    client, _, _ = gate
    app.dependency_overrides.pop(get_current_user, None)

    assert client.get(PRODUCT_PROBE).status_code == 401


def _product_routes():
    for route in app.routes:
        if not isinstance(route, APIRoute) or not route.path.startswith("/api/v1/"):
            continue
        if route.path.startswith(UNGATED_PREFIXES):
            continue
        for method in sorted(route.methods - {"HEAD", "OPTIONS"}):
            yield method, route.path


def test_every_product_route_refuses_an_unapproved_account(gate):
    """Walk every mounted product route, so a new router can't skip the gate."""
    client, act_as, _ = gate
    act_as("prober@example.com", waitlist="pending")
    routes = list(_product_routes())
    assert len(routes) > 50, "expected the product routers to be mounted"

    leaks = []
    for method, path in routes:
        url = re.sub(r"\{[^}]+\}", "00000000-0000-0000-0000-000000000000", path)
        response = client.request(method, url, json={})
        if response.status_code != 403:
            leaks.append(f"{method} {path} -> {response.status_code}")

    assert not leaks, "routes reachable without approval:\n" + "\n".join(leaks)
