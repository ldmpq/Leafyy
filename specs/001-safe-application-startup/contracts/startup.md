# OPS-1 process contract

## Input

The launcher sets `NODE_ENV=staging` directly before startup. Skip local files in this
mode. A file alone cannot opt into staging. Reject invalid selectors without echoing them.
Otherwise preserve development, test, production and the existing default selection.

| Staging field | Required rule |
| --- | --- |
| DATABASE_URL | Absolute postgres:// or postgresql:// address, nonempty authority host, valid URL syntax. Reject raw Unicode control characters (Cc) before parsing, surrounding whitespace, missing host and unrelated schemes |
| JWT_ACCESS_SECRET | At least ten characters under the existing length rule and not entirely whitespace |
| JWT_REFRESH_SECRET | Same check independently |

For each field, absence, empty text and whitespace alone count as missing. Preserve
the original accepted secret exactly. Never trim it for signing. PORT and both expiry
settings retain current defaults. Do not require extra settings.

## Startup order

Both source and compiled CommonJS entries must validate configuration first, then
load the database and application inside the same guarded startup boundary. A
configuration refusal must load neither service. The probe must succeed before bind.

## Observable results

- On invalid input emit a fixed configuration failure label, one known setting name and
  either missing or invalid on stderr. Use a fixed mode label for selector failures.
  Return status 1 with zero database operations, listen attempts or readiness signals.
- On initialization, prerequisite or bind failure emit only a fixed category and exit 1.
  Do not pass raw errors, causes, stack traces, environment data, validation reports,
  connection details or supplied values to any output. Apply this on all launch paths.
- On success, announce readiness once after the listener starts. Preserve GET /health
  with HTTP 200 and status OK. No new endpoint or permission change.

## Staging security compatibility (FR-001, FR-004)

Staging must be at least as restrictive as production for startup diagnostics. Compare
matched synthetic production and staging launches for missing settings, malformed
addresses and marked initialization, prerequisite and bind failures. Require the same
safe categories, exit status and absence of readiness, stack traces, raw exceptions,
debug details and sensitive values. Compare observable behavior, not mode names.
Review startup mode checks for production-only protections. A staging bypass blocks
acceptance. Preserve development and test behavior and do not change request policies.
