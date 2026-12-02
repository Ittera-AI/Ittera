# Solo-owner full-B2 scope decision ledger

## Loop 0: frame

**Decision:** We will choose full B2 as the current single-owner package, implemented as an additive, non-default workspace Content strangler slice.

**Options:** (A) implement only B2a/backend contracts, (B) implement full B2, (C) implement B2 through B6, (D) do nothing, or (E) decide later.

**Reversibility:** [Assumed] This is a two-way door because the route and API mount remain non-default, the migration is additive and downgradeable, and the legacy Content path remains intact. Persisted canonical B2 data would need export or explicit acceptance before downgrade.

**Cost of delay:** [Reported: user] The project now has one owner and the requested outcome is to merge the prior tracks and continue implementation. [Reported: Gate 1 record] B2 is unblocked. Delaying leaves no canonical workspace Content slice against which A2 can integrate.

**Decision maker and affected people:** The repository owner decides and operates the result. Future reviewers and later A2/B3–B6 implementers must reproduce its boundaries.

**Presumed answer:** Full B2.

**Loop 0 delta:** The choice is framed as a reversible scope decision, not permission to implement downstream packages.

## Loop 1: weighted comparison

Weights were fixed before scoring. The tiebreak is **dependency correctness**.

| Criterion | Weight |
|---|---|
| Satisfies the explicit owner request | Critical |
| Preserves dependency and contract correctness | Critical |
| Produces an independently useful/testable slice | Important |
| Limits rollback and legacy risk | Important |
| Fits one-owner execution capacity | Nice |

| Option | What must be true | Request | Dependencies | Useful slice | Reversibility | Capacity | Cost if wrong |
|---|---|---|---|---|---|---|---|
| A: B2a only | A backend-only handoff must satisfy the current request | Low, [Reported: user] full B2 was approved | High, [Measured: approved design] no B3 contract is needed | Medium | High | High | The owner still lacks the requested usable B2 workflow |
| B: full B2 | Backend, contracts, workspace shell, isolated state, accessible UI, and mocked journey can remain additive | High, [Reported: user] | High, [Measured: approved design] Gate 1 boundaries suffice | High | High | Medium | A broad package may overrun or expose integration gaps |
| C: B2–B6 | A-owned provider/publication/metric contracts are already frozen | Low | Low, [Measured: execution plan] those contracts are not frozen | High only if completed | Low | Low | Premature contracts could corrupt later architecture and external-effect safety |
| D: do nothing | Current legacy behavior is adequate | Low | High | Low | High | High | No progress toward canonical tenancy/content |
| E: decide later | New evidence is likely to change scope soon | Low | Medium | Low | High | High | Repeats planning while Gate 1 remains unused |

**Loop 1 delta:** Full B2 leads because it is the smallest option that satisfies the explicit request and creates an end-to-end useful slice without inventing A-owned contracts.

## Loop 2: disconfirm the presumed answer

### Pre-mortem

Six months later full B2 failed because its breadth hid tenant leaks, generated contracts drifted, revision concurrency worked only on SQLite, and the non-default route quietly became coupled to legacy state. Cheap checks available now are fail-closed architecture fixtures, same-principal two-workspace API tests, real-PostgreSQL CAS tests, generated idempotence, and delayed-response browser/store tests.

### Disconfirming evidence sought

- [Measured: approved plan] Full B2 spans backend, persistence, contracts, provider/context, state, UI, accessibility, and browser tests. This is materially larger than B2a.
- [Measured: repository baseline] The legacy Content path is mutable and cannot be reused as the canonical aggregate.
- [Reported: Gate 1 evidence] Authorization contracts and readiness passed, but no A2/B2 production behavior exists.
- [Assumed] One owner can sequence this work safely only with one active package and contract-first gates.

### Steelman the least-favoured viable option

B2a would reduce blast radius, freeze the snapshot and API contracts early, and give A2 a backend target sooner. It would be the right choice if the owner asked for a backend integration seam or if frontend authorization races could not be isolated without A2.

### Bias check

- **Sunk cost:** Prior two-track planning does not justify preserving two-owner execution.
- **Recency/availability:** Gate 1 success does not prove B2 concurrency or tenant isolation.
- **Authority/consensus:** The approved design is evidence of review, not runtime evidence.
- **Novelty:** The feature module is selected for boundaries, not because a new module is inherently better.
- **Familiar-tool bias:** No new framework is introduced; existing FastAPI, SQLAlchemy, Next.js, Zustand, Vitest, and Playwright remain.

### Re-score

Full B2 capacity moves from Medium to **Low/Medium** after acknowledging the full verification matrix. B2a useful-slice score moves from Medium to **Medium/High** because it would create a valid integration seam. The decision does not change because explicit scope satisfaction and end-to-end usefulness are weighted above capacity, and full B2 remains reversible.

**Loop 2 delta:** The chosen option gains an execution tripwire and strict phase boundary; B2a is retained as the fallback shape if the tripwire fires.

## Loop 3: commit

**Decision:** Implement full B2 now as Phase 1, then require an independent B2 review before A2. The deciding reasons are the explicit full-B2 request, Gate 1's frozen authorization boundary, and the ability to keep all new behavior additive and non-default.

**Confidence:** Medium. Passing real-PostgreSQL concurrency/migration tests and the complete two-workspace race journey would raise it to high.

**Tripwire:** Stop and re-scope to B2a if any change requires altering the frozen authorization contract, creating a second migration head, or inventing an unfrozen provider, publication, approval, metric, recommendation, or learning contract.

**Reversal:** Remove the non-default workspace web route and additive router mount, stop using the module, and downgrade revision 012 in a controlled environment. Legacy `/api/v1/content` remains available. Cost is loss or export of canonical B2-only data plus removal of generated consumers.

**Deliberately not doing:** B3–B6, A2+, provider calls, approval, scheduling, publishing, metrics, recommendations, learning, legacy Content migration, or default routing. The accepted consequence is that B2 uses current transaction boundaries and mocked web tenancy until A2/Checkpoint 2.

**Review events:** Independent B2 semantic review after Phase 1; A2/Checkpoint 2 integration review before default routing or backfill.

**Loop 3 delta:** The decision is committed with falsifiable stop conditions, an executable reversal, and named review gates.

Durable record: `docs/adr/002-solo-owner-full-b2-scope.md`.
