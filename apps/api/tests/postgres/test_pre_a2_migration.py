"""Transactional PostgreSQL proof for migration 013."""

import os
import re
import uuid
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.exc import DBAPIError, IntegrityError
from sqlalchemy.pool import NullPool

_API_ROOT = Path(__file__).resolve().parents[2]
_HEAD = "013_pre_a2_reconciliation"
_PARENT = "012_canonical_content"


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


def _config(database_url: str) -> Config:
    config = Config(str(_API_ROOT / "alembic.ini"))
    config.set_main_option(
        "script_location", str(_API_ROOT / "app" / "db" / "migrations")
    )
    config.set_main_option("sqlalchemy.url", database_url)
    return config


def _migrate(database_url: str, revision: str) -> None:
    command.upgrade(_config(database_url), revision)


def _downgrade(database_url: str, revision: str) -> None:
    command.downgrade(_config(database_url), revision)


def _head(engine) -> str:
    with engine.connect() as connection:
        return connection.execute(text("SELECT version_num FROM alembic_version")).scalar_one()


def _constraint(engine, table: str, name: str) -> str | None:
    with engine.connect() as connection:
        return connection.execute(
            text(
                "SELECT pg_get_constraintdef(oid) FROM pg_constraint "
                "WHERE conrelid = CAST(:table AS regclass) AND conname = :name"
            ),
            {"table": table, "name": name},
        ).scalar_one_or_none()


def _function_exists(engine) -> bool:
    with engine.connect() as connection:
        return bool(
            connection.execute(
                text(
                    "SELECT EXISTS (SELECT 1 FROM pg_proc "
                    "WHERE proname = 'reject_canonical_content_revision_update')"
                )
            ).scalar_one()
        )


def _trigger_exists(engine) -> bool:
    with engine.connect() as connection:
        return bool(
            connection.execute(
                text(
                    "SELECT EXISTS (SELECT 1 FROM pg_trigger "
                    "WHERE tgname = 'trg_canonical_content_revisions_no_update' "
                    "AND NOT tgisinternal)"
                )
            ).scalar_one()
        )


def _seed_012(engine) -> dict[str, str]:
    suffix = uuid.uuid4().hex
    ids = {
        "user": f"pre-a2-user-{suffix}",
        "org": f"pre-a2-org-{suffix}",
        "workspace": f"pre-a2-workspace-{suffix}",
        "content": f"pre-a2-content-{suffix}",
        "revision": f"pre-a2-revision-{suffix}",
        "rendering": f"pre-a2-rendering-{suffix}",
        "draft": f"pre-a2-draft-{suffix}",
        "plan": f"pre-a2-plan-{suffix}",
    }
    with engine.begin() as connection:
        connection.execute(
            text(
                "INSERT INTO users "
                "(id, email, hashed_password, name, primary_platform, "
                "onboarding_complete, storage_preferences, auto_post_enabled) "
                "VALUES (:id, :email, 'unused', 'Pre A2', 'linkedin', false, "
                "CAST(:storage AS json), false)"
            ),
            {
                "id": ids["user"],
                "email": f"{suffix}@example.com",
                "storage": '{"default":"local"}',
            },
        )
        connection.execute(
            text(
                "INSERT INTO organizations "
                "(id, name, slug, plan_type, billing_status, settings, white_label_settings) "
                "VALUES (:id, 'Pre A2', :slug, 'agency', 'active', "
                "CAST('{}' AS json), CAST('{}' AS json))"
            ),
            {"id": ids["org"], "slug": f"pre-a2-{suffix}"},
        )
        connection.execute(
            text(
                "INSERT INTO workspaces "
                "(id, organization_id, name, slug, settings, is_active) "
                "VALUES (:id, :org, 'Pre A2', :slug, CAST('{}' AS json), true)"
            ),
            {
                "id": ids["workspace"],
                "org": ids["org"],
                "slug": f"pre-a2-{suffix}",
            },
        )
        connection.execute(
            text(
                "INSERT INTO content_drafts "
                "(id, user_id, workspace_id, platform, content, repurposed_versions, "
                "generation_model, status, review_status, auto_post_enabled_snapshot, "
                "persona_fit_notes) VALUES "
                "(:id, :user, :workspace, 'linkedin', 'legacy draft', CAST('{}' AS json), "
                "'test-model', 'draft', 'draft', false, CAST('[]' AS json))"
            ),
            {
                "id": ids["draft"],
                "user": ids["user"],
                "workspace": ids["workspace"],
            },
        )
        connection.execute(
            text(
                "INSERT INTO content_plans "
                "(id, user_id, workspace_id, niche, platforms, slots) VALUES "
                "(:id, :user, :workspace, 'testing', CAST('[]' AS json), CAST('[]' AS json))"
            ),
            {
                "id": ids["plan"],
                "user": ids["user"],
                "workspace": ids["workspace"],
            },
        )
        connection.execute(
            text(
                "INSERT INTO canonical_contents "
                "(id, workspace_id, current_revision_number, created_by_user_id, "
                "created_at, updated_at) VALUES (:id, :workspace, 1, :user, now(), now())"
            ),
            {
                "id": ids["content"],
                "workspace": ids["workspace"],
                "user": ids["user"],
            },
        )
        connection.execute(
            text(
                "INSERT INTO canonical_content_revisions "
                "(id, workspace_id, content_id, revision_number, base_revision_number, "
                "body, body_character_count, created_by_user_id, created_at) VALUES "
                "(:id, :workspace, :content, 1, NULL, :body, 4, :user, now())"
            ),
            {
                "id": ids["revision"],
                "workspace": ids["workspace"],
                "content": ids["content"],
                "body": "é漢🙂",
                "user": ids["user"],
            },
        )
        connection.execute(
            text(
                "INSERT INTO canonical_content_renderings "
                "(id, workspace_id, content_id, revision_number, channel, renderer_version, "
                "rendered_text, character_count, created_at) VALUES "
                "(:id, :workspace, :content, 1, 'x', 'x-plain-text.v1', "
                "'legacy rendering', 16, now())"
            ),
            {
                "id": ids["rendering"],
                "workspace": ids["workspace"],
                "content": ids["content"],
            },
        )
    return ids


def _revision_snapshot(engine, revision_id: str):
    with engine.connect() as connection:
        return connection.execute(
            text(
                "SELECT id, workspace_id, content_id, revision_number, "
                "base_revision_number, body, body_character_count, "
                "created_by_user_id, created_at, convert_to(body, 'UTF8') AS body_bytes "
                "FROM canonical_content_revisions WHERE id = :id"
            ),
            {"id": revision_id},
        ).one()


def _cleanup(engine, ids: dict[str, str]) -> None:
    with engine.begin() as connection:
        connection.execute(
            text("DELETE FROM content_plans WHERE id = :id"), {"id": ids["plan"]}
        )
        connection.execute(
            text("DELETE FROM content_drafts WHERE id = :id"), {"id": ids["draft"]}
        )
        connection.execute(
            text("DELETE FROM organizations WHERE id = :id"), {"id": ids["org"]}
        )
        connection.execute(
            text("DELETE FROM users WHERE id = :id"), {"id": ids["user"]}
        )


def test_013_mismatch_abort_and_repaired_cycle(postgres_engine, capsys) -> None:
    database_url = str(postgres_engine.url)
    _downgrade(database_url, _PARENT)
    assert _head(postgres_engine) == _PARENT
    ids = _seed_012(postgres_engine)
    original_revision = _revision_snapshot(postgres_engine, ids["revision"])
    original_rendering_check = _constraint(
        postgres_engine,
        "canonical_content_renderings",
        "ck_canonical_renderings_character_count",
    )
    assert original_rendering_check is not None

    try:
        with pytest.raises(RuntimeError) as error:
            _migrate(database_url, _HEAD)
        captured = capsys.readouterr()
        public_error = f"{error.value}\n{captured.out}\n{captured.err}"
        assert "canonical_revision_body_count_mismatch count=1" in public_error
        for secret in (
            ids["revision"],
            ids["workspace"],
            ids["content"],
            "é漢🙂",
        ):
            assert secret not in public_error
        assert re.search(r"body(_character_count)?\s*=", public_error) is None

        assert _head(postgres_engine) == _PARENT
        columns = {
            column["name"]
            for column in inspect(postgres_engine).get_columns("content_drafts")
        }
        assert "platform_media" not in columns
        plan_columns = {
            column["name"]
            for column in inspect(postgres_engine).get_columns("content_plans")
        }
        assert "updated_at" not in plan_columns
        assert (
            _constraint(
                postgres_engine,
                "canonical_content_revisions",
                "ck_canonical_revisions_body_count_matches",
            )
            is None
        )
        assert not _function_exists(postgres_engine)
        assert not _trigger_exists(postgres_engine)
        assert (
            _constraint(
                postgres_engine,
                "canonical_content_renderings",
                "ck_canonical_renderings_character_count",
            )
            == original_rendering_check
        )
        assert _revision_snapshot(postgres_engine, ids["revision"]) == original_revision

        with postgres_engine.begin() as connection:
            connection.execute(
                text(
                    "UPDATE canonical_content_revisions "
                    "SET body_character_count = char_length(body) WHERE id = :id"
                ),
                {"id": ids["revision"]},
            )
        repaired_revision = _revision_snapshot(postgres_engine, ids["revision"])

        _migrate(database_url, _HEAD)
        assert _head(postgres_engine) == _HEAD
        draft_columns = {
            column["name"]: column
            for column in inspect(postgres_engine).get_columns("content_drafts")
        }
        plan_columns = {
            column["name"]: column
            for column in inspect(postgres_engine).get_columns("content_plans")
        }
        assert draft_columns["platform_media"]["nullable"] is True
        assert plan_columns["updated_at"]["nullable"] is True
        assert (
            _constraint(
                postgres_engine,
                "canonical_content_revisions",
                "ck_canonical_revisions_body_count_matches",
            )
            is not None
        )
        rendering_check = _constraint(
            postgres_engine,
            "canonical_content_renderings",
            "ck_canonical_renderings_character_count",
        )
        assert rendering_check is not None
        assert "character_count >= 1" in rendering_check
        assert "280" not in rendering_check and "3000" not in rendering_check
        assert _function_exists(postgres_engine)
        assert _trigger_exists(postgres_engine)

        with postgres_engine.connect() as connection:
            with pytest.raises(DBAPIError, match="canonical_content_revisions are immutable"):
                connection.execute(
                    text(
                        "UPDATE canonical_content_revisions SET body = body WHERE id = :id"
                    ),
                    {"id": ids["revision"]},
                )
            connection.rollback()
            with pytest.raises(IntegrityError):
                connection.execute(
                    text(
                        "INSERT INTO canonical_content_revisions "
                        "(id, workspace_id, content_id, revision_number, "
                        "base_revision_number, body, body_character_count, "
                        "created_by_user_id, created_at) VALUES "
                        "(:id, :workspace, :content, 2, 1, 'two', 4, :user, now())"
                    ),
                    {
                        "id": f"bad-{uuid.uuid4().hex}",
                        "workspace": ids["workspace"],
                        "content": ids["content"],
                        "user": ids["user"],
                    },
                )
            connection.rollback()

        weighted_probe = f"weighted-{uuid.uuid4().hex}"
        with postgres_engine.begin() as connection:
            connection.execute(
                text(
                    "INSERT INTO canonical_content_renderings "
                    "(id, workspace_id, content_id, revision_number, channel, "
                    "renderer_version, rendered_text, character_count, created_at) VALUES "
                    "(:id, :workspace, :content, 1, 'x', 'x-weighted-text.v2', "
                    "'weighted probe', 281, now())"
                ),
                {
                    "id": weighted_probe,
                    "workspace": ids["workspace"],
                    "content": ids["content"],
                },
            )
            connection.execute(
                text("DELETE FROM canonical_content_renderings WHERE id = :id"),
                {"id": weighted_probe},
            )

        _downgrade(database_url, _PARENT)
        assert _head(postgres_engine) == _PARENT
        assert not _function_exists(postgres_engine)
        assert not _trigger_exists(postgres_engine)
        assert (
            _constraint(
                postgres_engine,
                "canonical_content_revisions",
                "ck_canonical_revisions_body_count_matches",
            )
            is None
        )
        assert (
            _constraint(
                postgres_engine,
                "canonical_content_renderings",
                "ck_canonical_renderings_character_count",
            )
            == original_rendering_check
        )
        assert _revision_snapshot(postgres_engine, ids["revision"]) == repaired_revision
        with postgres_engine.connect() as connection:
            assert connection.execute(
                text("SELECT content FROM content_drafts WHERE id = :id"),
                {"id": ids["draft"]},
            ).scalar_one() == "legacy draft"
            assert connection.execute(
                text("SELECT niche FROM content_plans WHERE id = :id"),
                {"id": ids["plan"]},
            ).scalar_one() == "testing"

        _migrate(database_url, _HEAD)
        assert _head(postgres_engine) == _HEAD
        assert _function_exists(postgres_engine)
        assert _trigger_exists(postgres_engine)
        assert _revision_snapshot(postgres_engine, ids["revision"]) == repaired_revision
    finally:
        if _head(postgres_engine) == _PARENT:
            with postgres_engine.begin() as connection:
                connection.execute(
                    text(
                        "UPDATE canonical_content_revisions "
                        "SET body_character_count = char_length(body) WHERE id = :id"
                    ),
                    {"id": ids["revision"]},
                )
            _migrate(database_url, _HEAD)
        _cleanup(postgres_engine, ids)
