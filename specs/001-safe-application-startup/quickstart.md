# OPS-1 isolated validation guide

Run after implementation with existing backend dependencies in a disposable checkout
without real environment files, credentials or external network access. Use a clean
shell with only runtime essentials. Never run the service directly against local data.

## Test harness

Use a fresh temporary working directory and an explicit child environment per case.
Allow only essential OS paths and generated fixture inputs. Exclude inherited database,
provider, dotenv and Node preload options. Use absolute entry paths. Run source via
tsx/cjs by default. For the built pass select dist/server.js with the test-only switch
below. The application must never read this switch.

Before loading the entry, install the CommonJS load guard. Substitute only the exact
resolved database module, block real driver creation and deny non-loopback traffic.
Abort on guard failure. Simulate only the existing read-only check and count invocations.
Intercept listen to record every attempt and forward successful cases to a real ephemeral
loopback port. Send only safe event codes and the bound port over test IPC. Probe
GET /health on that port. Inject bind errors separately. Kill timed-out children, fail
the case and remove temporary files even after errors.

Capture stdout and stderr from process creation through close. Scan in memory for each
generated marker, distinct credential fragments and complete connection addresses.
Include nested errors with markers. Assert on counts and booleans only to avoid disclosure by test
reporters. Retain only [safe observations](data-model.md).

## Proof required in each mode

1. Identify the requested and actually loaded entry (source via tsx/cjs or fresh dist).
   Bind the preload to that mode's resolved database module. Before entry execution
   require a guard-ready signal and a blocked synthetic driver/network attempt using
   a test sentinel that cannot reach a real destination. Withhold a guard in a negative
   control and require harness failure before loading the entry. Never fall back to source.
2. Require a unique per-launch stub acknowledgement on the actual prerequisite call
   and an intercepted listener event on a valid launch. Verify the real loopback health
   response. Reject wrong entry, missing evidence, unexpected calls or real driver use.
   Invalid settings require guard proof but zero database and app imports, stub calls
   or listens. Observe import attempts independently of calls. Verify early events even
   on immediate exit using synchronous test-only event recording. Never infer isolation
   from silence. Keep external network access disabled independently of the preload.
3. Before trusting scans, feed synthetic full markers, credential fragments, a split
   marker across chunks and nested error text into the same capture pipeline for each
   stream. Require detection for each and zero hits on clean input. Keep these controls
   separate from application runs. Each child writes to one private pipe. Require
   three detections on that stream and none on the other. Test chunk joining separately
   because pipe writes may coalesce. Never print samples.
4. Apply the [security comparison](contracts/startup.md#staging-security-compatibility-fr-001-fr-004)
   to both entries. Check failure categories against the contract as well as production.
   Reject any stack or debug output even when no marker matches.

## Commands

From the repository root in PowerShell, after the planned tests exist:

~~~powershell
Set-Location backend
npm run typecheck:test
if ($LASTEXITCODE -ne 0) { throw 'Typecheck failed' }
Remove-Item Env:OPS1_TEST_BUILT -ErrorAction SilentlyContinue
npm test
if ($LASTEXITCODE -ne 0) { throw 'Source regression failed' }
npm run build
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
$env:OPS1_TEST_BUILT = '1'
try {
  npm test -- tests/infrastructure/startup.test.ts
  if ($LASTEXITCODE -ne 0) { throw 'Compiled replay failed' }
}
finally { Remove-Item Env:OPS1_TEST_BUILT }
~~~

The full backend run includes source startup and isolation tests. Confirm both ran.
Complete remaining repository regression gates on the same candidate before integration.

## Acceptance matrix

| Coverage | Inputs | Required observation |
| --- | --- | --- |
| SC-001 | Omit, empty and blank each required field (9), hostless and wrong scheme (2), nine-character secrets one at a time (2), combined faults with valid synthetic local file (1) | All 14 refuse per [contract](contracts/startup.md). No file fallback |
| CV-01 | Embedded LF, CR, tab, unit separator, DEL and next line in staging URLs | All six refuse before service imports in both modes |
| SC-002 | Every case, including malformed address with markers and failures during import, prerequisite and bind | Zero leaks. Each invalid launch identifies a faulty field and correct reason. Operational failures never announce ready |
| SC-003 | Fresh launch at both ten-character boundaries, corrected relaunch, both supported schemes across runs | One successful prerequisite check before one listen, one ready signal and successful health response for each valid launch |
| SC-003 | Rejected prerequisite | Exit 1, zero listens and no readiness |
| SC-004 | Explicit development, default development using a synthetic local file, missing development secret | Same success, success and refusal as baseline |
| Compatibility | Explicit test and production with synthetic valid settings and missing secret separately, unknown mode, staging from file alone | Preserve existing valid and invalid outcomes. Reject unknown and file-only staging modes |

Confirm zero real driver calls and zero external requests in every case. A timeout,
missing observation or skipped case cannot count as a pass.
