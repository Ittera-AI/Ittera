"""SQLAlchemy persistence for canonical workspace Content."""

import uuid

from sqlalchemy import (
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Session

from app.db.base import Base
from app.db.datetime_helpers import utc_now

from .domain import Channel


class CanonicalContent(Base):
    __tablename__ = "canonical_contents"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    workspace_id = Column(
        String,
        ForeignKey("workspaces.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    current_revision_number = Column(Integer, nullable=False)
    created_by_user_id = Column(
        String,
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)

    __table_args__ = (
        CheckConstraint(
            "current_revision_number >= 1",
            name="ck_canonical_contents_current_revision_positive",
        ),
        UniqueConstraint(
            "id", "workspace_id", name="uq_canonical_contents_id_workspace"
        ),
        Index(
            "ix_canonical_contents_workspace_created_id",
            "workspace_id",
            "created_at",
            "id",
        ),
    )


class CanonicalContentRevision(Base):
    __tablename__ = "canonical_content_revisions"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    workspace_id = Column(String, nullable=False)
    content_id = Column(String, nullable=False)
    revision_number = Column(Integer, nullable=False)
    base_revision_number = Column(Integer, nullable=True)
    body = Column(Text, nullable=False)
    body_character_count = Column(Integer, nullable=False)
    created_by_user_id = Column(
        String,
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)

    __table_args__ = (
        ForeignKeyConstraint(
            ["content_id", "workspace_id"],
            ["canonical_contents.id", "canonical_contents.workspace_id"],
            ondelete="CASCADE",
            name="fk_canonical_revisions_content_workspace",
        ),
        CheckConstraint(
            "revision_number >= 1",
            name="ck_canonical_revisions_number_positive",
        ),
        CheckConstraint(
            "(revision_number = 1 AND base_revision_number IS NULL) OR "
            "(revision_number > 1 AND base_revision_number IS NOT NULL AND "
            "base_revision_number = revision_number - 1)",
            name="ck_canonical_revisions_lineage",
        ),
        CheckConstraint(
            "body_character_count BETWEEN 1 AND 10000",
            name="ck_canonical_revisions_body_count",
        ),
        CheckConstraint(
            "body_character_count = char_length(body)",
            name="ck_canonical_revisions_body_count_matches",
        ).ddl_if(dialect="postgresql"),
        UniqueConstraint(
            "content_id",
            "revision_number",
            name="uq_canonical_revisions_content_number",
        ),
        UniqueConstraint(
            "content_id",
            "workspace_id",
            "revision_number",
            name="uq_canonical_revisions_content_workspace_number",
        ),
        Index(
            "ix_canonical_revisions_workspace_content_number",
            "workspace_id",
            "content_id",
            revision_number.desc(),
        ),
    )


class CanonicalContentRendering(Base):
    __tablename__ = "canonical_content_renderings"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    workspace_id = Column(String, nullable=False)
    content_id = Column(String, nullable=False)
    revision_number = Column(Integer, nullable=False)
    channel = Column(String(20), nullable=False)
    renderer_version = Column(String(100), nullable=False)
    rendered_text = Column(Text, nullable=False)
    character_count = Column(Integer, nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)

    __table_args__ = (
        ForeignKeyConstraint(
            ["content_id", "workspace_id", "revision_number"],
            [
                "canonical_content_revisions.content_id",
                "canonical_content_revisions.workspace_id",
                "canonical_content_revisions.revision_number",
            ],
            ondelete="CASCADE",
            name="fk_canonical_renderings_exact_revision",
        ),
        CheckConstraint(
            "channel IN ('x', 'linkedin')",
            name="ck_canonical_renderings_channel",
        ),
        CheckConstraint(
            "character_count >= 1",
            name="ck_canonical_renderings_character_count",
        ),
        UniqueConstraint(
            "content_id",
            "revision_number",
            "channel",
            "renderer_version",
            name="uq_canonical_renderings_identity",
        ),
        Index(
            "ix_canonical_renderings_workspace_content_number",
            "workspace_id",
            "content_id",
            "revision_number",
        ),
    )


class ContentRepository:
    """Workspace-filtered reads and append-only inserts; never commits."""

    def __init__(self, session: Session) -> None:
        self.session = session

    def add_content(self, content: CanonicalContent) -> None:
        self.session.add(content)

    def add_revision(self, revision: CanonicalContentRevision) -> None:
        self.session.add(revision)

    def add_rendering(self, rendering: CanonicalContentRendering) -> None:
        self.session.add(rendering)

    def get_content(
        self, workspace_id: str, content_id: str
    ) -> CanonicalContent | None:
        return (
            self.session.query(CanonicalContent)
            .filter(
                CanonicalContent.workspace_id == workspace_id,
                CanonicalContent.id == content_id,
            )
            .first()
        )

    def get_revision(
        self, workspace_id: str, content_id: str, revision_number: int
    ) -> CanonicalContentRevision | None:
        return (
            self.session.query(CanonicalContentRevision)
            .filter(
                CanonicalContentRevision.workspace_id == workspace_id,
                CanonicalContentRevision.content_id == content_id,
                CanonicalContentRevision.revision_number == revision_number,
            )
            .first()
        )

    def get_current_detail(
        self, workspace_id: str, content_id: str
    ) -> tuple[CanonicalContent, CanonicalContentRevision] | None:
        row = (
            self.session.query(CanonicalContent, CanonicalContentRevision)
            .join(
                CanonicalContentRevision,
                (CanonicalContentRevision.content_id == CanonicalContent.id)
                & (CanonicalContentRevision.workspace_id == CanonicalContent.workspace_id)
                & (
                    CanonicalContentRevision.revision_number
                    == CanonicalContent.current_revision_number
                ),
            )
            .filter(
                CanonicalContent.workspace_id == workspace_id,
                CanonicalContent.id == content_id,
            )
            .first()
        )
        return row

    def list_contents(
        self, workspace_id: str, limit: int, offset: int
    ) -> tuple[list[tuple[CanonicalContent, CanonicalContentRevision]], int]:
        base = (
            self.session.query(CanonicalContent, CanonicalContentRevision)
            .join(
                CanonicalContentRevision,
                (CanonicalContentRevision.content_id == CanonicalContent.id)
                & (CanonicalContentRevision.workspace_id == CanonicalContent.workspace_id)
                & (
                    CanonicalContentRevision.revision_number
                    == CanonicalContent.current_revision_number
                ),
            )
            .filter(CanonicalContent.workspace_id == workspace_id)
        )
        total = (
            self.session.query(func.count(CanonicalContent.id))
            .filter(CanonicalContent.workspace_id == workspace_id)
            .scalar()
            or 0
        )
        rows = (
            base.order_by(CanonicalContent.created_at.desc(), CanonicalContent.id.desc())
            .offset(offset)
            .limit(limit)
            .all()
        )
        return rows, int(total)

    def list_revisions(
        self, workspace_id: str, content_id: str, limit: int, offset: int
    ) -> tuple[list[CanonicalContentRevision], int]:
        query = self.session.query(CanonicalContentRevision).filter(
            CanonicalContentRevision.workspace_id == workspace_id,
            CanonicalContentRevision.content_id == content_id,
        )
        total = query.count()
        rows = (
            query.order_by(CanonicalContentRevision.revision_number.desc())
            .offset(offset)
            .limit(limit)
            .all()
        )
        return rows, total

    def get_rendering(
        self,
        workspace_id: str,
        content_id: str,
        revision_number: int,
        channel: Channel,
        renderer_version: str,
    ) -> CanonicalContentRendering | None:
        return (
            self.session.query(CanonicalContentRendering)
            .filter(
                CanonicalContentRendering.workspace_id == workspace_id,
                CanonicalContentRendering.content_id == content_id,
                CanonicalContentRendering.revision_number == revision_number,
                CanonicalContentRendering.channel == channel,
                CanonicalContentRendering.renderer_version == renderer_version,
            )
            .first()
        )

    def get_snapshot(
        self,
        workspace_id: str,
        content_id: str,
        revision_number: int,
        channel: Channel,
        renderer_version: str,
    ) -> tuple[
        CanonicalContent,
        CanonicalContentRevision,
        CanonicalContentRendering,
    ] | None:
        return (
            self.session.query(
                CanonicalContent,
                CanonicalContentRevision,
                CanonicalContentRendering,
            )
            .join(
                CanonicalContentRevision,
                (CanonicalContentRevision.content_id == CanonicalContent.id)
                & (CanonicalContentRevision.workspace_id == CanonicalContent.workspace_id),
            )
            .join(
                CanonicalContentRendering,
                (
                    CanonicalContentRendering.content_id
                    == CanonicalContentRevision.content_id
                )
                & (
                    CanonicalContentRendering.workspace_id
                    == CanonicalContentRevision.workspace_id
                )
                & (
                    CanonicalContentRendering.revision_number
                    == CanonicalContentRevision.revision_number
                ),
            )
            .filter(
                CanonicalContent.workspace_id == workspace_id,
                CanonicalContent.id == content_id,
                CanonicalContentRevision.revision_number == revision_number,
                CanonicalContentRendering.channel == channel,
                CanonicalContentRendering.renderer_version == renderer_version,
            )
            .first()
        )
