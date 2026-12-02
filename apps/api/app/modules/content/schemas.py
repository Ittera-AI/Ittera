"""Strict, versioned canonical Content API contracts."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from .domain import Channel


class StrictContract(BaseModel):
    model_config = ConfigDict(extra="forbid", from_attributes=True)


class CreateContentRequest(StrictContract):
    body: str


class AppendContentRevisionRequest(StrictContract):
    body: str
    expected_revision: int = Field(ge=1)


class ContentSummaryV1(StrictContract):
    schema_version: Literal["content-summary.v1"] = "content-summary.v1"
    id: str
    workspace_id: str
    current_revision_number: int
    current_body_excerpt: str
    created_at: datetime
    updated_at: datetime


class ContentV1(StrictContract):
    schema_version: Literal["content.v1"] = "content.v1"
    id: str
    workspace_id: str
    current_revision_number: int
    created_at: datetime
    updated_at: datetime


class ContentRevisionV1(StrictContract):
    schema_version: Literal["content-revision.v1"] = "content-revision.v1"
    id: str
    workspace_id: str
    content_id: str
    revision_number: int
    base_revision_number: int | None
    body: str
    body_character_count: int
    created_at: datetime


class ContentDetailV1(StrictContract):
    schema_version: Literal["content-detail.v1"] = "content-detail.v1"
    content: ContentV1
    revision: ContentRevisionV1


class ContentListV1(StrictContract):
    schema_version: Literal["content-list.v1"] = "content-list.v1"
    items: list[ContentSummaryV1]
    total: int
    limit: int
    offset: int


class ContentRevisionListV1(StrictContract):
    schema_version: Literal["content-revision-list.v1"] = "content-revision-list.v1"
    items: list[ContentRevisionV1]
    total: int
    limit: int
    offset: int


class ChannelRenderingV1(StrictContract):
    schema_version: Literal["channel-rendering.v1"] = "channel-rendering.v1"
    id: str
    workspace_id: str
    content_id: str
    revision_number: int
    channel: Channel
    renderer_version: str
    rendered_text: str
    character_count: int
    created_at: datetime


class ContentSnapshotV1(StrictContract):
    schema_version: Literal["content-snapshot.v1"]
    workspace_id: str
    content_id: str
    revision_id: str
    revision_number: int
    revision_body: str
    revision_created_at: datetime
    channel: Channel
    rendering_id: str
    renderer_version: str
    rendered_text: str
    rendering_character_count: int
    rendering_created_at: datetime


class RevisionConflictErrorV1(StrictContract):
    code: Literal["revision_conflict"] = "revision_conflict"
    message: str
    correlation_id: str | None = None
    expected_revision: int
    current_revision: int


class RevisionConflictResponseV1(StrictContract):
    error: RevisionConflictErrorV1


class ChannelRenderingErrorV1(StrictContract):
    code: Literal["channel_limit_exceeded"] = "channel_limit_exceeded"
    message: str
    correlation_id: str | None = None
    channel: Channel
    renderer_version: str
    limit: int
    actual: int


class ChannelRenderingErrorResponseV1(StrictContract):
    error: ChannelRenderingErrorV1
