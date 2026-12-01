"""Workspace-authorized canonical Content HTTP API."""

import logging
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Request
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.core.permissions import Permission
from app.dependencies.auth import get_current_user
from app.dependencies.db import get_db
from app.dependencies.workspace import get_current_workspace
from app.models.organization import Workspace
from app.models.user import User

from .domain import (
    Channel,
    ChannelLimitExceeded,
    InvalidContentBody,
    RenderingComputationError,
)
from .persistence import (
    CanonicalContent,
    CanonicalContentRendering,
    CanonicalContentRevision,
)
from .schemas import (
    AppendContentRevisionRequest,
    ChannelRenderingErrorResponseV1,
    ChannelRenderingV1,
    ContentDetailV1,
    ContentListV1,
    ContentRevisionListV1,
    ContentRevisionV1,
    ContentSnapshotV1,
    ContentSummaryV1,
    ContentV1,
    CreateContentRequest,
    RevisionConflictResponseV1,
)
from .service import ContentNotFound, ContentService, RevisionConflict

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1/workspaces/{workspace_id}/contents", tags=["canonical-content"])

WorkspaceId = Annotated[str, Path(min_length=1, max_length=255)]
ContentId = Annotated[str, Path(min_length=1, max_length=255)]
RevisionNumber = Annotated[int, Path(ge=1)]


def _authorize(
    request: Request,
    workspace_id: str,
    workspace: Workspace | None,
    permission: str,
) -> Workspace:
    state_workspace = getattr(request.state, "workspace", None)
    if (
        workspace is None
        or workspace.id != workspace_id
        or state_workspace is None
        or state_workspace.id != workspace_id
    ):
        raise HTTPException(status_code=400, detail="Workspace context does not match request path")
    permissions = getattr(request.state, "workspace_permissions", set())
    if permission not in permissions:
        raise HTTPException(status_code=403, detail=f"Permission denied: {permission}")
    return workspace


def _content_schema(content: CanonicalContent) -> ContentV1:
    return ContentV1.model_validate(content)


def _revision_schema(revision: CanonicalContentRevision) -> ContentRevisionV1:
    return ContentRevisionV1.model_validate(revision)


def _detail_schema(
    content: CanonicalContent, revision: CanonicalContentRevision
) -> ContentDetailV1:
    return ContentDetailV1(
        content=_content_schema(content), revision=_revision_schema(revision)
    )


def _rendering_schema(row: CanonicalContentRendering) -> ChannelRenderingV1:
    return ChannelRenderingV1.model_validate(row)


def _not_found() -> HTTPException:
    return HTTPException(status_code=404, detail="Canonical content not found")


def _conflict_response(request: Request, conflict: RevisionConflict) -> JSONResponse:
    payload = RevisionConflictResponseV1(
        error={
            "code": "revision_conflict",
            "message": "A newer revision exists; refresh and retry",
            "correlation_id": getattr(request.state, "correlation_id", None),
            "expected_revision": conflict.expected_revision,
            "current_revision": conflict.current_revision,
        }
    )
    return JSONResponse(status_code=409, content=payload.model_dump(mode="json"))


def _limit_response(request: Request, error: ChannelLimitExceeded) -> JSONResponse:
    payload = ChannelRenderingErrorResponseV1(
        error={
            "code": "channel_limit_exceeded",
            "message": str(error),
            "correlation_id": getattr(request.state, "correlation_id", None),
            "channel": error.channel,
            "renderer_version": error.renderer_version,
            "limit": error.limit,
            "actual": error.actual,
        }
    )
    return JSONResponse(status_code=422, content=payload.model_dump(mode="json"))


@router.get("", response_model=ContentListV1)
def list_contents(
    request: Request,
    workspace_id: WorkspaceId,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0, le=10_000)] = 0,
    workspace: Workspace | None = Depends(get_current_workspace),
    db: Session = Depends(get_db),
) -> ContentListV1:
    _authorize(request, workspace_id, workspace, Permission.CONTENT_VIEW)
    rows, total = ContentService(db).list(workspace_id, limit, offset)
    return ContentListV1(
        items=[
            ContentSummaryV1(
                id=content.id,
                workspace_id=content.workspace_id,
                current_revision_number=content.current_revision_number,
                current_body_excerpt=revision.body[:160],
                created_at=content.created_at,
                updated_at=content.updated_at,
            )
            for content, revision in rows
        ],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.post("", response_model=ContentDetailV1, status_code=201)
def create_content(
    payload: CreateContentRequest,
    request: Request,
    workspace_id: WorkspaceId,
    workspace: Workspace | None = Depends(get_current_workspace),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ContentDetailV1:
    _authorize(request, workspace_id, workspace, Permission.CONTENT_CREATE)
    try:
        content, revision = ContentService(db).create(
            workspace_id, current_user.id, payload.body
        )
    except InvalidContentBody as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return _detail_schema(content, revision)


@router.get("/{content_id}", response_model=ContentDetailV1)
def read_content(
    request: Request,
    workspace_id: WorkspaceId,
    content_id: ContentId,
    workspace: Workspace | None = Depends(get_current_workspace),
    db: Session = Depends(get_db),
) -> ContentDetailV1:
    _authorize(request, workspace_id, workspace, Permission.CONTENT_VIEW)
    try:
        return _detail_schema(*ContentService(db).read(workspace_id, content_id))
    except ContentNotFound as exc:
        raise _not_found() from exc


@router.get("/{content_id}/revisions", response_model=ContentRevisionListV1)
def list_revisions(
    request: Request,
    workspace_id: WorkspaceId,
    content_id: ContentId,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0, le=10_000)] = 0,
    workspace: Workspace | None = Depends(get_current_workspace),
    db: Session = Depends(get_db),
) -> ContentRevisionListV1:
    _authorize(request, workspace_id, workspace, Permission.CONTENT_VIEW)
    try:
        rows, total = ContentService(db).history(
            workspace_id, content_id, limit, offset
        )
    except ContentNotFound as exc:
        raise _not_found() from exc
    return ContentRevisionListV1(
        items=[_revision_schema(row) for row in rows],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get(
    "/{content_id}/revisions/{revision_number}",
    response_model=ContentRevisionV1,
)
def read_revision(
    request: Request,
    workspace_id: WorkspaceId,
    content_id: ContentId,
    revision_number: RevisionNumber,
    workspace: Workspace | None = Depends(get_current_workspace),
    db: Session = Depends(get_db),
) -> ContentRevisionV1:
    _authorize(request, workspace_id, workspace, Permission.CONTENT_VIEW)
    try:
        row = ContentService(db).read_revision(
            workspace_id, content_id, revision_number
        )
    except ContentNotFound as exc:
        raise _not_found() from exc
    return _revision_schema(row)


@router.post(
    "/{content_id}/revisions",
    response_model=ContentDetailV1,
    status_code=201,
    responses={409: {"model": RevisionConflictResponseV1}},
)
def append_revision(
    payload: AppendContentRevisionRequest,
    request: Request,
    workspace_id: WorkspaceId,
    content_id: ContentId,
    workspace: Workspace | None = Depends(get_current_workspace),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _authorize(request, workspace_id, workspace, Permission.CONTENT_EDIT)
    try:
        detail = ContentService(db).append(
            workspace_id,
            content_id,
            current_user.id,
            payload.body,
            payload.expected_revision,
        )
    except RevisionConflict as conflict:
        logger.info(
            "Canonical Content revision conflict",
            extra={
                "workspace_id": workspace_id,
                "content_id": content_id,
                "expected_revision": conflict.expected_revision,
                "current_revision": conflict.current_revision,
                "correlation_id": getattr(request.state, "correlation_id", None),
            },
        )
        return _conflict_response(request, conflict)
    except ContentNotFound as exc:
        raise _not_found() from exc
    except InvalidContentBody as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return _detail_schema(*detail)


@router.post(
    "/{content_id}/revisions/{revision_number}/renderings/{channel}",
    response_model=ChannelRenderingV1,
    responses={422: {"model": ChannelRenderingErrorResponseV1}},
)
def render_revision(
    request: Request,
    workspace_id: WorkspaceId,
    content_id: ContentId,
    revision_number: RevisionNumber,
    channel: Channel,
    workspace: Workspace | None = Depends(get_current_workspace),
    db: Session = Depends(get_db),
):
    _authorize(request, workspace_id, workspace, Permission.CONTENT_EDIT)
    try:
        row = ContentService(db).render(
            workspace_id, content_id, revision_number, channel
        )
    except ContentNotFound as exc:
        raise _not_found() from exc
    except ChannelLimitExceeded as error:
        return _limit_response(request, error)
    except RenderingComputationError as exc:
        raise HTTPException(
            status_code=500, detail="Rendering could not be calculated."
        ) from exc
    return _rendering_schema(row)


@router.get(
    "/{content_id}/revisions/{revision_number}/renderings/{channel}/snapshot",
    response_model=ContentSnapshotV1,
)
def get_snapshot(
    request: Request,
    workspace_id: WorkspaceId,
    content_id: ContentId,
    revision_number: RevisionNumber,
    channel: Channel,
    workspace: Workspace | None = Depends(get_current_workspace),
    db: Session = Depends(get_db),
) -> ContentSnapshotV1:
    _authorize(request, workspace_id, workspace, Permission.CONTENT_VIEW)
    try:
        revision, rendering = ContentService(db).snapshot(
            workspace_id, content_id, revision_number, channel
        )
    except ContentNotFound as exc:
        raise _not_found() from exc
    return ContentSnapshotV1(
        schema_version="content-snapshot.v1",
        workspace_id=workspace_id,
        content_id=content_id,
        revision_id=revision.id,
        revision_number=revision.revision_number,
        revision_body=revision.body,
        revision_created_at=revision.created_at,
        channel=channel,
        rendering_id=rendering.id,
        renderer_version=rendering.renderer_version,
        rendered_text=rendering.rendered_text,
        rendering_character_count=rendering.character_count,
        rendering_created_at=rendering.created_at,
    )
