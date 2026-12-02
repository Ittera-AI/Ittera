# ADR-003: Pre-A2 Audit Reconciliation

## Status

Accepted / reconciliation complete; A2 is next and explicitly **NOT STARTED**

## Context

B2 implementation was recorded as complete under ADR-002. Its original independent-review verdict was not supported by later evidence and remains revoked. That historical verdict is distinct from the fresh approval recorded here.

The pushed backend fixes at `d1f25f6` complete the authorized B1/B2/B3 backend, auth, social, migration, canonical Content, weighted-X, immutable-revision, and view-only-preview repairs. The held-back web and CI reconciliation has now completed against that pushed base.

Root/private audit reports and obsolete worktree-manifest material remain locally excluded. They are not authority for a public commit or for gate completion.

## Decision

The Pre-A2 Audit Reconciliation gate is complete. A fresh independent review of the exact held-back diff over `d1f25f6` returned **APPROVED** with no HIGH or MEDIUM blockers. This approval covers the fixed CI migration workflow, conflict close/reopen draft restoration, workspace-switch request boundary, mutation-specific error copy, centralized terminal clearing, and their focused evidence.

The fixed migration workflow completed a fresh PostgreSQL 18 upgrade/downgrade/re-upgrade cycle at sole head `013_pre_a2_reconciliation`; the migration graph, pre-A2 PostgreSQL, and B2 PostgreSQL suites passed 17 tests. Local web evidence passed focused 52, full 96, isolated B1 Chromium 2, B2 Chromium 8, a 22-route production build, typecheck, lint, diff, and index checks.

A2 is restored as the next active package, but it is explicitly **NOT STARTED**. Starting A2 still requires an explicit implementation action. B3 and later packages remain gated by their existing dependencies.

Customer-account publishing and public-pilot access remain disabled. The canonical workspace Content route remains additive and non-default. This decision does not authorize publication, deployment, route promotion, provider calls, or later-package work.

## Scope and constraints

The pushed backend portion is complete at `d1f25f6`, and the held-back web/CI reconciliation and governance gate are complete locally. Local sensitive artifacts remain excluded.

Hosted CI, deployment, provider-console checks, and external provider calls were not run. The package preserves historical migrations and immutable Content rows. It does not enable publishing, make the Content route default, start A2, or implement B3+.

## Consequences

The reconciliation package no longer blocks A2. A2 becomes the sole next active package while remaining explicitly **NOT STARTED**. Existing B2 behavior remains available only through its additive non-default route.

The fresh exact-diff approval does not reinstate or validate the revoked historical B2 approval. It applies only to the final held-back reconciliation boundary reviewed over `d1f25f6`.

## Review events

- **Backend repairs pushed:** `d1f25f6` contains the completed backend/auth/social/content portion of the reconciliation package.
- **Historical verdict revoked:** The earlier B2 independent-review verdict remains revoked and is not reused.
- **Local validation complete:** The fixed migration workflow passed the PostgreSQL cycle and 17 focused PostgreSQL tests; web evidence passed focused 52, full 96, B1 2, B2 8, build 22 routes, typecheck, lint, diff, and index checks.
- **Fresh exact-diff review approved:** The final held-back reconciliation diff over `d1f25f6` is **APPROVED** with no HIGH or MEDIUM blockers.
- **Reconciliation complete:** Held-back web/CI reconciliation and its governance gate are complete.
- **A2 next, not started:** A2 is the next active package and explicitly **NOT STARTED**. B3+ remain gated. Publishing, public-pilot access, provider calls, deployment, and the default Content route remain disabled.
