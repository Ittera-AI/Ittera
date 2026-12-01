"""Real-PostgreSQL B2 ownership, immutability, and concurrency tests."""

import os
import uuid
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier, Event

import pytest
from sqlalchemy import create_engine, delete, text
from sqlalchemy.exc import DBAPIError, IntegrityError
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import NullPool

from app.models.organization import Organization, Workspace
from app.models.user import User
from app.modules.content.persistence import (
    CanonicalContent,
    CanonicalContentRendering,
    CanonicalContentRevision,
)
from app.modules.content.service import ContentService, RevisionConflict


@pytest.fixture()
def postgres_engine():
    database_url = os.getenv("POSTGRES_TEST_DATABASE_URL")
    if not database_url:
        pytest.skip("POSTGRES_TEST_DATABASE_URL is required for PostgreSQL integration")
    if not database_url.startswith(("postgresql://", "postgresql+psycopg2://")):
        pytest.fail(
            "POSTGRES_TEST_DATABASE_URL must reference an isolated PostgreSQL database"
        )
    engine = create_engine(database_url, poolclass=NullPool, pool_pre_ping=True)
    try:
        yield engine
    finally:
        engine.dispose()


def _seed(postgres_engine):
    suffix = uuid.uuid4().hex
    session_factory = sessionmaker(bind=postgres_engine, expire_on_commit=False)
    with session_factory() as db:
        user = User(
            id=f"b2-pg-user-{suffix}",
            email=f"b2-pg-{suffix}@example.com",
            hashed_password="unused",
            name="B2 PostgreSQL",
        )
        organization = Organization(
            id=f"b2-pg-org-{suffix}",
            name="B2 PostgreSQL",
            slug=f"b2-pg-org-{suffix}",
        )
        workspace_a = Workspace(
            id=f"b2-pg-workspace-a-{suffix}",
            organization=organization,
            name="B2 PostgreSQL A",
            slug=f"b2-pg-workspace-a-{suffix}",
        )
        workspace_b = Workspace(
            id=f"b2-pg-workspace-b-{suffix}",
            organization=organization,
            name="B2 PostgreSQL B",
            slug=f"b2-pg-workspace-b-{suffix}",
        )
        db.add_all([user, organization, workspace_a, workspace_b])
        db.commit()
        content, revision = ContentService(db).create(
            workspace_a.id, user.id, "revision one"
        )
        return (
            session_factory,
            user.id,
            organization.id,
            workspace_a.id,
            workspace_b.id,
            content.id,
            revision.id,
        )


def _cleanup(session_factory, user_id, organization_id) -> None:
    with session_factory() as db:
        db.execute(delete(Workspace).where(Workspace.organization_id == organization_id))
        db.execute(delete(Organization).where(Organization.id == organization_id))
        db.execute(delete(User).where(User.id == user_id))
        db.commit()


def _revision_state(row: CanonicalContentRevision) -> tuple:
    return (
        row.id,
        row.workspace_id,
        row.content_id,
        row.revision_number,
        row.base_revision_number,
        row.body,
        row.body_character_count,
        row.created_by_user_id,
        row.created_at,
    )


def _rendering_state(row: CanonicalContentRendering) -> tuple:
    return (
        row.id,
        row.workspace_id,
        row.content_id,
        row.revision_number,
        row.channel,
        row.renderer_version,
        row.rendered_text,
        row.character_count,
        row.created_at,
    )


def test_postgres_rejects_duplicate_revision_identity_and_preserves_old_row(
    postgres_engine,
) -> None:
    (
        session_factory,
        user_id,
        organization_id,
        workspace_id,
        _,
        content_id,
        revision_id,
    ) = _seed(postgres_engine)
    try:
        with session_factory() as db:
            before = db.get(CanonicalContentRevision, revision_id)
            assert before is not None
            original = _revision_state(before)
            duplicate = CanonicalContentRevision(
                id=str(uuid.uuid4()),
                workspace_id=workspace_id,
                content_id=content_id,
                revision_number=1,
                base_revision_number=None,
                body="duplicate",
                body_character_count=9,
                created_by_user_id=user_id,
            )
            db.add(duplicate)
            with pytest.raises(IntegrityError):
                db.commit()
            db.rollback()
            persisted = db.get(CanonicalContentRevision, revision_id)
            assert persisted is not None
            assert _revision_state(persisted) == original
    finally:
        _cleanup(session_factory, user_id, organization_id)


def test_postgres_rejects_cross_workspace_revision_and_rendering(
    postgres_engine,
) -> None:
    (
        session_factory,
        user_id,
        organization_id,
        workspace_a_id,
        workspace_b_id,
        content_id,
        _,
    ) = _seed(postgres_engine)
    revision_id = str(uuid.uuid4())
    rendering_id = str(uuid.uuid4())
    try:
        with session_factory() as db:
            db.add(
                CanonicalContentRevision(
                    id=revision_id,
                    workspace_id=workspace_b_id,
                    content_id=content_id,
                    revision_number=2,
                    base_revision_number=1,
                    body="wrong workspace",
                    body_character_count=15,
                    created_by_user_id=user_id,
                )
            )
            with pytest.raises(IntegrityError):
                db.commit()
            db.rollback()
            assert db.get(CanonicalContentRevision, revision_id) is None

            db.add(
                CanonicalContentRendering(
                    id=rendering_id,
                    workspace_id=workspace_b_id,
                    content_id=content_id,
                    revision_number=1,
                    channel="x",
                    renderer_version="x-plain-text.v1",
                    rendered_text="wrong workspace",
                    character_count=15,
                )
            )
            with pytest.raises(IntegrityError):
                db.commit()
            db.rollback()
            assert db.get(CanonicalContentRendering, rendering_id) is None
            assert (
                db.query(CanonicalContentRevision)
                .filter(
                    CanonicalContentRevision.workspace_id == workspace_a_id,
                    CanonicalContentRevision.content_id == content_id,
                )
                .count()
                == 1
            )
    finally:
        _cleanup(session_factory, user_id, organization_id)


@pytest.mark.parametrize(
    ("revision_number", "base_revision_number", "body_character_count"),
    [(2, None, 5), (2, 1, 0), (2, 1, 10_001)],
)
def test_postgres_rejects_invalid_revision_lineage_and_counts(
    postgres_engine,
    revision_number: int,
    base_revision_number: int | None,
    body_character_count: int,
) -> None:
    (
        session_factory,
        user_id,
        organization_id,
        workspace_id,
        _,
        content_id,
        _,
    ) = _seed(postgres_engine)
    invalid_id = str(uuid.uuid4())
    try:
        with session_factory() as db:
            db.add(
                CanonicalContentRevision(
                    id=invalid_id,
                    workspace_id=workspace_id,
                    content_id=content_id,
                    revision_number=revision_number,
                    base_revision_number=base_revision_number,
                    body="invalid",
                    body_character_count=body_character_count,
                    created_by_user_id=user_id,
                )
            )
            with pytest.raises(IntegrityError):
                db.commit()
            db.rollback()
            assert db.get(CanonicalContentRevision, invalid_id) is None
    finally:
        _cleanup(session_factory, user_id, organization_id)


@pytest.mark.parametrize(
    ("channel", "character_count"),
    [("instagram", 9), ("x", 0)],
)
def test_postgres_rejects_invalid_rendering_channel_and_counts(
    postgres_engine, channel: str, character_count: int
) -> None:
    (
        session_factory,
        user_id,
        organization_id,
        workspace_id,
        _,
        content_id,
        _,
    ) = _seed(postgres_engine)
    invalid_id = str(uuid.uuid4())
    try:
        with session_factory() as db:
            db.add(
                CanonicalContentRendering(
                    id=invalid_id,
                    workspace_id=workspace_id,
                    content_id=content_id,
                    revision_number=1,
                    channel=channel,
                    renderer_version=f"{channel}-invalid.v1",
                    rendered_text="invalid",
                    character_count=character_count,
                )
            )
            with pytest.raises(IntegrityError):
                db.commit()
            db.rollback()
            assert db.get(CanonicalContentRendering, invalid_id) is None
    finally:
        _cleanup(session_factory, user_id, organization_id)


def test_postgres_013_rejects_revision_update_and_body_count_mismatch(
    postgres_engine,
) -> None:
    (
        session_factory,
        user_id,
        organization_id,
        workspace_id,
        _,
        content_id,
        revision_id,
    ) = _seed(postgres_engine)
    mismatch_id = str(uuid.uuid4())
    try:
        with session_factory() as db:
            with pytest.raises(DBAPIError):
                db.execute(
                    text(
                        "UPDATE canonical_content_revisions SET body = body WHERE id = :id"
                    ),
                    {"id": revision_id},
                )
                db.commit()
            db.rollback()

            db.add(
                CanonicalContentRevision(
                    id=mismatch_id,
                    workspace_id=workspace_id,
                    content_id=content_id,
                    revision_number=2,
                    base_revision_number=1,
                    body="two",
                    body_character_count=4,
                    created_by_user_id=user_id,
                )
            )
            with pytest.raises(IntegrityError):
                db.commit()
            db.rollback()
            assert db.get(CanonicalContentRevision, mismatch_id) is None
    finally:
        _cleanup(session_factory, user_id, organization_id)


def test_postgres_013_rendering_check_has_no_channel_upper_bound(
    postgres_engine,
) -> None:
    (
        session_factory,
        user_id,
        organization_id,
        workspace_id,
        _,
        content_id,
        _,
    ) = _seed(postgres_engine)
    rendering_id = str(uuid.uuid4())
    try:
        with session_factory() as db:
            db.add(
                CanonicalContentRendering(
                    id=rendering_id,
                    workspace_id=workspace_id,
                    content_id=content_id,
                    revision_number=1,
                    channel="x",
                    renderer_version="x-weighted-text.v2",
                    rendered_text="weighted count probe",
                    character_count=281,
                )
            )
            db.commit()
            assert db.get(CanonicalContentRendering, rendering_id) is not None
    finally:
        _cleanup(session_factory, user_id, organization_id)


def test_postgres_append_failure_rolls_back_pointer_and_revision(
    postgres_engine, monkeypatch
) -> None:
    (
        session_factory,
        user_id,
        organization_id,
        workspace_id,
        _,
        content_id,
        revision_id,
    ) = _seed(postgres_engine)
    try:
        with session_factory() as db:
            service = ContentService(db)

            def fail_revision_insert(_revision) -> None:
                raise RuntimeError("injected revision insert failure")

            monkeypatch.setattr(service.repository, "add_revision", fail_revision_insert)
            with pytest.raises(RuntimeError, match="injected revision insert failure"):
                service.append(workspace_id, content_id, user_id, "revision two", 1)

            db.expire_all()
            content = db.get(CanonicalContent, content_id)
            assert content is not None
            assert content.current_revision_number == 1
            revisions = (
                db.query(CanonicalContentRevision)
                .filter(CanonicalContentRevision.content_id == content_id)
                .all()
            )
            assert [row.id for row in revisions] == [revision_id]
    finally:
        _cleanup(session_factory, user_id, organization_id)


def test_postgres_rendering_identity_and_old_rows_remain_immutable(
    postgres_engine,
) -> None:
    (
        session_factory,
        user_id,
        organization_id,
        workspace_id,
        _,
        content_id,
        revision_id,
    ) = _seed(postgres_engine)
    try:
        with session_factory() as db:
            legacy = CanonicalContentRendering(
                id=str(uuid.uuid4()),
                workspace_id=workspace_id,
                content_id=content_id,
                revision_number=1,
                channel="x",
                renderer_version="x-plain-text.v1",
                rendered_text="revision one",
                character_count=12,
            )
            db.add(legacy)
            db.commit()
            original_legacy = _rendering_state(legacy)

            service = ContentService(db)
            first = service.render(workspace_id, content_id, 1, "x")
            assert first.renderer_version == "x-weighted-text.v2"
            original_rendering = _rendering_state(first)
            original_revision = db.get(CanonicalContentRevision, revision_id)
            assert original_revision is not None
            original_revision_state = _revision_state(original_revision)

            repeated = service.render(workspace_id, content_id, 1, "x")
            assert repeated.id == first.id

            service.append(workspace_id, content_id, user_id, "revision two", 1)
            db.expire_all()
            persisted_rendering = db.get(CanonicalContentRendering, first.id)
            persisted_legacy = db.get(CanonicalContentRendering, legacy.id)
            persisted_revision = db.get(CanonicalContentRevision, revision_id)
            assert persisted_rendering is not None
            assert persisted_legacy is not None
            assert persisted_revision is not None
            assert _rendering_state(persisted_rendering) == original_rendering
            assert _rendering_state(persisted_legacy) == original_legacy
            assert _revision_state(persisted_revision) == original_revision_state
    finally:
        _cleanup(session_factory, user_id, organization_id)


def test_postgres_concurrent_rendering_reconciles_to_one_identity(
    postgres_engine,
) -> None:
    (
        session_factory,
        user_id,
        organization_id,
        workspace_id,
        _,
        content_id,
        _,
    ) = _seed(postgres_engine)
    barrier = Barrier(2)

    def render() -> tuple[str, str]:
        with session_factory() as db:
            service = ContentService(db)
            original_get = service.repository.get_rendering
            first_lookup = True

            def synchronized_get(*args, **kwargs):
                nonlocal first_lookup
                row = original_get(*args, **kwargs)
                if first_lookup and row is None:
                    first_lookup = False
                    barrier.wait(timeout=5)
                return row

            service.repository.get_rendering = synchronized_get
            row = service.render(workspace_id, content_id, 1, "x")
            return row.id, row.rendered_text

    try:
        with ThreadPoolExecutor(max_workers=2) as executor:
            results = list(executor.map(lambda _: render(), range(2)))
        assert len({result[0] for result in results}) == 1
        assert {result[1] for result in results} == {"revision one"}
        with session_factory() as db:
            rows = (
                db.query(CanonicalContentRendering)
                .filter(
                    CanonicalContentRendering.content_id == content_id,
                    CanonicalContentRendering.revision_number == 1,
                    CanonicalContentRendering.channel == "x",
                    CanonicalContentRendering.renderer_version == "x-weighted-text.v2",
                )
                .all()
            )
            assert len(rows) == 1
    finally:
        _cleanup(session_factory, user_id, organization_id)


def test_postgres_ordered_success_returns_each_operations_exact_identity(
    postgres_engine,
) -> None:
    (
        session_factory,
        user_id,
        organization_id,
        workspace_id,
        _,
        content_id,
        _,
    ) = _seed(postgres_engine)
    first_committed = Event()
    release_first = Event()

    def append_first():
        with session_factory() as db:
            original_commit = db.commit

            def commit_and_pause() -> None:
                original_commit()
                first_committed.set()
                assert release_first.wait(timeout=5)

            db.commit = commit_and_pause
            return ContentService(db).append(
                workspace_id, content_id, user_id, "writer A revision two", 1
            )

    def append_second():
        assert first_committed.wait(timeout=5)
        with session_factory() as db:
            return ContentService(db).append(
                workspace_id, content_id, user_id, "writer B revision three", 2
            )

    try:
        with ThreadPoolExecutor(max_workers=2) as executor:
            first_future = executor.submit(append_first)
            assert first_committed.wait(timeout=5)
            second_result = executor.submit(append_second).result(timeout=5)
            release_first.set()
            first_result = first_future.result(timeout=5)

        assert first_result[0].current_revision_number == 2
        assert first_result[1].revision_number == 2
        assert first_result[1].body == "writer A revision two"
        assert second_result[0].current_revision_number == 3
        assert second_result[1].revision_number == 3
        assert second_result[1].body == "writer B revision three"
        with session_factory() as db:
            rows = (
                db.query(CanonicalContentRevision)
                .filter(CanonicalContentRevision.content_id == content_id)
                .order_by(CanonicalContentRevision.revision_number)
                .all()
            )
            assert [(row.revision_number, row.body) for row in rows] == [
                (1, "revision one"),
                (2, "writer A revision two"),
                (3, "writer B revision three"),
            ]
    finally:
        release_first.set()
        _cleanup(session_factory, user_id, organization_id)


def test_postgres_same_base_concurrency_has_one_winner_and_one_conflict(
    postgres_engine,
) -> None:
    (
        session_factory,
        user_id,
        organization_id,
        workspace_id,
        _,
        content_id,
        revision_id,
    ) = _seed(postgres_engine)
    barrier = Barrier(2)

    def append(body: str):
        with session_factory() as db:
            barrier.wait(timeout=5)
            try:
                detail = ContentService(db).append(
                    workspace_id, content_id, user_id, body, 1
                )
                return "created", detail[1].body
            except RevisionConflict as conflict:
                return "conflict", conflict.current_revision

    try:
        with ThreadPoolExecutor(max_workers=2) as executor:
            results = list(executor.map(append, ["writer one", "writer two"]))
        assert {result[0] for result in results} == {"created", "conflict"}
        with session_factory() as db:
            rows = (
                db.query(CanonicalContentRevision)
                .filter(CanonicalContentRevision.content_id == content_id)
                .order_by(CanonicalContentRevision.revision_number)
                .all()
            )
            assert [row.revision_number for row in rows] == [1, 2]
            assert rows[0].id == revision_id
            assert rows[0].body == "revision one"
            assert rows[1].body in {"writer one", "writer two"}
    finally:
        _cleanup(session_factory, user_id, organization_id)
