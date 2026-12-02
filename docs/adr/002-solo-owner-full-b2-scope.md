# ADR-002: Solo-owner full-B2 scope

## Status

Accepted; the B2 review outcome is superseded by [ADR-003](003-pre-a2-audit-reconciliation.md)

## Context

[Reported: repository owner] The two-developer execution model no longer applies; one owner requested one canonical plan and full implementation of the former B track.

[Reported: Gate 1 record] A1, B1, the initial shared contract freeze, Temporal readiness, PostgreSQL readiness, and frontend readiness passed. Gate 1 unblocked A2 and B2 but did not implement either package.

[Measured: approved full-B2 design] The legacy Content path is mutable and includes downstream publication behavior. A canonical workspace Content aggregate can instead be added beside it with immutable revisions, deterministic X/LinkedIn renderings, generated contracts, and a non-default workspace route.

[Measured: execution dependencies] B3–B6 require A-owned provider, publication, and metric contracts that are not frozen. Implementing them now would guess at downstream contracts.

[Assumed] A single owner can safely execute full B2 by allowing one active package, one reserved migration, contract-first producer/consumer sequencing, independent semantic review, and reproducible gates.

Options considered were B2a/backend-only, full B2, B2–B6, doing nothing, and deciding later. The detailed frame, weighted comparison, disconfirmation, and bias check are recorded in `.kiro/thinking/solo-owner-b2-scope-decide.md`.

## Decision

We will implement full B2 as the current single-owner Phase 1 package. It remains an additive, non-default strangler slice beside legacy `/api/v1/content`.

Full B2 includes canonical workspace Content, immutable revisions, deterministic renderings, optimistic conflict handling, `ContentSnapshotV1`, generated producer/consumer contracts, a shared workspace authorization boundary, isolated client state, accessible workflows, and a controlled two-workspace browser journey. The current implementation step may stop after the backend and shared contract portion where explicitly scoped.

A B2 independent review follows Phase 1. A2 and Checkpoint 2 follow that review. Default routing and real tenancy/backfill integration remain blocked until A2 and Checkpoint 2.

## Rejected options

- **B2a only:** lower risk, but it does not satisfy the explicit full-B2 scope or deliver the requested end-to-end workflow.
- **B2–B6:** rejected because required A-owned provider/publication/metric contracts are not frozen.
- **Do nothing:** rejected because Gate 1 is ready and no canonical Content slice exists.
- **Decide later:** rejected because no identified near-term evidence is likely to change the dependency boundary.

## Consequences

**Positive:** One dependency-ordered plan replaces parallel ownership. B2 creates a complete future integration seam while preserving legacy behavior. Tenant, concurrency, contract, and accessibility behavior become executable.

**Negative:** Full B2 is broad for one owner. B2 temporarily owns transaction boundaries because A2's unit of work does not exist. The web path uses controlled fixtures until A2 integration.

**Accepted limits:** No B3–B6, A2+, approval, provider, publication, metric, recommendation, or learning behavior is included. No live provider is called. The route is not default.

## Tripwire and reversal

The decision must be revisited if implementation requires changing the frozen authorization boundary, creating another migration head, or defining an unfrozen downstream contract.

Reversal removes the non-default route and API mount, stops module use, and downgrades additive migration 012 in a controlled environment. Legacy Content behavior remains intact. Canonical B2-only data must be exported or explicitly discarded before downgrade.

## Review events

- Independent B2 semantic review after Phase 1.
- **Historical B2 outcome (revoked):** This ADR originally recorded a passing independent semantic review. [ADR-003](003-pre-a2-audit-reconciliation.md) keeps that verdict revoked because it does not approve the current reconciliation boundary.
- **Pushed backend repairs:** The backend/auth/social/content fixes at `d1f25f6` are complete.
- **Current gate:** The held-back web/CI reconciliation is complete. Its fresh exact-diff review over `d1f25f6` is **APPROVED** with no HIGH or MEDIUM blockers; this does not reinstate the revoked historical B2 approval.
- **Next package:** A2 is restored as the next active package but is explicitly **NOT STARTED**. B3+ remain gated; customer publishing, public-pilot access, provider calls, deployment, and the default Content route remain disabled.
