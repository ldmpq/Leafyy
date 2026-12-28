# Implementation Plan: OPS-1 Safe Application Startup

**Branch**: main (planning workspace) | **Date**: 2026-12-28 | **Spec**: [OPS-1](spec.md)

## Summary

Implement only the first [OPS-1 outcome](../../docs/spec-kit-roadmap.md#m1--open-p0-release-blockers).
Select staging explicitly before reading files, validate three required inputs and refuse
unsafe launches before connecting or listening. Keep the existing read-only readiness probe
and health response. This document proposes future work.

## Technical Context

- **Language/Version** — TypeScript 7, ES2022, NodeNext, CommonJS backend.
- **Primary Dependencies** — Existing Zod 4, dotenv 17, Express 5 and Drizzle.
- **Storage** — Existing PostgreSQL prerequisite only. Substitute it in every fixture.
- **Testing** — Vitest 4, Node child processes and loopback HTTP. Reuse Supertest for
  app-level checks where useful.
- **Target Platform / Project Type** — Leafyy Node service in an isolated workspace.
- **Performance Goals** — Invalid configuration terminates before any service I/O.
  No latency target added. A test watchdog detects hangs.
- **Constraints** — No live services, credentials, dependencies, schema or deployment
  changes. No secret rotation, TLS, origin policy or authentication changes.
- **Scale/Scope** — One launch at a time per fixture, 14 required refusal cases plus
  recovery, operational failures and compatibility checks.

## Constitution Check

| Principle | Before design | After design |
| --- | --- | --- |
| I Product Consistency | Pass, preserve current product behavior | Pass, unchanged health contract and local workflows |
| II Simplicity First | Pass, reuse current validation | Pass, one selector and no new service |
| III Architecture Integrity | Pass, backend only | Pass, existing entry point and module boundaries |
| IV Security by Design | Pass, reject before serving | Pass, allowlisted diagnostics and isolated inputs. No identity, permissions, ownership or user data paths changed |
| V Testing and Quality | Pass, define acceptance coverage | Pass for design, runtime evidence and full regression still required |
| VI Lean AI Workflow | Pass, targeted review | Pass, no delegation or repository audit |
| VII Human Governance | Pass, planning only | Pass, retain implementation, delivery and release approvals |

[Constitution](../../.specify/memory/constitution.md) v1.0.0 applies. OPS-1 remains P0.
Security and Operations must accept evidence. All other release blockers stay open.

## Project Structure

### Documentation (this feature)

Under specs/001-safe-application-startup, [research](research.md) explains choices,
[model](data-model.md) defines transitions, [contract](contracts/startup.md) defines
observable behavior and [quickstart](quickstart.md) maps tests to SC-001–004.

### Source Code (repository root)

Planned changes in order, with paths relative to backend/:

1. **tests/infrastructure/startup.test.ts** and **tests/fixtures/startup-preload.cjs**
   (new). Capture baseline development and test behavior first. Reuse tests/fixtures/env.fixture.ts
   for synthetic settings. Write all regression cases before application edits. Verify guards before loading either entry.
2. **src/config/env.ts**. Select mode before dotenv. Reuse safeParse and existing defaults,
   rejecting raw staging URL controls before parsing. Map issues by known field and category, never message text.
   Preserve the exported env object and safe nonzero refusal for direct imports.
3. **src/server.ts**. Move configuration, database and application loading inside guarded
   startup in that order using typed, literal CommonJS `require()` calls inside the try block.
   The backend declares CommonJS and TypeScript uses NodeNext. Extensionless paths
   resolve under tsx/cjs and in the compiled directory. Type-only imports retain
   export checks without triggering initialization. Recheck loader interception and
   default export handling if the module format changes.
   Await the existing read-only database check before listening. Handle both thrown errors
   and asynchronous listen failures before announcing readiness. Emit one safe failure
   and exit nonzero even with open handles. Keep success output free of supplied values.
   Steps 2 and 3 both belong to US1. Require guarded imports and safe refusal before MVP acceptance.
4. **tests/infrastructure/startup.test.ts**. Verify recovery, output and
   compatibility assertions. Run the [validation guide](quickstart.md).

**Structure Decision** — Leave src/app.ts, src/config/database.ts, routes, schemas,
manifests, Vitest configuration and existing isolation tests unchanged.

## Complexity Tracking

No constitutional exceptions. Key risks and controls:

- Local fallback or module cache contamination — fresh allowlisted process per case.
- Import failures outside error handling or delayed bind errors — inject both with
  synthetic markers and require exactly one failure, no readiness.
- CommonJS default export interop and stale builds — rebuild before compiled tests and
  verify actual HTTP success. Keep ordinary Vitest runs independent of prebuilt output
  by running source through the existing tsx CommonJS register when testing source.
- Mock drift — fail closed if the database replacement cannot be installed. A successful
  fixture demonstrates startup ordering only, never real connectivity or release readiness.

## Acceptance controls

Follow [tasks](tasks.md) for execution order. Compare staging with production under
the [security contract](contracts/startup.md#staging-security-compatibility-fr-001-fr-004).
Require positive interception and leak-detector controls in both modes per quickstart.md.
Use one final full source regression and one fresh compiled replay. Reuse evidence only
for the unchanged candidate. Before backend edits require an approved dedicated branch.
Keep docs/leafyy-report.vi.md and docs/repository-analysis.md unchanged and excluded
from staging, commits and PRs.
