# OPS-1 research

## Mode selection

**Decision** — Reserve the exact process value `NODE_ENV=staging` for staging. Snapshot
the selector before dotenv runs. Skip dotenv entirely for this value and extend the
existing Zod mode enum. For other launches retain dotenv, the development default and
the current development, test and production modes. Reject an unknown mode or a staging
designation originating only from a file. No fallback after a staging refusal.

**Rationale** — The existing enum rejects staging and dotenv runs before validation.
A file can otherwise supply omitted settings. A missing selector remains ordinary startup
for compatibility. The staging launcher must explicitly supply the selector and must not
preload dotenv or inherit local credentials. The process cannot infer external intent.

**Alternatives** — A separate flag creates conflicting modes. Treating all production
launches as staging changes unrelated behavior. Frameworks may distinguish production
from staging. Exercise the existing sanitized error path and keep deployment out of scope.

## Validation and startup ordering

**Decision** — Reuse backend/src/config/env.ts and its exported env shape. Apply the
[contract](contracts/startup.md) to the raw staging input before any service imports.
Keep the existing Zod rules elsewhere. Use URL parsing plus explicit scheme and authority
checks. Measure secret length without transforming signing material.

**Rationale** — Generic URL validation permits unrelated schemes. The existing minimum
alone accepts whitespace. backend/src/config/database.ts constructs its client on import.
backend/src/config/swagger.ts also reads configuration on import. Static imports in
backend/src/server.ts currently precede its try block, which logs raw failures.

**Alternatives** — Checking after application import risks side effects. A separate
schema risks drift. A generic redaction filter cannot reliably recognize arbitrary
credentials embedded in nested exceptions. Emit only predefined diagnostic fields.

## Isolation

**Decision** — Use backend/vitest.config.mts, existing fixture conventions and Node child
processes for observable termination. Use a test-only CommonJS preload against the built
entry to substitute the database export before import, prohibit driver use and constrain
the real listener to loopback. Keep the harness outside production code.

**Rationale** — backend/tests/infrastructure/isolation.test.ts mocks both configuration
and server. That proves isolation for other tests but skips this feature. Vitest mocks
do not transfer to child processes. A real health request proves availability.

**Alternatives** — Calling the app directly bypasses readiness. A live database or a
production bypass switch would weaken isolation. No new test runner is needed.
