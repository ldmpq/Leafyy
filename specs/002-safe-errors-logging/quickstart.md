# SEC-2 isolated validation

## Setup and safety

After approval, verify the dedicated branch and SPEC-001 ancestry. Use an isolated
checkout with existing dependencies, no real environment files, credentials or external
network access. Before importing the app, use the existing test environment and database
double. Block real drivers, provider calls and server startup. Permit only ephemeral
loopback requests. Fail closed if a guard or expected observation is missing.

## Test-first acceptance

1. **SC-001** — Use Supertest on the actual application with mounted routers and real
   middleware. Exercise each [evidence row](research.md) including both catches where
   listed. Stub the failing storage or provider operation. Also inject unexpected errors
   at the service boundary when a service already hides storage details. Confirm each
   intended handler was reached. Record safe baseline schema and status assertions.
2. **SC-002** — Exercise all [contract rows](contracts/errors-and-logs.md). Pair each
   real service rejection with an untyped copy of the same message and a spoofed prefix.
   Check success, malformed input, token expiry, rejected refresh, missing identity,
   two-account denial, missing records and zero unauthorized writes. Include malformed
   paths, an unmatched API path and an error after headers were sent. Observe termination
   with no second body. Check headers, cookies, content type and raw response text.
3. **SC-003** — Capture actual process stdout and stderr independently through close
   using private child pipes. Install guards before imports, including Swagger setup.
   Exercise the real application console paths at every affected level. Observe argument
   shape without suppressing writes. Console mocks alone cannot establish capture.
   Restore instrumentation and stop children even on failure.
   Require exact event counts, field sets, categories and silence where specified.
4. Send distinct random markers through a test-only loopback response body and header,
   and separately through real child stdout and stderr writes into the same collectors
   used for application cases. Exercise the console-to-pipe path on both channels too.
   Require detection on the intended channel and zero hits on clean channels. Include
   split writes and a clean negative control. Never expose samples in assertion diffs,
   snapshots or reports. Verify the harness fails when a channel is disconnected.
5. In application cases require zero markers, sensitive fragments, stack traces or
   injected events. Cover nested causes, cyclic objects, missing messages, non-Error
   throws, provider payloads, malicious field names, CR/LF and spoofed diagnostic fields.
   Assert safe outcomes using booleans and counts. Keep only case IDs and results.

## Pre-edit RED evidence

Before application edits, pin genuine parser failures (including malformed refresh,
413 and 415), malformed path handling and existing static responses. Inject parser
lookalikes through mounted business handlers and expect sanitized 500s, including a
fully matching metadata set. Compare missing-user password update (500), wrong current
password (400) and missing profile users (404) independently.

Use a named assertion per R1–R5, L1–L6 and B1–B9 site, plus each confirmed boundary
defect. Parameterized cases must distinguish site, operation and channel. Prove the
handler ran. Separate assertions so a response failure cannot mask a log failure.
For every confirmed defect record a pre-fix failure against its intended safe outcome
and link the same case to its post-fix pass. Keep only safe IDs and result counts.
Existing safe cases and controls must pass. A passing detector, unrelated exception,
missing capture or timeout never counts as RED. Investigate unexplained passes before
editing. Never weaken a safe baseline to manufacture failure.

## Commands

From the repository root in PowerShell, stop on each nonzero exit. First demonstrate
the per-site failures above. During edits select only the cases assigned to each task.
T008 owns the single targeted logging pass. T009 runs the full final gates.

~~~powershell
Set-Location backend
npm test -- tests/infrastructure/sec2.test.ts
~~~

For SC-004 run the complete candidate gates. Ensure OPS1_TEST_BUILT is absent initially.

~~~powershell
npm run typecheck:test
npm test -- --maxWorkers=1
npm run build
$env:OPS1_TEST_BUILT = '1'
try { npm test -- tests/infrastructure/startup.test.ts }
finally { Remove-Item Env:OPS1_TEST_BUILT }
Set-Location ../frontend
npm run quality
~~~

Retain every original test by identity and assertion. Require all 266 backend and 50
frontend baseline tests plus new SEC-2 cases. The 47 source startup cases are included
in 266. Replay all 47 against the fresh build separately. No skips, weakened checks or
replacement by new counts. Record candidate revision, counts, warnings and limitations.
No live connectivity, monitoring or release approval is established by these checks.
