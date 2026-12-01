"""Transactional application service for canonical workspace Content."""

import logging
import uuid
from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db.datetime_helpers import utc_now

from .domain import (
    Channel,
    RENDERER_VERSIONS,
    RenderingComputationError,
    normalize_body,
    render_body,
)
from .persistence import (
    CanonicalContent,
    CanonicalContentRendering,
    CanonicalContentRevision,
    ContentRepository,
)

logger = logging.getLogger(__name__)


class ContentNotFound(Exception):
    pass


@dataclass(frozen=True)
class RevisionConflict(Exception):
    expected_revision: int
    current_revision: int


@dataclass(frozen=True)
class AppendedContentState:
    id: str
    workspace_id: str
    current_revision_number: int
    created_at: datetime
    updated_at: datetime


@dataclass(frozen=True)
class AppendedRevisionState:
    id: str
    workspace_id: str
    content_id: str
    revision_number: int
    base_revision_number: int
    body: str
    body_character_count: int
    created_by_user_id: str
    created_at: datetime


REVISION_CONFLICT_CONSTRAINTS = {
    "uq_canonical_revisions_content_number",
    "uq_canonical_revisions_content_workspace_number",
}


class ContentService:
    def __init__(self, session: Session) -> None:
        self.session = session
        self.repository = ContentRepository(session)

    def create(
        self, workspace_id: str, actor_user_id: str, body: str
    ) -> tuple[CanonicalContent, CanonicalContentRevision]:
        normalized = normalize_body(body)
        now = utc_now()
        content = CanonicalContent(
            id=str(uuid.uuid4()),
            workspace_id=workspace_id,
            current_revision_number=1,
            created_by_user_id=actor_user_id,
            created_at=now,
            updated_at=now,
        )
        revision = CanonicalContentRevision(
            id=str(uuid.uuid4()),
            workspace_id=workspace_id,
            content_id=content.id,
            revision_number=1,
            base_revision_number=None,
            body=normalized,
            body_character_count=len(normalized),
            created_by_user_id=actor_user_id,
            created_at=now,
        )
        try:
            self.repository.add_content(content)
            self.repository.add_revision(revision)
            self.session.commit()
        except Exception:
            self.session.rollback()
            raise
        self.session.refresh(content)
        self.session.refresh(revision)
        return content, revision

    def list(self, workspace_id: str, limit: int, offset: int):
        return self.repository.list_contents(workspace_id, limit, offset)

    def read(
        self, workspace_id: str, content_id: str
    ) -> tuple[CanonicalContent, CanonicalContentRevision]:
        detail = self.repository.get_current_detail(workspace_id, content_id)
        if detail is None:
            raise ContentNotFound
        return detail

    def history(self, workspace_id: str, content_id: str, limit: int, offset: int):
        if self.repository.get_content(workspace_id, content_id) is None:
            raise ContentNotFound
        return self.repository.list_revisions(workspace_id, content_id, limit, offset)

    def read_revision(
        self, workspace_id: str, content_id: str, revision_number: int
    ) -> CanonicalContentRevision:
        revision = self.repository.get_revision(
            workspace_id, content_id, revision_number
        )
        if revision is None:
            raise ContentNotFound
        return revision

    def append(
        self,
        workspace_id: str,
        content_id: str,
        actor_user_id: str,
        body: str,
        expected_revision: int,
    ) -> tuple[AppendedContentState, AppendedRevisionState]:
        normalized = normalize_body(body)
        now = utc_now()
        next_revision = expected_revision + 1
        revision_id = str(uuid.uuid4())
        try:
            aggregate = self.session.execute(
                update(CanonicalContent)
                .where(
                    CanonicalContent.id == content_id,
                    CanonicalContent.workspace_id == workspace_id,
                    CanonicalContent.current_revision_number == expected_revision,
                )
                .values(current_revision_number=next_revision, updated_at=now)
                .returning(
                    CanonicalContent.id,
                    CanonicalContent.workspace_id,
                    CanonicalContent.current_revision_number,
                    CanonicalContent.created_at,
                    CanonicalContent.updated_at,
                )
            ).mappings().first()
            if aggregate is None:
                content = self.repository.get_content(workspace_id, content_id)
                if content is None:
                    self.session.rollback()
                    raise ContentNotFound
                current = content.current_revision_number
                self.session.rollback()
                raise RevisionConflict(expected_revision, current)

            revision = CanonicalContentRevision(
                id=revision_id,
                workspace_id=workspace_id,
                content_id=content_id,
                revision_number=next_revision,
                base_revision_number=expected_revision,
                body=normalized,
                body_character_count=len(normalized),
                created_by_user_id=actor_user_id,
                created_at=now,
            )
            self.repository.add_revision(revision)
            self.session.flush()
            result = (
                AppendedContentState(
                    id=aggregate["id"],
                    workspace_id=aggregate["workspace_id"],
                    current_revision_number=aggregate["current_revision_number"],
                    created_at=aggregate["created_at"],
                    updated_at=aggregate["updated_at"],
                ),
                AppendedRevisionState(
                    id=revision_id,
                    workspace_id=workspace_id,
                    content_id=content_id,
                    revision_number=next_revision,
                    base_revision_number=expected_revision,
                    body=normalized,
                    body_character_count=len(normalized),
                    created_by_user_id=actor_user_id,
                    created_at=now,
                ),
            )
            self.session.commit()
            return result
        except RevisionConflict:
            raise
        except ContentNotFound:
            raise
        except IntegrityError as error:
            self.session.rollback()
            constraint_name = getattr(getattr(error.orig, "diag", None), "constraint_name", None)
            if constraint_name not in REVISION_CONFLICT_CONSTRAINTS:
                logger.error(
                    "Canonical Content append integrity failure",
                    extra={
                        "workspace_id": workspace_id,
                        "content_id": content_id,
                        "constraint_name": constraint_name,
                        "exception_class": type(error.orig).__name__,
                    },
                )
                raise
            current_content = self.repository.get_content(workspace_id, content_id)
            if current_content is None:
                raise ContentNotFound from None
            raise RevisionConflict(
                expected_revision, current_content.current_revision_number
            ) from None
        except Exception:
            self.session.rollback()
            raise

    def render(
        self,
        workspace_id: str,
        content_id: str,
        revision_number: int,
        channel: Channel,
    ) -> CanonicalContentRendering:
        revision = self.read_revision(workspace_id, content_id, revision_number)
        version = RENDERER_VERSIONS[channel]
        existing = self.repository.get_rendering(
            workspace_id, content_id, revision_number, channel, version
        )
        if existing is not None:
            return existing

        try:
            rendered = render_body(revision.body, channel)
        except RenderingComputationError:
            logger.warning(
                "Canonical Content rendering calculation failed",
                extra={
                    "workspace_id": workspace_id,
                    "content_id": content_id,
                    "revision_number": revision_number,
                    "channel": channel,
                    "renderer_version": version,
                },
            )
            raise
        row = CanonicalContentRendering(
            id=str(uuid.uuid4()),
            workspace_id=workspace_id,
            content_id=content_id,
            revision_number=revision_number,
            channel=channel,
            renderer_version=rendered.renderer_version,
            rendered_text=rendered.rendered_text,
            character_count=rendered.character_count,
            created_at=utc_now(),
        )
        try:
            self.repository.add_rendering(row)
            self.session.commit()
        except IntegrityError:
            self.session.rollback()
            winner = self.repository.get_rendering(
                workspace_id, content_id, revision_number, channel, version
            )
            if winner is None:
                raise
            logger.debug(
                "Canonical Content rendering insert reconciled",
                extra={
                    "workspace_id": workspace_id,
                    "content_id": content_id,
                    "revision_number": revision_number,
                    "channel": channel,
                },
            )
            return winner
        except Exception:
            self.session.rollback()
            raise
        self.session.refresh(row)
        return row

    def snapshot(
        self,
        workspace_id: str,
        content_id: str,
        revision_number: int,
        channel: Channel,
    ) -> tuple[CanonicalContentRevision, CanonicalContentRendering]:
        snapshot = self.repository.get_snapshot(
            workspace_id,
            content_id,
            revision_number,
            channel,
            RENDERER_VERSIONS[channel],
        )
        if snapshot is None:
            raise ContentNotFound
        _, revision, rendering = snapshot
        return revision, rendering
