# Ittera Single-Owner MVP Execution Plan

**Status:** Active under [ADR-003](../adr/003-pre-a2-audit-reconciliation.md); held-back web/CI reconciliation complete and freshly approved
**Architecture source of truth:** `ITTERA_THIN_CLOSED_LOOP_MVP.md`
**Execution model:** One owner, one active package, dependency-ordered delivery
**Current package:** A2 is next active and explicitly **NOT STARTED**
**Current evidence boundary:** Pushed backend repairs at `d1f25f6` and the held-back reconciliation are complete; the fresh exact-diff review is **APPROVED** with no HIGH or MEDIUM blockers
**Release restriction:** Customer-account publishing and public-pilot access remain disabled; the canonical Content route remains non-default

## Purpose

This is the repository's only active execution plan. The Thin Closed-Loop MVP remains the architecture source of truth; this document is its execution companion. Legacy A1–A6, B1–B6, and S1–S6 identifiers remain as traceability labels for contracts, evidence, and dependencies, not separate people or parallel work queues.

The canonical sequence is completed Gate 1 → implementation-complete full B2 → revoked historical B2 review outcome → pushed backend reconciliation repairs at `d1f25f6` → completed held-back web/CI reconciliation → fresh exact-diff review **APPROVED** with no HIGH or MEDIUM blockers → A2 next active but explicitly **NOT STARTED** → Checkpoint 2 → later packages in dependency order. The fixed migration workflow passed a PostgreSQL 18 upgrade/downgrade/re-upgrade cycle and 17 focused PostgreSQL tests; focused 52/full 96 web tests, B1 2, B2 8, build 22 routes, typecheck, lint, diff, and index checks also passed. Local sensitive artifacts remain excluded. Hosted CI, deployment, and provider checks were not run. B3–B6 are not currently unblocked: B3 still needs provider-capability fixtures, B4 needs its initial architecture/authorization contracts, B5 needs B4 plus frozen publication/metric schemas, and B6 needs A4, A5, and B5.

## Fixed constraints and single-owner controls

1. Exactly one package is active. The owner finishes its required review gate before starting another package.
2. Exactly one Alembic migration slot is reserved. No concurrent or uncoordinated head is allowed.
3. Shared contracts are versioned, fixture-backed, and reviewed before producer and consumer implementation changes.
4. Every former cross-developer review point becomes an independent delegated semantic review with a reproducible reviewer runbook.
5. The same owner may implement both legacy A- and B-labelled packages, but dependency order and contract ownership remain unchanged.
6. Temporal production experience is not assumed; the readiness gate remains mandatory.
7. X pay-as-you-go and LinkedIn test/free-tier access require controlled fixtures and no live CI calls.
8. Customer-account publishing remains prohibited until a later written pilot/release authorization; Pre-A2 approval does not enable it.
9. If safety-critical behavior cannot be demonstrated, its route or feature remains disabled and non-default.
10. Historical reports that cite `ITTERA_TWO_DEVELOPER_EXECUTION_PLAN.md` are retained as historical evidence; they are not active governance documents.

## Legacy ownership labels and current responsibility

The single owner now performs all work. Legacy **A** labels continue to identify platform, data, workflow, integration, provider, metric, and operations packages. Legacy **B** labels continue to identify product, web, Content, approval, intelligence, accessibility, and E2E packages. Legacy **S** labels identify integration and review gates. These labels preserve the original contract ownership table and audit trail without authorizing parallel implementation.

## Contract Ownership

| Contract | Legacy contract owner label | Primary consumer |
|---|---|---|
| `AuthorizationContext` | Developer A | Developer B modules and web shell |
| Workspace and brand summaries | Developer A | Developer B web shell |
| `ProviderCapabilities` | Developer A | Content, web, and intelligence |
| Publication request/status | Developer A | Approval and product UI |
| Metric observation/summary | Developer A | Recommendation and learning |
| Content snapshot/revision reference | Developer B | Publishing |
| Approval envelope | Developer B | Content Lifecycle workflow |
| Recommendation artifact | Developer B | Product UI and audit references |
| Learning proposal/active memory fact | Developer B | Recommendation inputs |

The single repository owner executes both A- and B-labelled work. The table labels record each contract's origin and review provenance only.

Every shared schema has:

- An explicit version.
- A valid fixture.
- A fake implementation.
- A producer contract test.
- A consumer compatibility test.
- A named owner.
- Typed unavailable or degraded states.

Contract changes merge before implementation changes. Breaking changes occur only at an integration checkpoint and require single-owner approval plus independent delegated semantic review at that checkpoint.

## Single-owner execution rules

1. Keep exactly one active package; all other packages remain queued or blocked.
2. Complete and independently review contract changes before their producers and consumers.
3. Reserve exactly one Alembic slot and finish PostgreSQL upgrade/downgrade/re-upgrade evidence before releasing it.
4. Never hand-edit generated code; run the canonical generator twice and prove idempotence.
5. Never place live credentials in web/local fixtures or call live providers from CI.
6. Use fakes only at an explicitly frozen contract boundary; fakes and real adapters must pass the same contract suite.
7. Choose fail-closed behavior when security, tenancy, external effects, or dependency state is ambiguous.
8. Require an independent delegated semantic review at every former cross-review point.
9. Give the reviewer exact commands for migrations, generated contracts, tenant isolation, concurrency, and browser journeys.
10. Do not shadow-publish, waive a release gate, or mark blocked work complete to preserve a forecast.
11. Preserve a clean Git index; execution evidence is reproducible from unstaged worktree changes.

## Dependency-ordered workstream

```mermaid
flowchart TB
    G1[Gate 1 PASS: A1 + B1 + S1 readiness] --> B2[IMPLEMENTATION COMPLETE: full B2 Workspace Content]
    B2 --> R2[REVOKED: historical B2 review outcome]
    R2 --> PBE[COMPLETE: pushed backend repairs at d1f25f6]
    PBE --> PRA[COMPLETE: held-back web and CI reconciliation]
    PRA --> R3[APPROVED: exact-diff review, no HIGH or MEDIUM blockers]
    R3 --> A2[NEXT ACTIVE, NOT STARTED: A2 tenancy, unit of work, events and audit]
    A2 --> C2[Checkpoint 2: tenant and Content]
    C2 --> A3[A3 Provider Accounts and adapters]
    C2 --> B3[B3 Approvals and workflow contracts]
    B3 --> B4[B4 Model Gateway and evaluations]
    A3 --> A4[A4 Temporal sync and publishing]
    A4 --> C3[Checkpoint 3: approved publication]
    B3 --> C3
    C3 --> A5[A5 metrics and operations]
    B4 --> B5[B5 learning and closed-loop UX]
    A5 --> C4[Checkpoint 4/5 measured closed loop]
    B5 --> C4
    C4 --> A6[A6 backend hardening]
    C4 --> B6[B6 integrated product evidence]
    A6 --> S5[S5 review package]
    B6 --> S5
    S5 --> S6[S6 independent review and pilot decision]
```

B3–B6 remain blocked until their named predecessors and contract freezes pass. The backend reconciliation repairs are complete at `d1f25f6`, and the held-back web/CI reconciliation has fresh exact-diff approval with no HIGH or MEDIUM blockers. A2 is the next active package and explicitly **NOT STARTED**.

## Legacy A Work Packages (single-owner traceability)

### Task A1: Backend safety containment and PostgreSQL test foundation

**Objective:** Correct immediate routing, authorization, approval, and verified-identity defects while establishing a real PostgreSQL migration/integration path.

**Implementation guidance:** Verify router composition; make tenant resolution fail closed; centralize existing effective permission behavior; enforce current-step approver eligibility; require verified first-time Supabase identities; add route/tenant/approval/auth tests; run Alembic against an isolated PostgreSQL test database; and prove one affected PostgreSQL path. Do not begin target tenancy or Temporal implementation.

**Dependencies:** Approved scope and existing repository behavior only.

**Tests:** Canonical route table, doubled-path absence, path/header/resource disagreement, missing tenant context, role matrix, approval actor matrix, verified/unverified provisioning, PostgreSQL migration smoke, one PostgreSQL integration path, and relevant legacy regressions.

**Demo:** Show unsafe requests denied, valid canonical routes working, and the migration chain plus one production-shaped path passing on PostgreSQL.

**Dependency relation to B1:** A1 may be completed before B1 by publishing only the minimal frozen authorization fixtures required for later compatibility.

### Task A2: Tenancy, unit of work, outbox, audit, and migration - NEXT ACTIVE (NOT STARTED)

**Objective:** Establish the target tenant foundation, transactions, events, idempotency, feature flags, and repeatable legacy backfill.

**Implementation guidance:** Implement organization/workspace/brand/member ownership; provide a request-scoped unit of work; atomically persist state/audit/outbox; add inbox deduplication; publish workspace contracts; and backfill with checkpoints and reconciliation. Quarantine ambiguous data.

**Dependencies:** A1, the modular skeleton, and the Gate 1 contract freeze.

**Tests:** Role matrix, cross-tenant properties, rollback, duplicate commands, relay retry, backfill rerun, reconciliation, and routing rollback.

**Demo:** Migrate representative users and execute one idempotent tenant command with atomic audit/outbox evidence.

**Dependency relation to B2:** Completed B2, the pushed backend repairs at `d1f25f6`, the held-back web/CI reconciliation, the PostgreSQL cycle, and fresh independent approval of the exact final diff are recorded. A2 is now the next active package but remains **NOT STARTED** and will consume the frozen authorization and workspace contracts established at Gate 1.

### Task A3: Provider Accounts, simulator, and official adapters

**Objective:** Implement the secure provider boundary, comprehensive simulator, budgeted X behavior, and LinkedIn capability probing.

**Implementation guidance:** Add OAuth sessions, PKCE where available, signed state, encrypted credentials, identities, capabilities, quotas, cursors, simulator failures, X budgets/allowlists, and typed LinkedIn degraded states.

**Dependencies:** A2 and frozen provider/content contracts.

**Tests:** OAuth replay/substitution, refresh races, credential redaction, simulator failure matrix, budgets, rate limits, token states, and provider contract fixtures.

**Demo:** Connect the simulator and official test providers through a diagnostic/test interface and compare capabilities.

**Dependency relation to B3:** A3 may be sequenced before B3 implementation; later UI integration consumes its frozen provider-capability fixtures.

### Task A4: Temporal Provider Sync and reliable publishing

**Objective:** Implement durable synchronization and publication using intents, attempts, reconciliation, checkpoints, and an executor lease.

**Implementation guidance:** Begin only after Temporal readiness; consume frozen content and approval contracts; implement Provider Sync and Content Lifecycle workflows; keep activities idempotent; reconcile ambiguous outcomes; and use frozen fakes until the real B-labelled modules are integrated.

**Dependencies:** Temporal readiness, A3, and frozen `ContentSnapshot`/`ApprovalEnvelope` contracts.

**Tests:** Replay, restart, duplicate start, Signal behavior, lost response, remote success/local crash, partial thread, cancellation, rate limit, and lease contention.

**Demo:** Complete one approval-gated simulated publication through failure and reconciliation.

**Dependency relation to B3:** A4 may start only after the B3 approval contract freeze, using frozen Content and Approval producer fixtures until integration.

### Task A5: Immutable metrics and metric contracts

**Objective:** Produce reliable observations and stable metric contracts for the learning track.

**Implementation guidance:** Add metric definitions, append-only observations, deduplication, freshness, one X-supported window, fixture/live parity, request/spend accounting, and provider/workflow telemetry.

**Dependencies:** A4 and confirmed X metric capability.

**Tests:** Deduplication, corrected observations, window boundaries, freshness, missing capability, budget enforcement, trace correlation, and contract compatibility.

**Demo:** Produce the same metric-summary schema from simulator, fixture, and real test-account data.

**Dependency relation to B5:** A5 may be sequenced before B5 implementation after publishing frozen metric fixtures.

### Task A6: Backend hardening, restore, and operational evidence

**Objective:** Make the staging backend observable, recoverable, and reviewable.

**Implementation guidance:** Add OpenTelemetry correlation, dashboards, alerts, backup/restore, credential rotation, migration rollback, incident runbooks, and the backend evidence package.

**Dependencies:** A4 and A5.

**Tests:** Restore, alerts, rotation, failed migration, workflow backlog, unknown publication outcome, and clean staging smoke.

**Demo:** Restore into an isolated environment and trace one publication from request through workflow and provider attempt.

**Dependency relation to B6:** Most A6 work may be sequenced before B6; final trace verification requires the integrated E2E package.

## Legacy B Work Packages (single-owner traceability)

### Task B1: Frontend safety and executable tests

**Objective:** Remove token/state/popup/waitlist risks and establish meaningful frontend test execution.

**Implementation guidance:** Remove token-bearing URLs; validate popup origin/source; clear auth-bound persisted state; consolidate waitlist behavior; add unit/component/authenticated E2E harnesses; and build initial fixtures.

**Dependencies:** Approved scope only.

**Tests:** URL/log token absence, popup security, logout, workspace isolation, waitlist retry, and test-command smoke.

**Demo:** Complete a mocked connection and user/workspace switch without state leakage.

**Dependency relation to A1:** B1 may be completed before A1 by consuming the agreed frozen fixtures.

### Task B2: Workspace web shell and canonical Content - COMPLETE

**Objective:** Deliver the full approved B2 package as an additive, non-default strangler slice: workspace-authorized canonical Content, immutable revisions, deterministic X/LinkedIn renderings, conflict handling, `ContentSnapshotV1`, generated contracts, shared workspace authorization state, principal/workspace-partitioned client state, accessible workflows, and a deterministic two-workspace mocked journey.

**Implementation guidance:** Follow `.agents/pipeline/2026-11-30_03-36-31/02-design.md` and `03-plan.md`. Keep legacy `/api/v1/content` and flat routes unchanged. Freeze backend/producer contracts before web consumers. Complete an independent whole-worktree B2 semantic review before A2 starts.

**Dependencies:** B1 and the completed Gate 1 contract freeze. Both are reported complete below.

**Tests:** Architecture boundaries; pure domain; strict schemas; migration cycle and PostgreSQL concurrency; permission/tenant isolation; generated producer/consumer contracts and idempotence; provider/context/store races; accessibility/component states; B1 regression; deterministic B2 Playwright.

**Demo:** Create and revise canonical Content in two isolated mocked workspaces, render exact X/LinkedIn revisions, preserve a stale edit, and prove a delayed workspace-A response cannot affect workspace B.

**Completion and historical evidence:** Full B2 implementation validation was recorded before the later audit. That evidence is historical only and does not approve the current reconciliation boundary. [ADR-003](../adr/003-pre-a2-audit-reconciliation.md) revokes the original independent-review conclusion.

**Current control:** B2 implementation remains historical-complete and additive, and its route remains non-default. The backend reconciliation repairs are pushed at `d1f25f6`, and the held-back web/CI reconciliation is complete with fresh exact-diff approval. The historical B2 approval remains revoked. A2 is next active and **NOT STARTED**. B3–B6 remain gated, and customer publishing/public-pilot access remain disabled.

### Blocked later B packages

The following packages are preserved for traceability but are not currently unblocked. B3 has completed B2 but still waits for provider-capability fixtures; B4 waits for its architecture/authorization boundary; B5 waits for B4 and frozen publication/metric schemas; B6 waits for A4, A5, and B5. No completed B2 work defines those contracts.

### Task B3: Approval domain, UX, and workflow contracts

**Objective:** Implement exact revision/action approvals and an approval UX without waiting for Temporal.

**Implementation guidance:** Add immutable requests/decisions; publish `ApprovalEnvelope`; support rejection/resubmission/expiration; and use a fake `WorkflowPort` until A4.

**Dependencies:** B2 and provider-capability fixtures.

**Tests:** Eligible actor, stale revision, duplicate decision, rejection/resubmission, expiry, fake workflow contract, keyboard, and focus.

**Demo:** Submit, reject, revise, and approve content against the fake workflow.

**Dependency relation to A4:** B3 may be completed before A4 by using the frozen fake workflow contract; A4 later replaces that fake.

### Task B4: Model Gateway, bounded agent, and evaluations

**Objective:** Implement a structured, budgeted, restricted recommendation path and its evaluation corpus.

**Implementation guidance:** Add model/prompt registries, run provenance, usage/cost, tool restrictions, `RecommendationAgent`, fixture inputs, and quality/evidence/safety evaluators.

**Dependencies:** Initial architecture and authorization contracts.

**Tests:** Schema, timeout/fallback, budget, tool authorization, evidence, provenance, cost, and evaluation thresholds.

**Demo:** Compare two allowed model configurations on the same fixture set.

**Dependency relation to A5:** B4 may be completed before A5 by consuming frozen provider and metric fixtures.

### Task B5: Brand context, signals, learning, and closed-loop UX

**Objective:** Build the intelligence loop against fixtures before replacing them with real publication and metric contracts.

**Implementation guidance:** Add versioned brand context, protected confirmed facts, one attributed signal source, recommendation evidence, user-reviewed learning proposals, active memory, and a product timeline.

**Dependencies:** B4 and frozen publication/metric schemas.

**Tests:** Fact protection, provenance, stale evidence, insufficient evidence, acceptance/rejection, supersession, recommendation before/after, isolation, and accessibility.

**Demo:** Accept a lesson from fixture metrics and show a changed recommendation.

**Dependency relation to A5:** B5 may begin only after publication and metric schemas freeze; final provider and metric integration follows A5.

### Task B6: Integrated E2E, product evidence, and review package

**Objective:** Replace fakes, prove the full user journey, and document limits accurately.

**Implementation guidance:** Integrate real contracts one boundary at a time; add capability/freshness/workflow/evidence UI; complete accessibility and authenticated E2E; generate evaluation evidence; and document blocked capabilities.

**Dependencies:** A4, A5, and B5.

**Tests:** Complete E2E, workspace isolation, degraded provider states, reconciliation states, accessibility, evaluation thresholds, and browser security.

**Demo:** Complete the staging loop and present the product/intelligence evidence package.

**Dependency relation to A6:** B6 preparation may be sequenced before A6, but the final integrated run requires A6 completion.

## Shared Tasks

### Task S1: Scope, acceptance, and contract workshop

**Objective:** Prevent continuous cross-track dependency and scope drift.

**Implementation guidance:** Freeze the E2E scenario, shared contracts, file ownership, provider assumptions, simulator cases, and integration checkpoints.

**Dependencies:** Approved plans.

**Tests:** Schema examples validate and fake producers/consumers pass.

**Demo:** The owner can run each legacy track independently against the same fixtures in dependency order.

### Task S2: Temporal readiness

**Objective:** Ensure the single owner can diagnose Temporal behavior and an independent reviewer can reproduce the evidence.

**Implementation guidance:** The owner runs and explains replay, retries, Signals, and ambiguous effects; an independent reviewer then reproduces one failure scenario from the runbook.

**Dependencies:** Test and worker skeleton.

**Tests:** Every readiness case from the companion plan.

**Demo:** The owner can terminate, restart, and explain the workflow without causing a duplicate effect, and the reviewer can reproduce the evidence.

### Task S3: Publication fault-injection checkpoint

**Objective:** Integrate Content/Approval with Publishing only after isolated contract suites pass.

**Implementation guidance:** Replace content and approval fakes, run the complete fault matrix, and preserve unresolved ambiguity as a blocker.

**Dependencies:** A4 and B3.

**Tests:** Stale approval, duplicate Activity, remote success/local crash, partial thread, and unknown outcome.

**Demo:** One exact approved simulated publication survives injected failure.

### Task S4: Measured closed-loop checkpoint

**Objective:** Replace metric fixtures with real contract output without changing intelligence semantics.

**Implementation guidance:** Compare fixture/live schemas; run recommendation before metrics; ingest metrics; accept one lesson; rerun recommendation; and explain the change.

**Dependencies:** A5 and B5.

**Tests:** Cross-module E2E, audit correlation, and before/after evidence.

**Demo:** Show the exact accepted evidence responsible for the recommendation change.

### Task S5: Security and operational review package

**Objective:** Make high-risk behavior independently reviewable.

**Implementation guidance:** Package architecture, tenant tests, migration evidence, OAuth threats, replay tests, publication faults, credential handling, budgets, restoration evidence, known risks, and deferred scope.

**Dependencies:** A6 and B6.

**Tests:** Checklist completeness and reproduction by an independent reviewer.

**Demo:** The owner follows the runbooks, and the independent reviewer reproduces the evidence.

### Task S6: Independent review and pilot decision

**Objective:** Prevent staging success from being mistaken for customer readiness.

**Implementation guidance:** Obtain focused review; classify findings; resolve critical/high findings; record accepted residual risks; and enable pilot flags only after written approval.

**Dependencies:** S5 and an independent reviewer.

**Tests:** Regression tests for every corrected finding.

**Demo:** Produce a signed pilot decision with evidence and rollback ownership.

## Checkpoints

### Checkpoint 0: Safety

- Backend route and tenant regressions pass.
- Browser token and persisted-state regressions pass.
- Unsupported provider claims are removed or degraded.

### Checkpoint 1: Contracts and readiness

**Historical Gate 1 evidence:** The completed evidence and verdict below retain their original A/B labels and parallel-start wording as provenance. The current one-active-package sequence supersedes that historical parallel authorization.

Checkpoint 1 freezes the initial cross-track contracts required to start A2/B2: `ConnectSessionResponseV1`, `AuthorizationContextV1`, `WorkspaceSummaryV1`, `BrandSummaryV1`, and `WhiteLabelSummaryV1`. Later contracts in the ownership table freeze immediately before their first dependent work package; this avoids inventing provider, publication, approval, metric, recommendation, or learning behavior prematurely.

- Shared schemas validate.
- Fakes and real stubs pass the same contracts.
- Both developers pass Temporal readiness.
- PostgreSQL and frontend tests run meaningfully in CI.

#### Checkpoint 1 role-swap evidence - 2026-08-23

| Exercise | Operator evidence | Independent diagnostician evidence | Role swap |
|---|---|---|---|
| Lost Activity response, retry, worker replacement, duplicate Signals, and replay | Developer A ran `python -m pytest -q tests/temporal_readiness/test_temporal_readiness.py::test_retry_restart_replay_signal_timer_and_safe_history`: 1 passed in 12.77s; two attempts, one logical effect, two Signal deliveries, and replay without failure. | Developer B explained that Activity retry re-executes side-effecting code, workflow replay rebuilds state from history, and the stable operation ID reconciles remote success after a lost response. | Developer B then operated the same scenario with `pytest ... -v`: 1 passed in 13.26s. Developer A diagnosed the same history and identified effect cardinality or divergent remote IDs as duplicate-effect evidence. |

The exercise uses only the in-memory simulator and local Temporal test environment. It proves graceful worker replacement after Activity completion, not an operating-system crash during an in-flight Activity or durable provider-side idempotency.

Migration evidence for this checkpoint is an isolated PostgreSQL upgrade/downgrade/re-upgrade, one coordinated Alembic head, and A1 PostgreSQL integration tests. Blanket `alembic check` metadata parity is not retroactively added to this gate; known legacy model/schema drift remains migration-reservation work for A2 and must not be patched by rewriting shared historical migrations.

#### Checkpoint 1 gate verdict - 2026-08-23

**PASS. A2 and B2 are unblocked to start in parallel under the dependency and ownership rules in this plan.** This verdict covers the shared Gate 1 contract/readiness boundary only; no A2/B2 production implementation is included in the Gate diff.

Final evidence:

- Canonical OpenAPI generation is idempotent. The generated authorization operation requires `path.workspace_id`, shared TypeScript compiles, and real stubs/web fakes conform to the versioned contracts. Final SHA-256 values are `232E9510ED6331D12E6516D743950B2CA5834DC49A206C2443F310DB7A2796F6` for `openapi.json` and `F511B3EFC62521096A4F4D0CB79C8FC94E26DA9753FEC751842D78ACC8CFB4FA` for `src/index.ts`.
- The PostgreSQL-backed non-Temporal API suite passed 218 tests while reporting 55% whole-app coverage. The explicit A1 safety gate passed 34 tests at 66.05%, above the unchanged 60% threshold. Temporal readiness passed all 4 tests.
- The isolated PostgreSQL 18 database completed upgrade to head, downgrade to base, and re-upgrade; database and script heads both resolved to `011_idempotency_reconnect`. The protected historical migration remains byte-identical to `HEAD`.
- All 17 AI tests passed. Whole-package coverage remains visible at 38%, while the five directly tested engines pass the separate unchanged 60% aggregate gate at 72%. Strict mypy passes all 49 source files with the package configuration explicitly loaded; API and AI Ruff checks pass without prompt-literal changes.
- Frontend evidence remains green: lint has zero errors, typecheck passes, all 36 unit tests pass, the production build generates 22 routes, and both B1 Playwright cases pass.
- Final whole-worktree semantic review found zero blockers and confirmed that A2/B2 production work has not started. Two missing edge-case regression tests remain recorded as low, non-blocking follow-up debt: ambiguous multi-profile brand degradation and full-name timing output.

These are local CI-equivalent results, not an actual GitHub Actions run. Docker Desktop was unavailable, so migration/PostgreSQL evidence used a disposable local cluster that was stopped after validation. No live provider call, deployment, commit, or staging action occurred.

### Checkpoint 2: Tenant and Content

- Real authorization replaces the frontend fake.
- Content remains isolated between workspaces.
- Backfill reconciliation is clean.

### Checkpoint 3: Approved publication

- Exact revision approval reaches Temporal.
- The simulator fault matrix passes.
- Unknown outcomes are never blindly retried.
- Live X publication remains manually gated.

### Checkpoint 4: Metrics and intelligence

- Fixture and live metric schemas match.
- Freshness is visible.
- Agent evaluations pass.
- Provider/model costs remain inside budgets.

### Checkpoint 5: Closed loop

- Accepted evidence changes a recommendation.
- Full audit correlation exists.
- Authenticated E2E passes.
- Limitations are accurate.

### Checkpoint 6: Pilot

- Independent review is complete.
- Required findings are resolved.
- Restore and incident exercises pass.
- Customer flags remain off until written approval.

## Review and change-control rules

- Write a failing behavioral test or executable acceptance case first where practical.
- Obtain independent delegated semantic review for every nontrivial or high-risk package.
- Give reviewers exact commands and controlled environment requirements so they can reproduce evidence.
- Complete contract review before changing both producer and consumer.
- Separate generated output from authored changes where practical.
- Isolate migrations from unrelated refactoring and hold one reserved slot.
- Provider SDK calls do not appear in domain or UI code.
- Every workflow change includes a replay test.
- Every tenant change includes a cross-tenant negative test.
- Every external-effect change includes duplicate and unknown-outcome tests.
- Every agent change includes an evaluation delta.
- Never disable a required test to force completion.
- Record known limitations immediately.

## Migration coordination

1. Reserve one migration slot at a time; completed B2 used revision 012 from sole head 011. The pushed backend repairs at `d1f25f6` include revision 013 as the sole child of 012. The reconciliation cycle is complete. A2 is next active but has not reserved or created a migration and remains explicitly **NOT STARTED**.
2. The active package specifies schema invariants before implementation.
3. The single owner coordinates revision ordering and PostgreSQL validation.
4. Every migration includes upgrade, downgrade, re-upgrade, sole-head, and routing/rollback evidence.
5. Backfills are resumable and idempotent when their package introduces them; B2 introduces no backfill.
6. Reconciliation queries ship with migrations that require reconciliation.
7. Destructive contraction happens only after a later rollback window.
8. Never rewrite a historical migration.

## Provider Cost Controls

- Live provider calls are disabled by default.
- CI receives no live provider credentials.
- Every live test requires a manual environment gate.
- X has per-run, daily, and monetary limits.
- LinkedIn remains a capability probe unless access is independently verified.
- Fixtures are sanitized before storage.
- Provider responses containing secrets or customer data are never committed.
- Usage and cost are reviewed at each checkpoint.

## Learning Allocation

The single owner maintains working knowledge across these areas:

- Tenant isolation.
- OAuth threats.
- Transaction and outbox principles.
- Idempotency versus exactly-once claims.
- Temporal replay and Activity retries.
- Provider capability negotiation.
- Test-credential handling.
- PostgreSQL, Alembic, and SQLAlchemy transaction boundaries.
- Next.js server/client boundaries, authenticated caching, and workspace isolation.
- Content and Approval domain modeling, evidence UX, accessibility, and authenticated E2E.

At each readiness gate, the owner reserves explicit time for the named proving exercise. An independent reviewer must reproduce high-risk evidence from the runbook before the package advances.

## Blocker Policy

1. Replace a missing dependency with an agreed fake when possible.
2. Resolve unclear contracts before implementation.
3. Choose fail-closed behavior for security, tenancy, migrations, and external effects.
4. If the owner and independent reviewer cannot explain a high-risk design, record it as blocked rather than guessing.
5. If Temporal readiness fails, continue non-workflow modules and seek help.
6. If provider capability is unavailable, return a degraded state rather than adding an unofficial workaround.
7. Do not hide blockers to preserve an estimate.

## Capacity Forecast

No weekly capacity is assumed for the single owner. Forecasts are recalculated from observed package throughput after each review gate.

- Safety demonstrations should appear in the first few cycles.
- Workspace and Content demonstrations should precede provider completion.
- Simulated approval/publication must precede live X publication.
- Reforecast after Temporal readiness and the first real X capability probe.
- Treat the staging schedule as provisional until measured single-owner throughput exists.
- Independent review and remediation add an external calendar dependency.

## Definition of Done

A work package is done only when:

- Its objective works through a user-visible or operational path.
- A behavioral test was written first or an executable acceptance case proves the change.
- Success, failure, and tenant behavior are covered.
- API/event contracts are versioned.
- Workflow changes have replay coverage.
- Tenant changes have cross-tenant negative coverage.
- External-effect changes have duplicate and unknown-outcome coverage.
- Agent changes include evaluation deltas.
- Audit and telemetry are present where applicable.
- Provider/model costs are bounded where applicable.
- Documentation states actual capabilities and limitations.
- No test is disabled to force completion.
- No unused infrastructure or orphan implementation remains.
- An independent reviewer can reproduce the demo from the runbook.
- Integration evidence is retained.
- Deferred work is explicitly recorded rather than implied complete.
