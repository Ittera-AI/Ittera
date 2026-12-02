"""Executable import-boundary checks for the modular backend skeleton."""

import ast
from dataclasses import dataclass
from pathlib import Path

import pytest


_MODULE_ROOT = Path(__file__).resolve().parents[1] / "app" / "modules"
_DOMAIN_FORBIDDEN_ROOTS = {
    "anthropic",
    "fastapi",
    "google",
    "google_auth_oauthlib",
    "googleapiclient",
    "langchain",
    "langchain_openai",
    "linkedin_api",
    "openai",
    "temporalio",
    "tweepy",
}
_WORKFLOW_SIDE_EFFECT_ROOTS = _DOMAIN_FORBIDDEN_ROOTS | {
    "alembic",
    "celery",
    "httpx",
    "iterra_ai",
    "redis",
    "requests",
    "sqlalchemy",
}
_CONTENT_PROVIDER_MODEL_ROOTS = {
    "anthropic",
    "google",
    "google_auth_oauthlib",
    "googleapiclient",
    "langchain",
    "langchain_openai",
    "linkedin_api",
    "openai",
    "tweepy",
}
_CONTENT_WORKFLOW_ROOTS = {"celery", "temporalio"}
_CONTENT_LOCAL_AI_ROOTS = {"iterra_ai"}
_CROSS_MODULE_PRIVATE_LAYERS = {
    "models",
    "persistence",
    "repositories",
    "repository",
}
_CANONICAL_MODEL_ALIASES = {
    "CanonicalContent",
    "CanonicalContentRendering",
    "CanonicalContentRevision",
    "_canonical_content_persistence",
    "canonical_content_persistence",
}


@dataclass(frozen=True)
class ImportViolation:
    path: Path
    imported: str
    reason: str


def _absolute_import_from(
    node: ast.ImportFrom,
    *,
    importing_module: str,
    importing_is_package: bool,
) -> str | None:
    """Resolve an ImportFrom node, including level-aware relative imports."""
    if node.level == 0:
        return node.module or ""

    package_parts = importing_module.split(".")
    if not importing_is_package:
        package_parts = package_parts[:-1]
    ascents = node.level - 1
    if ascents >= len(package_parts):
        return None
    if ascents:
        package_parts = package_parts[:-ascents]
    if node.module:
        package_parts.extend(node.module.split("."))
    return ".".join(package_parts)


def _imports(path: Path, module_root: Path) -> tuple[set[str], bool]:
    tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
    relative = path.relative_to(module_root).with_suffix("")
    module_parts = ["app", "modules", *relative.parts]
    importing_is_package = module_parts[-1] == "__init__"
    if importing_is_package:
        module_parts = module_parts[:-1]
    importing_module = ".".join(module_parts)

    imported: set[str] = set()
    invalid_relative = False
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            imported.update(alias.name for alias in node.names)
        elif isinstance(node, ast.ImportFrom):
            base = _absolute_import_from(
                node,
                importing_module=importing_module,
                importing_is_package=importing_is_package,
            )
            if base is None:
                invalid_relative = True
                continue
            if base:
                imported.add(base)
            for alias in node.names:
                if alias.name != "*":
                    imported.add(f"{base}.{alias.name}" if base else alias.name)
    return imported, invalid_relative


def _has_prefix(imported: str, prefix: str) -> bool:
    return imported == prefix or imported.startswith(f"{prefix}.")


def _violations(module_root: Path) -> list[ImportViolation]:
    violations: list[ImportViolation] = []
    for path in module_root.rglob("*.py"):
        relative = path.relative_to(module_root)
        if not relative.parts:
            continue
        source_module = relative.parts[0]
        is_domain = path.stem == "domain" or "domain" in relative.parts
        is_workflow = (
            path.stem in {"workflow", "workflows"}
            or bool({"workflow", "workflows"}.intersection(relative.parts[:-1]))
        )
        is_content = source_module == "content"
        is_content_domain = is_content and path.stem == "domain"

        imported_modules, invalid_relative = _imports(path, module_root)
        if invalid_relative:
            violations.append(
                ImportViolation(path, "<invalid-relative-import>", "invalid relative import ascent")
            )

        for imported in imported_modules:
            imported_parts = imported.split(".")
            imported_root = imported_parts[0]
            if is_domain and imported_root in _DOMAIN_FORBIDDEN_ROOTS:
                violations.append(
                    ImportViolation(path, imported, "domain depends on infrastructure")
                )
            if is_workflow and imported_root in _WORKFLOW_SIDE_EFFECT_ROOTS:
                violations.append(
                    ImportViolation(
                        path,
                        imported,
                        "workflow performs or imports side-effect infrastructure",
                    )
                )
            if is_content and imported_root in _CONTENT_PROVIDER_MODEL_ROOTS:
                violations.append(
                    ImportViolation(path, imported, "content imports provider or model SDK")
                )
            if is_content and imported_root in _CONTENT_WORKFLOW_ROOTS:
                violations.append(
                    ImportViolation(path, imported, "content imports workflow runtime")
                )
            if is_content and imported_root in _CONTENT_LOCAL_AI_ROOTS:
                violations.append(
                    ImportViolation(path, imported, "content imports local AI package")
                )
            if is_content and _has_prefix(imported, "app.services"):
                violations.append(
                    ImportViolation(path, imported, "content imports legacy service namespace")
                )
            if is_content_domain and imported_root == "sqlalchemy":
                violations.append(
                    ImportViolation(path, imported, "content domain imports SQLAlchemy")
                )
            if is_content_domain and _has_prefix(
                imported, "app.modules.content.persistence"
            ):
                violations.append(
                    ImportViolation(path, imported, "content domain imports persistence")
                )
            if (
                len(imported_parts) >= 4
                and imported_parts[:2] == ["app", "modules"]
                and imported_parts[2] != source_module
                and imported_parts[3] in _CROSS_MODULE_PRIVATE_LAYERS
            ):
                violations.append(
                    ImportViolation(
                        path,
                        imported,
                        "module imports another module's private persistence layer",
                    )
                )
            if (
                len(imported_parts) >= 3
                and imported_parts[:2] == ["app", "models"]
                and imported_parts[2] in _CANONICAL_MODEL_ALIASES
            ):
                violations.append(
                    ImportViolation(
                        path,
                        imported,
                        "module imports canonical persistence through app.models",
                    )
                )
    return violations


def _write_fixture(tmp_path: Path, module: str, source: str) -> Path:
    path = tmp_path.joinpath(*module.split("/"))
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(source, encoding="utf-8")
    return path


def test_backend_module_skeleton_respects_import_boundaries() -> None:
    assert _violations(_MODULE_ROOT) == []


def test_rule_rejects_domain_framework_dependency(tmp_path: Path) -> None:
    _write_fixture(tmp_path, "content/domain.py", "from fastapi import HTTPException\n")
    assert any(
        item.reason == "domain depends on infrastructure"
        for item in _violations(tmp_path)
    )


@pytest.mark.parametrize("root", sorted(_CONTENT_PROVIDER_MODEL_ROOTS))
@pytest.mark.parametrize("form", ["import {root}\n", "from {root} import sentinel\n"])
def test_rule_rejects_each_content_provider_or_model_sdk_root(
    tmp_path: Path, root: str, form: str
) -> None:
    _write_fixture(tmp_path, "content/service.py", form.format(root=root))
    assert {
        item.reason for item in _violations(tmp_path)
    } == {"content imports provider or model SDK"}


@pytest.mark.parametrize(
    ("root", "reason"),
    [
        ("temporalio", "content imports workflow runtime"),
        ("celery", "content imports workflow runtime"),
        ("iterra_ai", "content imports local AI package"),
    ],
)
def test_rule_rejects_content_runtime_dependencies(
    tmp_path: Path, root: str, reason: str
) -> None:
    _write_fixture(tmp_path, "content/service.py", f"import {root}\n")
    assert any(item.reason == reason for item in _violations(tmp_path))


@pytest.mark.parametrize(
    ("source", "reason"),
    [
        ("import sqlalchemy\n", "content domain imports SQLAlchemy"),
        (
            "from .persistence import CanonicalContent\n",
            "content domain imports persistence",
        ),
    ],
)
def test_rule_rejects_content_domain_infrastructure(
    tmp_path: Path, source: str, reason: str
) -> None:
    _write_fixture(tmp_path, "content/domain.py", source)
    assert {item.reason for item in _violations(tmp_path)} == {reason}


@pytest.mark.parametrize(
    "source",
    [
        "from app.services import publisher_service\n",
        "from app.services import publisher_service as provider\n",
        "from app.services.social_service import SocialService\n",
        "from app.services.linkedin_service import LinkedInService\n",
        "from app.services.twitter_service import TwitterService\n",
        "from ...services import publisher_service\n",
        "from ...services import publisher_service as provider\n",
    ],
)
def test_rule_rejects_content_legacy_service_dependency(
    tmp_path: Path, source: str
) -> None:
    _write_fixture(tmp_path, "content/service.py", source)
    assert {
        item.reason for item in _violations(tmp_path)
    } == {"content imports legacy service namespace"}


@pytest.mark.parametrize(
    "source",
    [
        "from app.modules.accounts.persistence import AccountRow\n",
        "from app.modules.accounts import persistence\n",
        "from ..accounts.persistence import AccountRow\n",
        "from ..accounts import persistence\n",
    ],
)
def test_rule_rejects_cross_module_persistence_import(
    tmp_path: Path, source: str
) -> None:
    _write_fixture(tmp_path, "content/service.py", source)
    assert any(
        item.reason == "module imports another module's private persistence layer"
        for item in _violations(tmp_path)
    )


@pytest.mark.parametrize("layer", ["models", "repository", "repositories"])
def test_rule_rejects_cross_module_private_layers(
    tmp_path: Path, layer: str
) -> None:
    _write_fixture(
        tmp_path,
        "publishing/service.py",
        f"from app.modules.content.{layer} import ContentRepository\n",
    )
    assert any(
        item.reason == "module imports another module's private persistence layer"
        for item in _violations(tmp_path)
    )


@pytest.mark.parametrize(
    "source",
    [
        "from app.models import CanonicalContentRevision as RevisionRow\n",
        "from app.models import CanonicalContent as ContentRow\n",
        "from app.models import CanonicalContentRendering as RenderingRow\n",
        "from app.models import _canonical_content_persistence as persistence\n",
        "from app.models import canonical_content_persistence as persistence\n",
        "import app.models._canonical_content_persistence\n",
    ],
)
def test_rule_rejects_canonical_persistence_alias_from_global_models(
    tmp_path: Path, source: str
) -> None:
    _write_fixture(tmp_path, "publishing/service.py", source)
    assert {
        item.reason for item in _violations(tmp_path)
    } == {"module imports canonical persistence through app.models"}


def test_rule_rejects_side_effect_import_in_nested_workflow(tmp_path: Path) -> None:
    _write_fixture(
        tmp_path,
        "publishing/workflows/sync.py",
        "from sqlalchemy.orm import Session\n",
    )
    assert any(
        item.reason == "workflow performs or imports side-effect infrastructure"
        for item in _violations(tmp_path)
    )


@pytest.mark.parametrize(
    "source",
    [
        "from ....escape import value\n",
        "from .....escape import value\n",
    ],
)
def test_rule_rejects_invalid_relative_ascent(tmp_path: Path, source: str) -> None:
    _write_fixture(tmp_path, "content/service.py", source)
    assert {
        item.reason for item in _violations(tmp_path)
    } == {"invalid relative import ascent"}
