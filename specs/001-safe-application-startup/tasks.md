# Tasks: SPEC-001 — OPS-1 Safe Application Startup

[Specification](spec.md) · [Plan](plan.md) · [Launch contract](contracts/startup.md) · [Validation guide](quickstart.md)

## Format and paths

IDs follow execution order. Story labels match spec.md. Backend paths start at the
repository root. Documentation paths are relative to this file. All tests precede
application edits. No parallel edits are scheduled because the stories share files.

## Phase 1: Setup

- [X] T001 Confirm approval and an active dedicated SPEC-001 feature branch before editing any backend files. Stop on main or unexpected changes. Record baseline status and hashes for docs/leafyy-report.vi.md and docs/repository-analysis.md. Preserve both and exclude them from staging, commits and PRs. Verify existing tools in backend/package.json and discovery in backend/vitest.config.mts against plan.md without installing anything.

## Phase 2: Foundational regression tests

- [X] T002 Build the isolated launcher in backend/tests/infrastructure/startup.test.ts and backend/tests/fixtures/startup-preload.cjs per quickstart.md. Reuse backend/tests/fixtures/env.fixture.ts. Guard driver and network access before imports, stub the prerequisite, intercept listen on loopback and clean up each child. Fail closed on missing guards, timeouts or missing observations. Implement data-model.md Observation.caseId, Observation.exitStatus, Observation.events, Observation.health and Observation.leaks. Require the quickstart.md guard, interception and detector controls in each mode. Prove guards fail closed and scan both streams through close for markers and fragments on every case, including baseline, without printing them.
- [X] T003 Capture US3 baseline outcomes in backend/tests/infrastructure/startup.test.ts for explicit and default development, missing local secret, test and production success and refusal, and unknown mode. Use synthetic local files only. Confirm baseline assertions pass before proceeding (FR-006, SC-004).
- [X] T004 Add US1 contract regressions in backend/tests/infrastructure/startup.test.ts for all 14 SC-001 cases in quickstart.md plus surrounding URL whitespace and file-only staging. Assert status 1, safe field and category, no fallback, zero prerequisite calls, listens, requests or ready signals. Assert zero application leaks (FR-001–004, SC-002).
- [X] T005 Add US2 cases in backend/tests/infrastructure/startup.test.ts for fresh boundary success, both supported schemes, corrected restart and marked import, prerequisite and bind errors. Assert event order, one readiness signal and GET /health success only on valid launches. Expect one safe failure, status 1 and no readiness otherwise. Add paired production and staging failure cases per contracts/startup.md. Run the new source cases once, confirming field-specific assertions reject blanket staging refusal and any failing tests reflect missing behavior, never harness faults (FR-004–005, SC-002–003).

## Phase 3: User Story 1 — Refuse unsafe staging startup (P1, MVP)

**Independent check** — All 14 invalid launches refuse safely and identify a fault.

- [X] T006 [US1] In backend/src/config/env.ts reuse Zod and apply data-model.md Launch.selector, Launch.mode, Launch.settings, Settings.DATABASE_URL, Settings.JWT_ACCESS_SECRET, Settings.JWT_REFRESH_SECRET and Settings.defaults before service imports. Skip dotenv for explicit staging. Emit only data-model.md Outcome.field and Outcome.reason on refusal. Check startup mode branches against contracts/startup.md for production protections (FR-001–004).
- [X] T007 [US1] In backend/src/server.ts move configuration, database and app imports in that order inside guarded startup. Validate before either service import. Implement data-model.md Launch.outcome, Outcome.state and Outcome.reason for import failure and early refusal. Run the refusal and import-failure subset of T004–T005. Require zero database and app imports on invalid configuration, safe diagnostics and passing controls before MVP acceptance (FR-001–004, SC-001–002).

## Phase 4: User Story 2 — Confirm a corrected launch (P1)

**Independent check** — A fresh or corrected launch serves health only after prerequisite
success. Failures disclose no input or debug details.

- [X] T008 [US2] In backend/src/server.ts complete data-model.md Outcome.state and Outcome.reason for the read-only prerequisite, synchronous and asynchronous bind errors and readiness. Announce ready once after listening. Run remaining T005 cases, including paired production and staging failures, corrected relaunch and positive interception evidence in backend/tests/infrastructure/startup.test.ts (FR-003–005, SC-002–003).

## Phase 5: User Story 3 — Preserve development and test startup (P2)

**Independent check** — The three development outcomes and test and production controls
match T003 without staging-only requirements.

- [X] T009 [US3] Compare T003 baseline with one targeted source run of backend/tests/infrastructure/startup.test.ts compatibility cases and backend/tests/infrastructure/isolation.test.ts. Check defaults, file loading and rejection behavior. Correct only proven regressions in backend/src/config/env.ts or backend/src/server.ts and repeat affected cases after fixes (FR-006, SC-004).

## Phase 6: Polish and final acceptance

- [X] T010 Follow quickstart.md for test typechecking, one full backend source regression and one fresh compiled replay of backend/tests/infrastructure/startup.test.ts. Verify actual entry identity, guard controls, import order, production parity, positive stub and listener evidence and leak detector controls separately in each mode. Stop on missing observations, skips, failures, leaks or external contacts.
- [X] T011 Compare safe T010 evidence against specs/001-safe-application-startup/spec.md FR-001–006 and SC-001–004. Require 14/14 refusals, zero application leaks, both successful launches, operational refusal, baseline parity and zero live calls per mode. Complete remaining full regression gates on the exact candidate before integration. Review the diff, verify dedicated branch and unchanged hashes and Git status for docs/leafyy-report.vi.md and docs/repository-analysis.md. Exclude both from delivery. OPS-1 stays P0 pending Security and Operations review.

## Dependencies & Execution Order

T001 → T002 → T003 → T004 → T005 → US1 (T006–T007) → US2 (T008)
→ US3 (T009) → T010 → T011. T005 is the last gate before application edits.
US2 depends on guarded startup. US3 checks both shared paths.

## Implementation Strategy

US1 is the first review checkpoint. Use targeted tests during development and reuse
T010 evidence in T011 only for the unchanged candidate. Repeat affected checks after
corrections and refresh final evidence if the candidate changes. Keep shared edits
sequential. No new dependencies, schema changes, live services or Git delivery are included.

## CV-01–03 acceptance evidence

One exceptional correction cycle. No additional implementation tasks.

- **CV-01 · T004, T006, T007** — All six raw-control cases failed before validation
  changed. LF, CR, tab, unit separator, DEL and next line now fail before service
  imports in both modes. The original 14 refusal cases and valid launches still pass.
- **CV-02 · T002, T005** — Separate guarded child processes wrote synthetic samples
  to stdout and stderr. Full, partial and nested split-write samples were detected on
  the selected pipe only. Missing guards prevented entry. No application leak detected.
- **CV-03 · T007–T009** — Typed CommonJS loads retained. Both entries demonstrated
  configuration refusal before service loads, ordered prerequisite and bind events,
  safe failures, valid health checks and unchanged non-staging outcomes.
- **T010–T011** — 19 targeted checks, 266 backend tests including 47 source startup
  tests, 47 compiled startup tests and 50 frontend tests passed. Typechecks and builds
  passed. Frontend retained 61 lint warnings and the bundle-size warning. All 9,799
  application and test inputs matched the isolated snapshot after regression.
  OPS-1 and all P0 release blockers remain open.

- SPEC001-D01: Allow exactly one exceptional correction cycle.
- SPEC001-D02: Fix raw URL validation and add regression tests.
- SPEC001-D03: Add end-to-end leak detector positive controls.
- SPEC001-D04: Reconcile CommonJS bootstrap with the technical plan.
- SPEC001-D05: Rerun quality gates and convergence on the corrected candidate.
