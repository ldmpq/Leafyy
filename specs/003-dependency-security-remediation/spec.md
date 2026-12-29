# Feature Specification — SPEC-003 Dependency Security Remediation

**Feature Branch** — `003-dependency-security-remediation` (proposed)
**Created** — 2026-12-29
**Status** — Draft
**Input** — [SEC-1 roadmap](../../docs/spec-kit-roadmap.md) and [S1–S5 assessment and release matrix](../../docs/security-and-release-readiness.md).

## User Scenarios & Testing

### User Story 1 - Select the next safe batch (Priority P0)

As a security reviewer, I need current evidence for each affected path so I can prioritize the most consequential exposure.

**Why this priority** — SEC-1 blocks release. Historical totals cannot identify today's actionable paths.

**Independent Test** — Reconcile both application areas against dated findings and prior decisions without installing anything.

**Acceptance Scenarios**

1. Given one advisory on several paths, when counted, it appears once with every affected path and exposure retained.
2. Given prior fixes or deferrals, when ranking candidates, exclude completed work unless current evidence shows renewed exposure. Retain unresolved risks explicitly.

### User Story 2 - Verify one controlled remediation (Priority P0)

As a release reviewer, I need proof that an approved batch removes its targets without disrupting learning, access or startup.

**Why this priority** — A lower total alone cannot establish compatibility or integrity.

**Independent Test** — Compare a proposed batch with its approval, before-and-after evidence and clean installation results.

**Acceptance Scenarios**

1. Given no approval or unexpected changes, when evaluating the batch, stop and report the difference before proceeding.
2. Given a remaining target, new serious risk or regression, when reviewing results, reject the candidate and retain the prior verified snapshot.
3. Given a passing batch, when recording acceptance, distinguish resolved paths from remaining release blockers.

### Edge Cases

Incomplete or conflicting audit data leaves the baseline unverified. If no compatible fix exists, deliver the assessment and escalation only. Windows convergence establishes local acceptance only. Linux evidence follows separately approved PR delivery. Missing platform evidence blocks final acceptance and merge approval.

## Requirements

### Functional Requirements

- **FR-001** — Record revision, manifest and lockfile hashes, audit date, source and tool versions. Compare full and production-only results for backend and frontend. Treat 67 to 62 unique advisories as historical only.
- **FR-002** — Trace each advisory through direct and transitive parents, installed or locked version, affected range, severity, runtime or tooling exposure and supported fix. Rank critical then high risks first, documenting reachability and uncertainty.
- **FR-003** — Reuse S1 API, S2 tooling, S3 client and S4 parser/build priorities (P0), with S5 residual work P1. Coordinate shared paths once. Preserve SEC-1C-01 and SEC-1C-03 integrated by PR #20. Keep SEC-1C-02 (Vite/Rolldown/WASM) deferred without exemption unless new upstream evidence warrants review. Assess pending SEC-1C-04 through SEC-1C-06 without assuming a fix.
- **FR-004** — Group compatible paths by shared parent and verification needs. Propose at most one smallest effective batch with exact versions, rationale, expected changes, compatibility checks and rollback. Obtain explicit owner approval before installation or implementation. Stop for renewed approval on scope drift. No forced upgrades, overrides, manual lockfile patches, unauthorized downgrades or substitutions.
- **FR-005** — Verify package origins, integrity, parent chains and reproducible clean installations on Windows and Linux. Preserve existing behavior, security contracts and startup protections. Compare both audit modes and run affected checks, full regression and CI on the exact candidate.
- **FR-006** — Record remaining risk by path with evidence, mitigation or exclusion rationale, owner, review trigger and release impact. Keep unresolved or unverified blockers open pending Security and Operations approval.

### Key Entities

- **Finding** — One advisory linked to all affected paths and their dispositions.
- **Batch** — A bounded change set linked to approval, verification and rollback evidence.

## Success Criteria

### Measurable Outcomes

- **SC-001** — All four audit views reconcile to one dated inventory. Every critical and high path has a ranked decision and supporting evidence.
- **SC-002** — At most one batch proceeds with prior approval. Zero unexplained changes or integrity discrepancies remain across both platforms.
- **SC-003** — Every approved target clears all relevant paths with zero new advisory IDs or newly affected paths at any severity in any of the four views. Every residual path has a documented disposition.
- **SC-004** — For a changed candidate, all 428 original tests (378 backend and 50 frontend), 47 separate compiled startup checks, affected compatibility checks and required quality gates pass without skips or weakened assertions.

## Assumptions

The assessment can proceed independently of installation approval. Batch acceptance requires current evidence and does not close SEC-1, SEC-2 or any other P0 gate. Application redesign, schema changes and deployment are outside scope.
