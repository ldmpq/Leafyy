# Review records

These records describe evidence only. No persistent schema changes.

- **Snapshot** — Revision, date, toolchain, source, manifest and lock digests, platform and four audit views. Missing or malformed evidence invalidates comparison.
- **Finding** — One GHSA per snapshot with severity, affected range, patched branch and one or more project, mode, locked node and parent paths. Track observed use separately from conditional exposure. For each affected path record `Finding.disposition` (pending, deferred, verified resolved, evidenced exclusion or explicitly accepted residual risk), `Finding.evidence`, `Finding.owner`, `Finding.mitigation`, `Finding.reviewTrigger` and `Finding.releaseImpact`. Accepted residual risk requires a documented Security and Operations decision in the evidence. It remains visible and cannot waive a failed target or a new finding.
- **Batch** — Target IDs, package versions, approved diff, decision reference, rollback snapshot and before/after results. Track `Batch.status` from proposed to explicitly approved, isolated candidate, locally verified (Linux pending), then remotely verified and finally accepted, or rejected. Record separate local and PR evidence. Missing approval blocks installation. Scope drift returns to review. Verified does not imply release approval.
