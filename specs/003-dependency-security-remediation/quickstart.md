# Controlled verification

## Read-only baseline

From each of backend and frontend, record revision, environment, date, registry and SHA-256 values for both package files. Run each command independently.

~~~sh
npm audit --json --package-lock-only --ignore-scripts --include=dev
npm audit --json --package-lock-only --ignore-scripts --omit=dev
~~~

Validate report structure even on exit 1. Stop on network failures or missing data. Compare unique GHSA records and resolved parent paths per [inventory](inventory.md). Confirm locked versions against affected ranges. Retain sanitized results only.

## Approval checkpoint

Stop here until the owner approves the [batch](contracts/batch.md) and branch. Use separate disposable baseline and candidate copies without secrets, shared services or production data. Record the untouched manifest and lock pairs and prior verified artifact. Use Node 24 and the project-required npm 11.21.3 for frontend lock generation. The audit host used 11.6.2. Verify availability and compatibility before proceeding.

## Windows implementation after approval

In the isolated frontend copy without node_modules, verify npm 11.21.3, default update save behavior, enabled lockfiles and no date exemptions. Use the original lock and run each step separately. These cutoffs apply only to resolution.

1. Run `npm update follow-redirects --before=2026-11-01T00:00:00Z --package-lock-only --ignore-scripts --no-audit`. Require only follow-redirects 1.16.0 → 1.16.2.
2. From that result run `npm update axios --before=2026-12-10T00:00:00Z --package-lock-only --ignore-scripts --no-audit`. Require Axios 1.18.1 → 1.22.0 and unchanged follow-redirects 1.16.2. Permit automatic removal of proxy-from-env 2.1.0 only after verifying no dependency, optional or peer edge still needs it.

Check unchanged manifests and the entire lock diff after each step against [research](research.md). Stop on mismatch before installation. Repeat from pristine inputs and require identical frontend lock bytes. No hand edits or fallback to latest.

On clean Windows copies of the same candidate run the following from the repository root, stopping on any failure. Use isolated fixtures without live providers. Keep the compiled flag unset for the first backend pass.

~~~sh
cd backend
npm ci
npm ls --all
npm run typecheck:test
npm test -- --maxWorkers=1
npm run build
OPS1_TEST_BUILT=1 npm test -- tests/infrastructure/startup.test.ts
cd ../frontend
npm ci
npm ls --all
npm ls --all --package-lock-only
npm run quality
~~~

On Windows PowerShell replace the compiled line with:

~~~powershell
$env:OPS1_TEST_BUILT = '1'
try { npm test -- tests/infrastructure/startup.test.ts }
finally { Remove-Item Env:OPS1_TEST_BUILT }
~~~

Require 378 original backend and 50 frontend passes plus 47 separate compiled checks without skips or weakened assertions. Verify both builds, typechecks, lint, no new warnings and [client scenarios](contracts/batch.md) against the control. Repeat all four audits. Compare each view per [contract](contracts/batch.md). Reject new IDs or affected paths at any severity and any surviving target. Record tools, graph, hashes before and after installation, integrity and regression results.

## Local convergence and delivery

Review Windows evidence against the frozen candidate. Mark local acceptance only, with Linux pending. After separate Git approval commit, push and open a PR to main. Verify the staged and committed inputs against reviewed bytes accounting for Git line endings.

## Remote acceptance before merge approval

Require both Ubuntu jobs in .github/workflows/ci.yml. Confirm the tested checkout (possibly a PR merge ref) matches the reviewed commit inputs, including both lock blobs. Revalidate if the tested tree changes. Both jobs run npm ci, npm ls --all, typechecks, tests and builds. Frontend adds lock-only listing and lint. Compare job logs and dependency versions with Windows evidence, allowing only explained platform differences.

CI does not explicitly hash files after installation or replay compiled startup. Obtain supplemental isolated Linux evidence at the same revision for these missing checks before final acceptance. Record Node/npm versions, compare manifest and lock hashes before and after clean installs, and run the compiled command above against the fresh Linux backend build. Reuse matching CI results. If unavailable, keep Linux pending and block merge approval. Record evidence in the PR without changing CI or the candidate.

## Rollback

At resolution drift, failed integrity, installation, compatibility, audit or quality checks, stop and discard the isolated candidate. Recreate from the saved matching manifest and lock pairs, verify hashes and repeat clean checks. Retain failed evidence and reopen the affected findings. Never use rollback as a release waiver.
