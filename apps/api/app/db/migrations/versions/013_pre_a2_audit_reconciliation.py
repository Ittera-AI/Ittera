"""Reconcile pre-A2 schema invariants and legacy ORM drift.

Revision ID: 013_pre_a2_reconciliation
Revises: 012_canonical_content
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "013_pre_a2_reconciliation"
down_revision: Union[str, None] = "012_canonical_content"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_RENDERING_V1_CHECK = (
    "(channel = 'x' AND character_count BETWEEN 1 AND 280) OR "
    "(channel = 'linkedin' AND character_count BETWEEN 1 AND 3000)"
)


def upgrade() -> None:
    op.add_column("content_drafts", sa.Column("platform_media", sa.JSON(), nullable=True))
    op.add_column("content_plans", sa.Column("updated_at", sa.DateTime(), nullable=True))

    mismatch_count = op.get_bind().execute(
        sa.text(
            "SELECT count(*) FROM canonical_content_revisions "
            "WHERE body_character_count <> char_length(body)"
        )
    ).scalar_one()
    if mismatch_count:
        raise RuntimeError(
            f"canonical_revision_body_count_mismatch count={mismatch_count}"
        )

    op.create_check_constraint(
        "ck_canonical_revisions_body_count_matches",
        "canonical_content_revisions",
        "body_character_count = char_length(body)",
    )
    op.drop_constraint(
        "ck_canonical_renderings_character_count",
        "canonical_content_renderings",
        type_="check",
    )
    op.create_check_constraint(
        "ck_canonical_renderings_character_count",
        "canonical_content_renderings",
        "character_count >= 1",
    )
    op.execute(
        """
        CREATE FUNCTION reject_canonical_content_revision_update()
        RETURNS trigger
        LANGUAGE plpgsql
        AS $$
        BEGIN
            RAISE EXCEPTION USING
                ERRCODE = '55000',
                MESSAGE = 'canonical_content_revisions are immutable';
        END;
        $$
        """
    )
    op.execute(
        """
        CREATE TRIGGER trg_canonical_content_revisions_no_update
        BEFORE UPDATE ON canonical_content_revisions
        FOR EACH ROW
        EXECUTE FUNCTION reject_canonical_content_revision_update()
        """
    )


def downgrade() -> None:
    op.execute(
        "DROP TRIGGER trg_canonical_content_revisions_no_update "
        "ON canonical_content_revisions"
    )
    op.execute("DROP FUNCTION reject_canonical_content_revision_update()")
    op.drop_constraint(
        "ck_canonical_revisions_body_count_matches",
        "canonical_content_revisions",
        type_="check",
    )
    op.drop_constraint(
        "ck_canonical_renderings_character_count",
        "canonical_content_renderings",
        type_="check",
    )
    op.create_check_constraint(
        "ck_canonical_renderings_character_count",
        "canonical_content_renderings",
        _RENDERING_V1_CHECK,
    )
    op.drop_column("content_plans", "updated_at")
    op.drop_column("content_drafts", "platform_media")
