"""Read-only check of a database before pointing the Ittera API at it.

Usage (PowerShell):
    $env:DATABASE_URL = "postgresql://postgres.<ref>:<password>@<pooler-host>:5432/postgres"
    python scripts/db_preflight.py

Reports, without changing anything:
  * whether it can connect (host only; the URL and password are never printed)
  * which of the API's tables already exist (an existing "waitlist" is adopted)
  * the waitlist row count, columns and row-level security state
  * the migration revision already recorded, if any
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO_ROOT / "apps" / "api"))


def main() -> int:
    url = os.environ.get("DATABASE_URL", "").strip()
    if not url:
        print("Set DATABASE_URL first (see the usage at the top of this file).")
        return 2

    import sqlalchemy as sa  # noqa: PLC0415
    from sqlalchemy.engine import make_url  # noqa: PLC0415

    parsed = make_url(url)
    print(f"Target: {parsed.drivername} on {parsed.host or 'local file'}:{parsed.port or ''} / {parsed.database}")

    engine = sa.create_engine(url, pool_pre_ping=True)
    try:
        with engine.connect() as conn:
            inspector = sa.inspect(conn)
            existing = set(inspector.get_table_names())

            from app.db.base import Base  # noqa: PLC0415
            import app.models  # noqa: F401,PLC0415 - registers every model on Base.metadata

            api_tables = set(Base.metadata.tables)
            overlap = sorted(api_tables & existing)
            print(f"Connected. {len(existing)} tables in the default schema.")
            print(f"API tables already present: {', '.join(overlap) if overlap else 'none (fresh database)'}")

            if "alembic_version" in existing:
                revision = conn.execute(sa.text("select version_num from alembic_version")).scalar()
                print(f"Migrations already applied up to: {revision}")
            else:
                print("No migrations recorded yet; the first deploy will create the schema.")

            if "waitlist" in existing:
                columns = [c["name"] for c in inspector.get_columns("waitlist")]
                count = conn.execute(sa.text("select count(*) from waitlist")).scalar()
                print(f"waitlist: {count} rows; columns: {', '.join(columns)}")
                missing = {"id", "email", "name", "profession", "created_at"} - set(columns)
                if missing:
                    print(f"  ! missing columns the API needs: {', '.join(sorted(missing))}")
                if parsed.get_backend_name() == "postgresql":
                    rls = conn.execute(
                        sa.text(
                            "select c.relrowsecurity, c.relforcerowsecurity, pg_get_userbyid(c.relowner) = current_user, "
                            "(select rolbypassrls from pg_roles where rolname = current_user) "
                            "from pg_class c join pg_namespace n on n.oid = c.relnamespace "
                            "where c.relname = 'waitlist' and n.nspname = current_schema()"
                        )
                    ).first()
                    if rls:
                        enabled, forced, is_owner, bypass = rls
                        print(f"  row-level security: {'on' if enabled else 'off'}{' (forced)' if forced else ''}")
                        if enabled and not (bypass or (is_owner and not forced)):
                            print("  ! this login can't see or write rows past RLS; use the postgres role's pooler URI")
                        else:
                            print("  this login can read and write the table")

            others = sorted((api_tables & existing) - {"waitlist"})
            if others and "alembic_version" not in existing:
                print(f"  ! {', '.join(others)} exist without migration history; the first migration will stop on them.")
    except Exception as exc:  # noqa: BLE001 - report any connection problem plainly
        print(f"Could not connect or inspect: {type(exc).__name__}: {str(exc).splitlines()[0]}")
        return 1
    finally:
        engine.dispose()

    print("Done. Nothing was changed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
