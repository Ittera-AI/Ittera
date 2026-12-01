"""Pure B2 canonical Content domain and strict-schema tests."""

import pytest
from pydantic import ValidationError

from app.modules.content.domain import (
    ChannelLimitExceeded,
    InvalidContentBody,
    RenderingComputationError,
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


def test_x_renderer_uses_pinned_weighting_at_ascii_boundaries() -> None:
    below = render_body("x" * 279, "x")
    exact = render_body("x" * 280, "x")

    assert below.character_count == 279
    assert exact.character_count == 280
    assert exact.renderer_version == "x-weighted-text.v2"
    with pytest.raises(ChannelLimitExceeded) as raised:
        render_body("x" * 281, "x")
    assert raised.value.actual == 281
    assert raised.value.renderer_version == "x-weighted-text.v2"


@pytest.mark.parametrize(
    ("body", "weighted_length"),
    [
        ("https://example.com/" + "a" * 200, 23),
        ("🙂", 2),
        ("漢字", 4),
        ("Hello 🙂 漢 https://example.com/path", 35),
    ],
)
def test_x_renderer_matches_parser_for_url_emoji_cjk_and_mixed_text(
    body: str, weighted_length: int
) -> None:
    rendered = render_body(body, "x")
    assert rendered.rendered_text == body
    assert rendered.character_count == weighted_length
    assert rendered.renderer_version == "x-weighted-text.v2"


def test_linkedin_renderer_keeps_codepoint_count_and_v1_version() -> None:
    exact = render_body("🙂" * 3_000, "linkedin")
    assert exact.character_count == 3_000
    assert exact.renderer_version == "linkedin-plain-text.v1"
    with pytest.raises(ChannelLimitExceeded) as raised:
        render_body("🙂" * 3_001, "linkedin")
    assert raised.value.actual == 3_001


def test_x_renderer_wraps_parser_runtime_and_shape_failures(monkeypatch) -> None:
    def fail_parser(_body: str):
        raise RuntimeError("parser leaked body")

    monkeypatch.setattr("app.modules.content.domain.parse_tweet", fail_parser)
    with pytest.raises(RenderingComputationError, match="X rendering calculation failed"):
        render_body("sensitive body", "x")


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
