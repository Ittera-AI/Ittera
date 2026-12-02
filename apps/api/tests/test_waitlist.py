def test_waitlist_stats_are_empty_initially(client):
    response = client.get("/api/v1/waitlist")

    assert response.status_code == 200
    assert response.json() == {
        "total_joined": 0,
        "total_seats": 100,
        "remaining_seats": 100,
        "recent_joiners": [],
    }


def test_waitlist_join_returns_position_and_updates_stats(client):
    response = client.post("/api/v1/waitlist", json={"email": "hello@example.com"})

    assert response.status_code == 201
    assert response.json() == {
        "message": "You're on the list!",
        "position": 1,
        "already_joined": False,
        "confirmation_email": False,
        "total_joined": 1,
        "total_seats": 100,
        "remaining_seats": 99,
        "recent_joiners": ["HE"],
    }

    stats = client.get("/api/v1/waitlist")
    assert stats.status_code == 200
    assert stats.json()["total_joined"] == 1
    assert stats.json()["remaining_seats"] == 99
    assert stats.json()["recent_joiners"] == ["HE"]


def test_waitlist_duplicate_returns_existing_position(client):
    client.post("/api/v1/waitlist", json={"email": "hello@example.com"})
    client.post("/api/v1/waitlist", json={"email": "second@example.com"})

    duplicate = client.post("/api/v1/waitlist", json={"email": "HELLO@example.com"})

    assert duplicate.status_code == 200
    assert duplicate.json() == {
        "message": "You're already on the waitlist!",
        "position": 1,
        "already_joined": True,
        "confirmation_email": False,
        "total_joined": 2,
        "total_seats": 100,
        "remaining_seats": 98,
        "recent_joiners": ["HE", "SE"],
    }


def test_waitlist_me_returns_signed_in_member_status(client):
    client.post(
        "/api/v1/auth/register",
        json={"email": "member@example.com", "password": "secret", "name": "Member User"},
    )
    client.post("/api/v1/waitlist", json={"email": "member@example.com"})
    login = client.post("/api/v1/auth/login", json={"email": "member@example.com", "password": "secret"})

    response = client.get(
        "/api/v1/waitlist/me",
        headers={"Authorization": f"Bearer {login.json()['access_token']}"},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["email"] == "member@example.com"
    assert body["joined"] is True
    assert body["access_approved"] is False
    assert body["approved_at"] is None
    assert body["position"] == body["total_joined"]
    assert body["total_seats"] == 100
    assert body["remaining_seats"] == 100 - body["total_joined"]


def test_waitlist_admin_approve_and_revoke(client, monkeypatch):
    monkeypatch.setattr("app.routers.waitlist.settings.ADMIN_EMAILS", "admin@example.com")

    client.post(
        "/api/v1/auth/register",
        json={"email": "admin@example.com", "password": "secret", "name": "Admin User"},
    )
    admin_login = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@example.com", "password": "secret"},
    )
    admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}

    client.post("/api/v1/waitlist", json={"email": "member@example.com"})

    entries = client.get("/api/v1/waitlist/admin/entries", headers=admin_headers)
    assert entries.status_code == 200
    member_entries = [e for e in entries.json()["entries"] if e["email"] == "member@example.com"]
    assert len(member_entries) == 1

    approve = client.post(
        "/api/v1/waitlist/admin/approve",
        json={"email": "member@example.com"},
        headers=admin_headers,
    )
    assert approve.status_code == 200

    client.post(
        "/api/v1/auth/register",
        json={"email": "member@example.com", "password": "secret", "name": "Member User"},
    )
    member_login = client.post(
        "/api/v1/auth/login",
        json={"email": "member@example.com", "password": "secret"},
    )
    member_headers = {"Authorization": f"Bearer {member_login.json()['access_token']}"}

    me = client.get("/api/v1/waitlist/me", headers=member_headers)
    assert me.status_code == 200
    assert me.json()["access_approved"] is True
    assert me.json()["approved_at"] is not None

    revoke = client.post(
        "/api/v1/waitlist/admin/revoke",
        json={"email": "member@example.com"},
        headers=admin_headers,
    )
    assert revoke.status_code == 200

    me_after = client.get("/api/v1/waitlist/me", headers=member_headers)
    assert me_after.json()["access_approved"] is False


# ── confirmation email ───────────────────────────────────────────────────────


def _enable_mail(monkeypatch):
    monkeypatch.setattr("app.services.email.settings.SMTP_HOST", "smtp.example.com")
    monkeypatch.setattr("app.services.email.settings.MAIL_FROM", "Ittera <hello@ittera.test>")


def test_waitlist_join_queues_one_confirmation_email(client, monkeypatch):
    _enable_mail(monkeypatch)
    sent = []
    monkeypatch.setattr(
        "app.routers.waitlist.send_waitlist_confirmation_email",
        lambda email, position, name=None: sent.append((email, position, name)),
    )

    first = client.post("/api/v1/waitlist", json={"email": "New@Example.com", "name": " Ada  "})
    again = client.post("/api/v1/waitlist", json={"email": "new@example.com"})

    assert first.status_code == 201
    assert first.json()["confirmation_email"] is True
    assert again.status_code == 200
    assert again.json()["confirmation_email"] is False
    assert sent == [("new@example.com", first.json()["position"], "Ada")]


def test_waitlist_join_without_mail_settings_sends_nothing(client, monkeypatch):
    monkeypatch.setattr("app.services.email.settings.SMTP_HOST", "")
    sent = []
    monkeypatch.setattr(
        "app.routers.waitlist.send_waitlist_confirmation_email",
        lambda *args, **kwargs: sent.append(args),
    )

    response = client.post("/api/v1/waitlist", json={"email": "quiet@example.com"})

    assert response.status_code == 201
    assert response.json()["confirmation_email"] is False
    assert sent == []


def test_confirmation_email_headers_and_content(monkeypatch):
    from app.services.email import build_waitlist_confirmation_email

    _enable_mail(monkeypatch)
    monkeypatch.setattr("app.services.email.settings.REPLY_TO_EMAIL", "team@ittera.test")
    monkeypatch.setattr("app.services.email.settings.FRONTEND_URL", "https://ittera.test/")

    message = build_waitlist_confirmation_email("ada@example.com", 7, "Ada Lovelace")

    assert message["To"] == "ada@example.com"
    assert message["Subject"] == "You're in - Ittera beta waitlist confirmed"
    assert message["Date"]
    assert message["Message-ID"].endswith("@ittera.test>")
    assert message["List-Unsubscribe"] == "<mailto:team@ittera.test?subject=Unsubscribe>"
    text = message.get_body(("plain",)).get_content()
    html = message.get_body(("html",)).get_content()
    assert "Hey Ada," in text and "Seat 7 of 100" in text
    assert "https://ittera.test" in html and "#7" in html


def test_confirmation_email_uses_implicit_tls_on_port_465(monkeypatch):
    from app.services import email as email_service

    _enable_mail(monkeypatch)
    monkeypatch.setattr(email_service.settings, "SMTP_PORT", 465)
    monkeypatch.setattr(email_service.settings, "SMTP_USERNAME", "resend")
    monkeypatch.setattr(email_service.settings, "SMTP_PASSWORD", "key")
    calls = []

    class FakeSMTP:
        def __init__(self, host, port, timeout):
            calls.append(("connect", host, port))

        def __enter__(self):
            return self

        def __exit__(self, *exc):
            return False

        def starttls(self):
            calls.append(("starttls",))

        def login(self, user, password):
            calls.append(("login", user))

        def send_message(self, message):
            calls.append(("send", message["To"]))

    monkeypatch.setattr(email_service.smtplib, "SMTP_SSL", FakeSMTP)

    assert email_service.send_waitlist_confirmation_email("ada@example.com", 3) is True
    assert calls == [("connect", "smtp.example.com", 465), ("login", "resend"), ("send", "ada@example.com")]


def test_confirmation_email_failure_is_swallowed(monkeypatch):
    from app.services import email as email_service

    _enable_mail(monkeypatch)
    monkeypatch.setattr(email_service.settings, "SMTP_PORT", 587)

    def refuse(*args, **kwargs):
        raise OSError("connection refused")

    monkeypatch.setattr(email_service.smtplib, "SMTP", refuse)

    assert email_service.send_waitlist_confirmation_email("ada@example.com", 3) is False


def test_waitlist_join_has_its_own_small_rate_limit():
    import redis
    from starlette.applications import Starlette
    from starlette.responses import PlainTextResponse
    from starlette.routing import Route
    from starlette.testclient import TestClient

    from app.middleware.rate_limit import RateLimitMiddleware

    class DownRedis:
        def pipeline(self):
            raise redis.ConnectionError("down")

    async def ok(_request):
        return PlainTextResponse("ok")

    app = Starlette(routes=[Route("/api/v1/waitlist", ok, methods=["GET", "POST"])])
    app.add_middleware(
        RateLimitMiddleware,
        enabled=True,
        general_max_requests=100,
        waitlist_max_requests=2,
        waitlist_window_seconds=600,
        redis_client=DownRedis(),
    )
    limited = TestClient(app)

    assert [limited.post("/api/v1/waitlist").status_code for _ in range(3)] == [200, 200, 429]
    # Reading the stats is not charged to the sign-up budget.
    assert limited.get("/api/v1/waitlist").status_code == 200


import pytest  # noqa: E402


@pytest.mark.parametrize("redis_url", ["", "none"])
def test_rate_limit_without_redis_configured_uses_process_memory(monkeypatch, redis_url):
    from starlette.applications import Starlette
    from starlette.responses import PlainTextResponse
    from starlette.routing import Route
    from starlette.testclient import TestClient

    from app.middleware import rate_limit

    monkeypatch.setattr(rate_limit.settings, "REDIS_URL", redis_url)

    async def ok(_request):
        return PlainTextResponse("ok")

    app = Starlette(routes=[Route("/api/v1/waitlist", ok, methods=["POST"])])
    app.add_middleware(rate_limit.RateLimitMiddleware, enabled=True, waitlist_max_requests=1)
    limited = TestClient(app)

    assert [limited.post("/api/v1/waitlist").status_code for _ in range(2)] == [200, 429]
