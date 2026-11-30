"""Workspace authorization, isolation, conflict, and rendering API tests."""

import pytest
from fastapi import Request
from sqlalchemy.exc import IntegrityError

from app.core.permissions import Permission
from app.dependencies.workspace import get_current_workspace
from app.models.organization import Organization, Workspace, WorkspaceMember
from app.models.user import User
from app.modules.content.persistence import (
    CanonicalContent,
    CanonicalContentRendering,
    CanonicalContentRevision,
)
from app.modules.content.service import ContentService


def _authenticated_user(client, db, suffix: str) -> tuple[User, dict[str, str]]:
    email = f"b2-{suffix}@example.com"
    password = "b2-content-password"
    assert client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": password, "name": suffix},
    ).status_code == 201
    login = client.post(
        "/api/v1/auth/login", json={"email": email, "password": password}
    )
    assert login.status_code == 200
    user = db.query(User).filter(User.email == email).one()
    return user, {"Authorization": f"Bearer {login.json()['access_token']}"}


def _workspace(db, suffix: str, *, active: bool = True) -> Workspace:
    organization = Organization(
        id=f"b2-org-{suffix}", name=f"B2 Org {suffix}", slug=f"b2-org-{suffix}"
    )
    workspace = Workspace(
        id=f"b2-workspace-{suffix}",
        organization=organization,
        name=f"B2 Workspace {suffix}",
        slug=f"b2-workspace-{suffix}",
        is_active=active,
    )
    db.add_all([organization, workspace])
    db.flush()
    return workspace


def _member(
    db,
    workspace: Workspace,
    user: User,
    *,
    role: str = "manager",
    denied: list[str] | None = None,
) -> None:
    db.add(
        WorkspaceMember(
            id=f"b2-member-{workspace.id}-{user.id}",
            workspace_id=workspace.id,
            user_id=user.id,
            role=role,
            permissions={"denied": denied or []},
        )
    )
    db.commit()


def _headers(auth: dict[str, str], workspace_id: str) -> dict[str, str]:
    return {**auth, "X-Workspace-ID": workspace_id}


def test_create_list_read_append_history_render_and_snapshot(client, db) -> None:
    user, auth = _authenticated_user(client, db, "happy")
    workspace = _workspace(db, "happy")
    _member(db, workspace, user)
    headers = _headers(auth, workspace.id)
    base = f"/api/v1/workspaces/{workspace.id}/contents"

    created = client.post(base, headers=headers, json={"body": "  hello\r\nworld  "})
    assert created.status_code == 201
    detail = created.json()
    content_id = detail["content"]["id"]
    assert detail["revision"]["body"] == "hello\nworld"
    assert detail["revision"]["revision_number"] == 1

    listed = client.get(base, headers=headers)
    assert listed.status_code == 200
    assert listed.json()["items"][0]["id"] == content_id

    appended = client.post(
        f"{base}/{content_id}/revisions",
        headers=headers,
        json={"body": "second", "expected_revision": 1},
    )
    assert appended.status_code == 201
    assert appended.json()["revision"]["base_revision_number"] == 1

    history = client.get(f"{base}/{content_id}/revisions", headers=headers)
    assert [row["revision_number"] for row in history.json()["items"]] == [2, 1]
    first = client.get(f"{base}/{content_id}/revisions/1", headers=headers)
    assert first.json()["body"] == "hello\nworld"

    before_render = client.get(
        f"{base}/{content_id}/revisions/2/renderings/x/snapshot", headers=headers
    )
    assert before_render.status_code == 404
    rendered = client.post(
        f"{base}/{content_id}/revisions/2/renderings/x", headers=headers
    )
    assert rendered.status_code == 200
    assert rendered.json()["renderer_version"] == "x-plain-text.v1"
    repeated = client.post(
        f"{base}/{content_id}/revisions/2/renderings/x", headers=headers
    )
    assert repeated.json()["id"] == rendered.json()["id"]

    snapshot = client.get(
        f"{base}/{content_id}/revisions/2/renderings/x/snapshot", headers=headers
    )
    assert snapshot.status_code == 200
    assert snapshot.json()["revision_id"] == appended.json()["revision"]["id"]
    assert snapshot.json()["rendering_id"] == rendered.json()["id"]


def test_stale_revision_returns_typed_409_without_overwrite(client, db) -> None:
    user, auth = _authenticated_user(client, db, "conflict")
    workspace = _workspace(db, "conflict")
    _member(db, workspace, user)
    headers = _headers(auth, workspace.id)
    base = f"/api/v1/workspaces/{workspace.id}/contents"
    created = client.post(base, headers=headers, json={"body": "one"}).json()
    content_id = created["content"]["id"]

    assert client.post(
        f"{base}/{content_id}/revisions",
        headers=headers,
        json={"body": "winner", "expected_revision": 1},
    ).status_code == 201
    stale = client.post(
        f"{base}/{content_id}/revisions",
        headers=headers,
        json={"body": "loser", "expected_revision": 1},
    )
    assert stale.status_code == 409
    assert stale.json()["error"]["code"] == "revision_conflict"
    assert stale.json()["error"]["expected_revision"] == 1
    assert stale.json()["error"]["current_revision"] == 2
    history = client.get(f"{base}/{content_id}/revisions", headers=headers).json()
    assert [item["body"] for item in history["items"]] == ["winner", "one"]


def test_channel_limits_are_typed_and_independent(client, db) -> None:
    user, auth = _authenticated_user(client, db, "limits")
    workspace = _workspace(db, "limits")
    _member(db, workspace, user)
    headers = _headers(auth, workspace.id)
    base = f"/api/v1/workspaces/{workspace.id}/contents"
    content_id = client.post(
        base, headers=headers, json={"body": "x" * 281}
    ).json()["content"]["id"]

    x_response = client.post(
        f"{base}/{content_id}/revisions/1/renderings/x", headers=headers
    )
    linkedin_response = client.post(
        f"{base}/{content_id}/revisions/1/renderings/linkedin", headers=headers
    )
    assert x_response.status_code == 422
    error = x_response.json()["error"]
    assert error["code"] == "channel_limit_exceeded"
    assert error["channel"] == "x"
    assert error["limit"] == 280
    assert error["actual"] == 281
    assert linkedin_response.status_code == 200


def test_same_principal_cross_workspace_resources_match_absent_404(client, db) -> None:
    user, auth = _authenticated_user(client, db, "isolation")
    workspace_a = _workspace(db, "isolation-a")
    workspace_b = _workspace(db, "isolation-b")
    _member(db, workspace_a, user)
    _member(db, workspace_b, user)
    headers_a = _headers(auth, workspace_a.id)
    headers_b = _headers(auth, workspace_b.id)
    base_a = f"/api/v1/workspaces/{workspace_a.id}/contents"
    base_b = f"/api/v1/workspaces/{workspace_b.id}/contents"
    created = client.post(
        base_a,
        headers=headers_a,
        json={"body": "workspace A only"},
    ).json()
    content_id = created["content"]["id"]
    assert client.post(
        f"{base_a}/{content_id}/revisions/1/renderings/x", headers=headers_a
    ).status_code == 200

    assert client.get(base_b, headers=headers_b).json()["items"] == []
    operations = [
        ("GET", f"/{content_id}", "/missing"),
        ("GET", f"/{content_id}/revisions", "/missing/revisions"),
        ("GET", f"/{content_id}/revisions/1", "/missing/revisions/1"),
        (
            "POST",
            f"/{content_id}/revisions/1/renderings/x",
            "/missing/revisions/1/renderings/x",
        ),
        (
            "GET",
            f"/{content_id}/revisions/1/renderings/x/snapshot",
            "/missing/revisions/1/renderings/x/snapshot",
        ),
    ]
    for method, hidden_path, absent_path in operations:
        hidden = client.request(method, f"{base_b}{hidden_path}", headers=headers_b)
        absent = client.request(method, f"{base_b}{absent_path}", headers=headers_b)
        assert hidden.status_code == absent.status_code == 404
        assert hidden.json()["error"]["message"] == absent.json()["error"]["message"]


def test_workspace_resolution_fail_closed_states_and_missing_header_policy(
    client, db
) -> None:
    user, auth = _authenticated_user(client, db, "closed")
    active = _workspace(db, "closed-active")
    inactive = _workspace(db, "closed-inactive", active=False)
    inaccessible = _workspace(db, "closed-inaccessible")
    _member(db, active, user)
    _member(db, inactive, user)
    active_base = f"/api/v1/workspaces/{active.id}/contents"

    missing_header = client.get(active_base, headers=auth)
    mismatch = client.get(
        active_base,
        headers=_headers(auth, inactive.id),
    )
    inactive_response = client.get(
        f"/api/v1/workspaces/{inactive.id}/contents",
        headers=_headers(auth, inactive.id),
    )
    inaccessible_response = client.get(
        f"/api/v1/workspaces/{inaccessible.id}/contents",
        headers=_headers(auth, inaccessible.id),
    )
    unknown_response = client.get(
        "/api/v1/workspaces/missing-workspace/contents",
        headers=_headers(auth, "missing-workspace"),
    )

    assert missing_header.status_code == 200
    assert missing_header.json()["items"] == []
    assert mismatch.status_code == 400
    assert inactive_response.status_code == 403
    assert inaccessible_response.status_code == 403
    assert unknown_response.status_code == 404

    operation = client.app.openapi()["paths"][
        "/api/v1/workspaces/{workspace_id}/contents"
    ]["get"]
    workspace_header = next(
        parameter
        for parameter in operation["parameters"]
        if parameter.get("in") == "header"
        and parameter.get("name") == "X-Workspace-ID"
    )
    assert workspace_header["required"] is False


def test_forced_request_authorization_context_mismatch_fails_closed(client, db) -> None:
    user, auth = _authenticated_user(client, db, "state-mismatch")
    path_workspace = _workspace(db, "state-mismatch-path")
    state_workspace = _workspace(db, "state-mismatch-state")
    _member(db, path_workspace, user)
    _member(db, state_workspace, user)

    async def mismatched_workspace_context(request: Request) -> Workspace:
        request.state.workspace = state_workspace
        request.state.workspace_permissions = {Permission.CONTENT_VIEW}
        return path_workspace

    client.app.dependency_overrides[get_current_workspace] = mismatched_workspace_context
    try:
        response = client.get(
            f"/api/v1/workspaces/{path_workspace.id}/contents", headers=auth
        )
    finally:
        client.app.dependency_overrides.pop(get_current_workspace, None)

    assert response.status_code == 400
    assert response.json()["error"]["message"] == (
        "Workspace context does not match request path"
    )


@pytest.mark.parametrize(
    ("method", "path_suffix"),
    [
        ("GET", ""),
        ("GET", "/{content_id}"),
        ("GET", "/{content_id}/revisions"),
        ("GET", "/{content_id}/revisions/1"),
        ("POST", "/{content_id}/revisions/1/renderings/x"),
        ("GET", "/{content_id}/revisions/1/renderings/x/snapshot"),
    ],
)
def test_content_view_permission_gates_every_read_operation(
    client, db, method: str, path_suffix: str
) -> None:
    suffix = path_suffix.replace("/", "-").replace("{content_id}", "content") or "list"
    user, auth = _authenticated_user(client, db, f"permission-view-{suffix}")
    workspace = _workspace(db, f"permission-view-{suffix}")
    _member(db, workspace, user)
    headers = _headers(auth, workspace.id)
    base = f"/api/v1/workspaces/{workspace.id}/contents"
    content_id = client.post(base, headers=headers, json={"body": "one"}).json()[
        "content"
    ]["id"]
    assert client.post(
        f"{base}/{content_id}/revisions/1/renderings/x", headers=headers
    ).status_code == 200

    member = (
        db.query(WorkspaceMember)
        .filter(WorkspaceMember.workspace_id == workspace.id)
        .one()
    )
    member.permissions = {"denied": [Permission.CONTENT_VIEW]}
    db.commit()

    response = client.request(
        method,
        f"{base}{path_suffix.format(content_id=content_id)}",
        headers=headers,
    )
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "forbidden"


def test_content_create_and_edit_permissions_are_independent(client, db) -> None:
    user, auth = _authenticated_user(client, db, "permission-create")
    workspace = _workspace(db, "permission-create")
    _member(db, workspace, user, denied=[Permission.CONTENT_CREATE])
    base = f"/api/v1/workspaces/{workspace.id}/contents"
    headers = _headers(auth, workspace.id)
    create_response = client.post(base, headers=headers, json={"body": "new"})
    assert create_response.status_code == 403
    assert create_response.json()["error"]["code"] == "forbidden"

    user, auth = _authenticated_user(client, db, "permission-edit")
    workspace = _workspace(db, "permission-edit")
    _member(db, workspace, user)
    base = f"/api/v1/workspaces/{workspace.id}/contents"
    headers = _headers(auth, workspace.id)
    content_id = client.post(base, headers=headers, json={"body": "one"}).json()[
        "content"
    ]["id"]
    member = (
        db.query(WorkspaceMember)
        .filter(WorkspaceMember.workspace_id == workspace.id)
        .one()
    )
    member.permissions = {"denied": [Permission.CONTENT_EDIT]}
    db.commit()
    edit_response = client.post(
        f"{base}/{content_id}/revisions",
        headers=headers,
        json={"body": "two", "expected_revision": 1},
    )
    assert edit_response.status_code == 403
    assert edit_response.json()["error"]["code"] == "forbidden"


def test_append_failure_rolls_back_pointer_and_partial_revision(
    client, db, monkeypatch
) -> None:
    user, _ = _authenticated_user(client, db, "rollback")
    workspace = _workspace(db, "rollback")
    _member(db, workspace, user)
    service = ContentService(db)
    content, revision = service.create(workspace.id, user.id, "one")

    def fail_revision_insert(_revision) -> None:
        raise RuntimeError("injected append failure")

    monkeypatch.setattr(service.repository, "add_revision", fail_revision_insert)
    with pytest.raises(RuntimeError, match="injected append failure"):
        service.append(workspace.id, content.id, user.id, "two", 1)

    db.expire_all()
    persisted = db.get(CanonicalContent, content.id)
    assert persisted is not None
    assert persisted.current_revision_number == 1
    rows = (
        db.query(CanonicalContentRevision)
        .filter(CanonicalContentRevision.content_id == content.id)
        .all()
    )
    assert [row.id for row in rows] == [revision.id]


def test_duplicate_rendering_insert_reconciles_to_existing_identity(
    client, db, monkeypatch
) -> None:
    user, _ = _authenticated_user(client, db, "render-reconcile")
    workspace = _workspace(db, "render-reconcile")
    _member(db, workspace, user)
    service = ContentService(db)
    content, _ = service.create(workspace.id, user.id, "one")
    winner = service.render(workspace.id, content.id, 1, "x")

    racing_service = ContentService(db)
    original_get = racing_service.repository.get_rendering
    first_lookup = True

    def miss_then_find(*args, **kwargs):
        nonlocal first_lookup
        if first_lookup:
            first_lookup = False
            return None
        return original_get(*args, **kwargs)

    def duplicate_insert(_rendering) -> None:
        raise IntegrityError("duplicate rendering", {}, RuntimeError("duplicate"))

    monkeypatch.setattr(racing_service.repository, "get_rendering", miss_then_find)
    monkeypatch.setattr(racing_service.repository, "add_rendering", duplicate_insert)
    reconciled = racing_service.render(workspace.id, content.id, 1, "x")

    assert reconciled.id == winner.id
    assert (
        db.query(CanonicalContentRendering)
        .filter(CanonicalContentRendering.content_id == content.id)
        .count()
        == 1
    )


def test_request_bodies_reject_ownership_authorities(client, db) -> None:
    user, auth = _authenticated_user(client, db, "strict")
    workspace = _workspace(db, "strict")
    _member(db, workspace, user)
    response = client.post(
        f"/api/v1/workspaces/{workspace.id}/contents",
        headers=_headers(auth, workspace.id),
        json={"body": "hello", "workspace_id": "other"},
    )
    assert response.status_code == 422
