# SEC-2 transient data model

No tables or persisted error records. One request may produce a public failure and
an existing diagnostic event. Derive each independently from trusted context.

| Field | Constraint |
| --- | --- |
| Rejection.kind | Only the service's own recognized business outcome for this operation. Unknown values take the safe fallback |
| PublicFailure.status | Existing numeric status for that route and outcome |
| PublicFailure.body | Existing keys, types and safe literals from the [contract](contracts/errors-and-logs.md). Preserve absent keys |
| PublicFailure.headers | Preserve required headers and cookie actions. No private input in diagnostic headers |
| Diagnostic.event | Fixed event from the contract, never a URL or request property |
| Diagnostic.status | Actual mapped response status where known, never copied from arbitrary exceptions |
| Diagnostic.category | Closed category from the contract. No runtime free text |
| Observation.caseId | Fixed synthetic scenario name |
| Observation.result | Pass/fail and counts per channel. No raw output, identities or samples retained |

Classify a known failure or fall back safely. If headers were sent, terminate through
the existing safe path without a second response. Do not inspect nested causes, invoke
custom serializers or stringify unknown thrown values.
