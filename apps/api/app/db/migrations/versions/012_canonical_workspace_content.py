"""Add canonical workspace Content, immutable revisions, and renderings.

Revision ID: 012_canonical_content
Revises: 011_idempotency_reconnect
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "012_canonical_content"
down_revision: Union[str, None] = "011_idempotency_reconnect"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "canonical_contents",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("workspace_id", sa.String(), nullable=False),
        sa.Column("current_revision_number", sa.Integer(), nullable=False),
        sa.Column("created_by_user_id", sa.String(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "current_revision_number >= 1",
            name="ck_canonical_contents_current_revision_positive",
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"], ["workspaces.id"], ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["created_by_user_id"], ["users.id"], ondelete="RESTRICT"
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "id", "workspace_id", name="uq_canonical_contents_id_workspace"
        ),
    )
    op.create_index(
        "ix_canonical_contents_workspace_id",
        "canonical_contents",
        ["workspace_id"],
    )
    op.create_index(
        "ix_canonical_contents_workspace_created_id",
        "canonical_contents",
        ["workspace_id", "created_at", "id"],
    )

    op.create_table(
        "canonical_content_revisions",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("workspace_id", sa.String(), nullable=False),
        sa.Column("content_id", sa.String(), nullable=False),
        sa.Column("revision_number", sa.Integer(), nullable=False),
        sa.Column("base_revision_number", sa.Integer(), nullable=True),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("body_character_count", sa.Integer(), nullable=False),
        sa.Column("created_by_user_id", sa.String(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "revision_number >= 1", name="ck_canonical_revisions_number_positive"
        ),
        sa.CheckConstraint(
            "(revision_number = 1 AND base_revision_number IS NULL) OR "
            "(revision_number > 1 AND base_revision_number IS NOT NULL AND "
            "base_revision_number = revision_number - 1)",
            name="ck_canonical_revisions_lineage",
        ),
        sa.CheckConstraint(
            "body_character_count BETWEEN 1 AND 10000",
            name="ck_canonical_revisions_body_count",
        ),
        sa.ForeignKeyConstraint(
            ["content_id", "workspace_id"],
            ["canonical_contents.id", "canonical_contents.workspace_id"],
            ondelete="CASCADE",
            name="fk_canonical_revisions_content_workspace",
        ),
        sa.ForeignKeyConstraint(
            ["created_by_user_id"], ["users.id"], ondelete="RESTRICT"
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "content_id",
            "revision_number",
            name="uq_canonical_revisions_content_number",
        ),
        sa.UniqueConstraint(
            "content_id",
            "workspace_id",
            "revision_number",
            name="uq_canonical_revisions_content_workspace_number",
        ),
    )
    op.create_index(
        "ix_canonical_revisions_workspace_content_number",
        "canonical_content_revisions",
        ["workspace_id", "content_id", sa.text("revision_number DESC")],
    )

    op.create_table(
        "canonical_content_renderings",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("workspace_id", sa.String(), nullable=False),
        sa.Column("content_id", sa.String(), nullable=False),
        sa.Column("revision_number", sa.Integer(), nullable=False),
        sa.Column("channel", sa.String(length=20), nullable=False),
        sa.Column("renderer_version", sa.String(length=100), nullable=False),
        sa.Column("rendered_text", sa.Text(), nullable=False),
        sa.Column("character_count", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "channel IN ('x', 'linkedin')",
            name="ck_canonical_renderings_channel",
        ),
        sa.CheckConstraint(
            "(channel = 'x' AND character_count BETWEEN 1 AND 280) OR "
            "(channel = 'linkedin' AND character_count BETWEEN 1 AND 3000)",
            name="ck_canonical_renderings_character_count",
        ),
        sa.ForeignKeyConstraint(
            ["content_id", "workspace_id", "revision_number"],
            [
                "canonical_content_revisions.content_id",
                "canonical_content_revisions.workspace_id",
                "canonical_content_revisions.revision_number",
            ],
            ondelete="CASCADE",
            name="fk_canonical_renderings_exact_revision",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "content_id",
            "revision_number",
            "channel",
            "renderer_version",
            name="uq_canonical_renderings_identity",
        ),
    )
    op.create_index(
        "ix_canonical_renderings_workspace_content_number",
        "canonical_content_renderings",
        ["workspace_id", "content_id", "revision_number"],
    )


def downgrade() -> None:
    op.drop_index(
        "ix_canonical_renderings_workspace_content_number",
        table_name="canonical_content_renderings",
    )
    op.drop_table("canonical_content_renderings")
    op.drop_index(
        "ix_canonical_revisions_workspace_content_number",
        table_name="canonical_content_revisions",
    )
    op.drop_table("canonical_content_revisions")
    op.drop_index(
        "ix_canonical_contents_workspace_created_id",
        table_name="canonical_contents",
    )
    op.drop_index(
        "ix_canonical_contents_workspace_id", table_name="canonical_contents"
    )
    op.drop_table("canonical_contents")
