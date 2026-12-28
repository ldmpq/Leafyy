# OPS-1 launch model

These identifiers describe transient observations and validation rules, not new storage.
The [contract](contracts/startup.md) defines observable behavior.

| Canonical field | Constraint |
| --- | --- |
| Launch.selector | Original process NODE_ENV before dotenv. Only exact staging opts in |
| Launch.mode | Effective staging, development, test or production. Preserve existing default and reject unknown or file-only staging |
| Launch.settings | One private snapshot per launch. No local fallback in staging |
| Launch.outcome | Exactly one terminal outcome per attempt |
| Settings.DATABASE_URL | Required in staging. Absolute postgres:// or postgresql:// URL with host, no surrounding whitespace and no raw control characters (Unicode Cc) |
| Settings.JWT_ACCESS_SECRET | Required in staging. At least ten characters, not all whitespace, accepted value unchanged |
| Settings.JWT_REFRESH_SECRET | Same independent rule as Settings.JWT_ACCESS_SECRET |
| Settings.defaults | Preserve existing optional port and expiry defaults |
| Outcome.state | Refused before service imports, operational failure before readiness, or ready after successful bind |
| Outcome.field | On refusal only, allowlisted setting name or fixed mode label |
| Outcome.reason | Missing or invalid on refusal, fixed category on operational failure, absent on success |
| Observation.caseId | Synthetic case identifier and source or compiled mode |
| Observation.exitStatus | Status 1 for failure. Stop successful children after health verification |
| Observation.events | Ordered safe codes for guards, imports, stub calls, listener and readiness. No configuration values |
| Observation.health | HTTP 200 and status OK on success. No accepted requests on failure |
| Observation.leaks | Count only. Zero on application runs, positive for detector controls |

Absence, empty text and whitespace alone mean missing for each required staging field.
Keep non-staging validation unchanged. Validate before loading database or application,
then check the prerequisite before binding. Never retry in-process or retain raw output.
