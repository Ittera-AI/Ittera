"""Pure B2 canonical Content domain and strict-schema tests."""

import pytest
from pydantic import ValidationError

from app.modules.content.domain import (
    CHANNEL_LIMITS,
    RENDERER_VERSIONS,
    ChannelLimitExceeded,
    InvalidContentBody,
    normalize_body,
    render_body,
)
from app.modules.content.schemas import (
    AppendContentRevisionRequest,
    ContentSnapshotV1,
    CreateContentRequest,
)


def test_normalize_body_normalizes_newlines_and_unicode_edge_whitespace() -> None:
    assert normalize_body("\u2003 first\r\nsecond\rthird \u2002") == (
        "first\nsecond\nthird"
    )


@pytest.mark.parametrize("value", ["", " \n\t ", "ok\x00", "ok\x07"])
def test_normalize_body_rejects_empty_nul_and_c0_controls(value: str) -> None:
    with pytest.raises(InvalidContentBody):
        normalize_body(value)


def test_normalize_body_accepts_tabs_newlines_and_exact_maximum() -> None:
    assert normalize_body("a\tb\nc") == "a\tb\nc"
    assert len(normalize_body("x" * 10_000)) == 10_000
    with pytest.raises(InvalidContentBody):
        normalize_body("x" * 10_001)


@pytest.mark.parametrize("channel", ["x", "linkedin"])
def test_renderer_is_deterministic_at_below_and_exact_limit(channel: str) -> None:
    limit = CHANNEL_LIMITS[channel]
    below = render_body("x" * (limit - 1), channel)
    exact = render_body("x" * limit, channel)
    repeated = render_body("x" * limit, channel)

    assert below.character_count == limit - 1
    assert exact == repeated
    assert exact.renderer_version == RENDERER_VERSIONS[channel]
    assert exact.rendered_text == "x" * limit


@pytest.mark.parametrize("channel", ["x", "linkedin"])
def test_renderer_returns_typed_limit_error_one_codepoint_over(channel: str) -> None:
    limit = CHANNEL_LIMITS[channel]
    with pytest.raises(ChannelLimitExceeded) as raised:
        render_body("🙂" * (limit + 1), channel)
    assert raised.value.limit == limit
    assert raised.value.actual == limit + 1
    assert raised.value.channel == channel


def test_request_schemas_forbid_unknown_ownership_fields() -> None:
    with pytest.raises(ValidationError):
        CreateContentRequest.model_validate({"body": "hello", "workspace_id": "w"})
    with pytest.raises(ValidationError):
        AppendContentRevisionRequest.model_validate(
            {"body": "hello", "expected_revision": 1, "content_id": "c"}
        )


def test_snapshot_forbids_downstream_or_security_fields() -> None:
    valid = {
        "schema_version": "content-snapshot.v1",
        "workspace_id": "workspace-a",
        "content_id": "content-a",
        "revision_id": "revision-a-1",
        "revision_number": 1,
        "revision_body": "hello",
        "revision_created_at": "2026-01-01T00:00:00Z",
        "channel": "x",
        "rendering_id": "rendering-a-1-x",
        "renderer_version": "x-plain-text.v1",
        "rendered_text": "hello",
        "rendering_character_count": 5,
        "rendering_created_at": "2026-01-01T00:00:01Z",
    }
    snapshot = ContentSnapshotV1.model_validate(valid)
    assert snapshot.schema_version == "content-snapshot.v1"
    for forbidden in ("provider_token", "approval_state", "publication_status"):
        with pytest.raises(ValidationError):
            ContentSnapshotV1.model_validate({**valid, forbidden: "secret"})
