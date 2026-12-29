# Tasks: SPEC-002 — Safe Error Responses and Sanitized Logging

[Spec](spec.md) · [Plan](plan.md) · [Evidence](research.md) · [Contract](contracts/errors-and-logs.md) · [Validation](quickstart.md)

Backend paths start at the repository root. Module paths in the table are relative to
backend/src/modules. Each numbered entry represents one distinct site in research.md.

| Controller | Raw error field (T006) | Raw log (T007) | Text-based rejection → genuine status (T005) |
| --- | --- | --- | --- |
| auth/auth.controller.ts | — | L1 setupProfile | B1 register 400, B2 login 401, B3 getMe 404, B4 updatePassword 400, B5 setupProfile 404 |
| vocabulary/vocabulary.controller.ts | R1 detail | — | B6 missing 404, B7 duplicate 400 |
| srs/srs.controller.ts | — | — | B8 missing session 404, B9 ended session 400 |
| favorite/favorite.controller.ts | R2 toggle | L2 toggle, L3 list | — |
| topic/topic.controller.ts | R3 list | L4 list | — |
| translate/translate.controller.ts | R4 translate, R5 convert | — | — |
| quiz/quiz.controller.ts | — | L5 recommendations, L6 questions | — |

## Phase 1: Setup

- [X] T001 Confirm implementation approval per plan.md, SPEC-001 ancestry and a dedicated 002-safe-errors-logging branch before any backend edits. Stop on main, unexpected changes or hash mismatch. Record Git status and verify both personal files against the SHA-256 baselines below. Preserve and exclude both from delivery (FR-005, SC-004).

| Personal file | Expected SHA-256 |
| --- | --- |
| docs/leafyy-report.vi.md | 1A5B5B026B8F049DD916D595987C58E0E68B7FDD44E9D95C62BFD7AABEFA9F4D |
| docs/repository-analysis.md | D1629E2E0B6B28B3E7E7DD339447606D610E71B7D0101B9BB3DB1009476B80CF |

## Phase 2: Foundational tests before application edits

- [X] T002 Build isolated capture in backend/tests/infrastructure/sec2.test.ts per quickstart.md. Reuse backend/tests/fixtures/env.fixture.ts and backend/tests/helpers/database.mock.ts. Guard storage, startup, providers and external connections before imports. Use Supertest with real mounted routes and middleware. Check console argument shapes and independently capture actual process stdout and stderr via private child pipes through close, including Swagger initialization. Restore on every exit. Retain only data-model.md Observation.caseId and Observation.result (FR-004, SC-003).
- [X] T003 In backend/tests/infrastructure/sec2.test.ts prove each collector with distinct synthetic markers through a test-only loopback body, header and real child writes and console output through each process pipe, including split writes. Console mocks alone are insufficient. Require intended-channel detection, clean negatives and failure on disconnected capture. Then pin pre-edit successes and genuine failures for every contract row and mapped site, including status, content type, raw body shape, codes present or absent, safe text, headers, cookies, event counts and silent paths. Never snapshot secrets or lock in disclosures (FR-001, FR-002, FR-003, SC-002, SC-003).
- [X] T004 Add both stories' failing cases in backend/tests/infrastructure/sec2.test.ts before production edits. Exercise R1–R5 and L1–L6 through reached handlers, injecting storage, service and provider failures. Pair B1–B9 genuine outcomes with exact untyped copies, misleading prefixes and forged metadata. Include nested and cyclic causes, non-Error throws, hostile serializers, CR/LF, malicious field names, malformed and unmatched paths and errors after headers. Pair genuine parser failures with matching forged metadata thrown by business operations. Pin updatePassword missing user (500) separately from invalid password (400) and profile absence (404). Run the focused suite before edits. Apply quickstart.md pre-edit RED rules to every confirmed defect including boundary leaks. Require independently identifiable site assertions even when parameterized, green baseline and controls, and attributable failures beyond control checks (FR-001–005, SC-001–003).

## Phase 3: US1 — Safe, actionable errors (P1, first checkpoint)

**Independent test** — T003–T004 response cases must preserve genuine statuses and
return safe fallbacks for impostors, with zero markers in raw bodies or headers.

- [X] T005 [US1] Replace B1–B9 text matching with operation-specific trusted outcomes in backend/src/modules/auth/auth.service.ts, backend/src/modules/vocabulary/vocabulary.service.ts and backend/src/modules/srs/srs.service.ts and their paired controllers above. Apply data-model.md Rejection.kind and PublicFailure.status. Keep existing AuthError, mapAuthError, DeckAccessError and generic fallbacks. Preserve the sanitized shared 500 INTERNAL_SERVER_ERROR for updatePassword missing user. Verify targeted classification and auth cases including expired 401 without code, TOKEN_EXPIRED disabled, refresh rejection, typed-only 503 and unchanged session behavior (FR-002, FR-003, SC-002).
- [X] T006 [US1] Apply data-model.md PublicFailure.body and PublicFailure.headers to R1–R5 in the mapped controllers. Keep each string error key with the existing safe message. In backend/src/app.ts require trusted request-stage provenance for parser mappings. Test genuine parser, routing and static outcomes against forged business metadata (sanitized 500). Prevent unmatched API path reflection while preserving HTML 404, OPTIONS, protective headers and shared handling after headers are sent. Change backend/src/shared/middlewares/validate.middleware.ts only for demonstrated reflection. Run remaining targeted response cases including safe guidance, ownership, two-account denial and zero unauthorized writes (FR-001–003, FR-005, SC-001, SC-002).

## Phase 4: US2 — Private diagnostics (P1)

**Independent test** — T003–T004 log cases require exact safe event counts, no forged
events or markers on either stream and no output on previously silent paths.

- [X] T007 [US2] Replace raw arguments at L1–L6 in the mapped controllers using the existing console level and data-model.md Diagnostic.event, Diagnostic.status and Diagnostic.category per contracts/errors-and-logs.md. Preserve the shared request_error mapping. Never traverse exceptions or accept untrusted fields. Remove the filesystem path from backend/src/config/swagger.ts while keeping the endpoint count. Defer targeted verification to T008 (FR-004, FR-005, SC-001, SC-003).
- [X] T008 [US2] Run one combined targeted pass of log, capture and affected response cases in backend/tests/infrastructure/sec2.test.ts against all six sites, shared failures and Swagger output. Verify onboarding 404 versus 500, allowlisted fields, no extra arguments, no second response after headers and zero marker hits outside controls. Match post-fix outcomes to each T004 RED case using T005–T006 evidence for unaffected responses (FR-004, FR-005, SC-001, SC-003).

## Phase 5: Final acceptance

- [X] T009 Follow quickstart.md on one isolated final candidate. Run backend test typecheck, full backend regression, build and frontend quality (includes lint, test typecheck, tests and build), preserving all 266 backend and 50 frontend tests plus new cases. Replay backend/tests/infrastructure/startup.test.ts against fresh compiled output separately (47 cases). Require no skips or weakened assertions. Verify all contract rows, R1–R5, L1–L6, B1–B9 and FR-001–005 against SC-001–004. Record candidate identity, counts, warnings and limitations. Review diff, branch and both T001 hashes and exclusions. Keep SEC-2, OPS-1 and all P0 gates open pending required reviews.

## Dependencies & Execution Order

T001 → T002 → T003 → T004 → US1 (T005–T006) → US2 (T007–T008) → T009.
T001–T004 block all application changes. US1 and US2 share controllers and capture
state, so keep edits sequential. During US1 checks compare the status table read-only.
During US2 checks review the event allowlist read-only. No parallel writers.

## Implementation Strategy

US1 is the first review point. Both stories are required for acceptance. Use focused
cases during edits and one final regression pass. Reuse existing mechanisms. No new
logger, dependencies, schema changes, live services, deployment or Git delivery.

### Acceptance evidence

- T001–T002 used branch `002-safe-errors-logging` from `b3017ea093ae9096f22348e535fe5552b714bb7b` with SPEC-001 integrated. Both personal SHA-256 values matched T001 and the files remain untracked.
- SPEC002-D06 authorized one exception after both standard cycles. The exception was used once. No cycles remain.
- SPEC002-D07 limited the correction to Swagger CSS 412/416 expectations. Both existing static cases passed against unchanged code. The probe confirmed `text/css; charset=utf-8` with JSON bodies. Tests retain status, parsed body, range and length headers, disclosure checks and strict API JSON checks.
- SPEC002-D08 required a pre-fix rerun. T003–T004 recorded 62 passing and 50 failing cases. Compatibility and actual API, stdout and stderr controls passed. Independent failures covered R1–R5 response leaks, L1–L6 raw arguments and B1–B9 copied business messages, including B8 exact match. Forged parser and URI metadata, nested diagnostics, Swagger path and unmatched API reflection also failed.
- SPEC002-D09 authorized resuming T003–T009 after reconciliation. T005, T006 and T008 passed 70, 26 and 53 selected checks respectively, with overlap. T007 retained console levels and fixed event, status and category fields.
- T009 verified 9,801 backend and frontend inputs byte-for-byte twice. SHA-256 of sorted paths and contents was `2776771d87ee86bf98ab347799affb01290f1934332cc5992ac4d2da50d3bd7d`. Both test typechecks and builds passed. Backend passed 266 baseline plus 112 security tests, compiled startup 47 separately, and frontend 50, without skips. Frontend lint reported 61 existing warnings and zero errors. Build warnings concerned plugin timing and chunk size.
- FR-001–005 and SC-001–004 passed across all 20 sites with zero synthetic leaks outside controls. Genuine parser and business mappings, updatePassword missing-user 500, auth and ownership checks remain covered. Forged parser metadata returned sanitized 500. TOKEN_EXPIRED remains gated. Isolated evidence does not verify live systems. SEC-2, OPS-1 and all P0 gates remain open pending review.
