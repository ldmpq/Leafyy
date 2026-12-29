# Implementation Plan: SPEC-002 Safe Error Responses and Sanitized Logging

**Branch**: main during planning. Reserve 002-safe-errors-logging for implementation.
**Date**: 2026-12-29 | **Spec**: [SPEC-002](spec.md)

## Summary

Deliver both [SEC-2 outcomes](../../docs/spec-kit-roadmap.md#m1--open-p0-release-blockers)
together. Correct the local response and logging paths in [research](research.md).
Reuse shared protections and verify actual output, including errors after headers are sent.

## Technical Context

- **Language and platform** — Existing TypeScript 7 NodeNext/CommonJS Node service.
- **Dependencies** — Existing Express 5, Zod 4, console and authentication mappings.
- **Storage** — No persistence changes. Use isolated doubles for storage and providers.
- **Testing** — Vitest, Supertest, existing synthetic fixtures and Node child processes.
- **Performance** — Construct bounded fields. Never traverse arbitrary exception graphs.
- **Scope** — Five raw response fields, six raw module log calls, nine text-based
  rejection branches, API fallback and existing diagnostic boundaries. No client changes.
- **Constraints** — No authentication M2, packages, migrations, monitoring or deployment.

## Constitution Check

| Principle | Before design | After design |
| --- | --- | --- |
| I Product Consistency | Preserve D01–D12 | Pin public responses and success behavior |
| II Simplicity First | Target known gaps | Keep fixed mappings and existing console calls |
| III Architecture Integrity | Preserve existing layers | No new logger, storage or boundary service |
| IV Security by Design | No untrusted diagnostics | Test authentication, validation, ownership and authorization including cross-account denial |
| V Testing and Quality | Baseline 316 tests | Add regressions first, then full candidate gates and compiled startup replay |
| VI Lean AI Workflow | Targeted inspection | No delegation or repository-wide audit |
| VII Human Governance | Planning only | Require approval and dedicated branch before backend edits |

Both design reviews pass under the [constitution](../../.specify/memory/constitution.md).
Runtime acceptance remains pending. Keep SEC-2, OPS-1 and all P0 release gates open.
Security and Operations must accept evidence separately.

## Project Structure

### Documentation (this feature)

[Decisions](research.md) · [Transient fields](data-model.md) ·
[Output contract](contracts/errors-and-logs.md) · [Verification](quickstart.md)

### Source Code (repository root)

1. After authorization, switch to a dedicated feature branch and confirm the integrated
   SPEC-001 baseline. Protect both personal documents. Add failing regressions in
   backend/tests/infrastructure/sec2.test.ts before application changes. Reuse
   backend/tests/fixtures/env.fixture.ts and backend/tests/helpers/database.mock.ts.
2. **US1, FR-001–003** — Under backend/src/modules, update auth, vocabulary and srs
   service/controller pairs together. Update favorite, topic and translate controllers
   for safe error fields. Address unmatched API responses in backend/src/app.ts after
   route matching. Restrict parser-specific mapping to failures originating at the
   relevant parsing boundary. Preserve genuine routing and static errors. For business
   failures use trusted operation outcomes or the established safe 500, including
   updatePassword when the user is absent. Touch backend/src/shared/middlewares/validate.middleware.ts only if
   mounted validation tests demonstrate exposure. Preserve valid status and key sets.
3. **US2, FR-004** — Replace raw log arguments in auth, favorite, topic and quiz
   controllers. Remove machine paths from backend/src/config/swagger.ts diagnostics.
   Share no error object between public output and diagnostics. Retain existing log levels.
4. **FR-005** — Verify preserved shared response mappings, JWT middleware, deck visibility,
   startup entry and environment validation. Run the complete guide before integration.

**Structure decision** — Keep changes next to the existing producers. No new production
infrastructure. Stop for contract review if preserving a required field would force disclosure.

## Complexity Tracking

No exceptions. Main risks are spoofed business failures, silent schema drift and false
confidence from mocked logs. Require genuine and imitated failures side by side, exact
response comparisons and independent process-stream controls before accepting evidence.
Require one attributable pre-edit failure per confirmed defect. See quickstart.md for
the RED evidence and control criteria.
