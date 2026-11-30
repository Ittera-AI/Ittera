"""Producer fixture and OpenAPI contract for ContentSnapshotV1."""

from pathlib import Path

from app.modules.content.schemas import ContentSnapshotV1
from main import app


_FIXTURE = Path(__file__).parent / "fixtures" / "content_snapshot_v1.json"
_REQUIRED = {
    "schema_version",
    "workspace_id",
    "content_id",
    "revision_id",
    "revision_number",
    "revision_body",
    "revision_created_at",
    "channel",
    "rendering_id",
    "renderer_version",
    "rendered_text",
    "rendering_character_count",
    "rendering_created_at",
}
_FORBIDDEN = {
    "credentials",
    "provider_token",
    "provider_account",
    "approval_state",
    "schedule",
    "publication_attempt",
    "publication_status",
    "metrics",
    "recommendations",
    "learning_state",
}


def test_content_snapshot_fixture_is_a_valid_producer_contract() -> None:
    snapshot = ContentSnapshotV1.model_validate_json(_FIXTURE.read_text(encoding="utf-8"))
    assert snapshot.schema_version == "content-snapshot.v1"
    assert snapshot.rendered_text == snapshot.revision_body


def test_content_snapshot_openapi_has_exact_identity_and_no_downstream_state() -> None:
    schema = app.openapi()["components"]["schemas"]["ContentSnapshotV1"]
    properties = set(schema["properties"])
    assert _REQUIRED <= set(schema["required"])
    assert _REQUIRED <= properties
    assert not properties.intersection(_FORBIDDEN)
    assert schema["properties"]["schema_version"]["const"] == "content-snapshot.v1"


def test_typed_content_errors_are_exported_by_openapi() -> None:
    schemas = app.openapi()["components"]["schemas"]
    assert "RevisionConflictResponseV1" in schemas
    assert "ChannelRenderingErrorResponseV1" in schemas
