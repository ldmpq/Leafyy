# Implementation Plan — SPEC-003 Dependency Security Remediation

**Date** — 2026-12-29
**Specification** — [SPEC-003](spec.md)
**Branch** — Planning on main. Proposed 003-dependency-security-remediation requires approval before creation.

## Summary

1. FR-001–003 / SC-001. [Baseline and assessment](research.md) reconcile [all paths](inventory.md) against SEC-1 and PR #20.
2. FR-004 / SC-002. Submit only the S3 Axios family for owner review under the [batch contract](contracts/batch.md). No installation or implementation is authorized.
3. FR-005–006 / SC-003–004. After implementation approval follow the [verification guide](quickstart.md) on Windows. Reject new IDs or affected paths at any severity. Convergence reviews local evidence only. After separate delivery approval, open a PR and verify Linux against the committed candidate before final acceptance and any merge decision. Record residual risk separately from release acceptance.

## Technical Context

Existing Node 24, npm, React/TypeScript browser client and Express API. Existing Vitest suites and CI. Windows and Linux clean environments. No new runtime, storage, service or architecture. Preserve the review request timeout, session behavior and startup protections.

## Constitution Check

Pre-design and post-design pass for planning. I–III preserve approved product behavior and architecture with one bounded lockfile change. IV–V require synthetic security checks, access boundaries and exact-candidate regression. VI limits context and excludes delegation. VII requires separate owner approvals for branch, dependencies and Git delivery. Keep all P0 gates open including SEC-1, SEC-2 and OPS-1 pending Security and Operations acceptance.

## Project Structure

### Documentation (this feature)

[Evidence records](data-model.md), research, inventory, contract and quickstart live beside this plan.

### Source Code (repository root)

Only frontend/package-lock.json may change in the dependency tree after approval. Keep local evidence in tasks.md and remote results in the PR to avoid changing the verified revision. Read frontend/package.json, frontend/src/shared/lib/axiosClient.ts and frontend/src/pages/Review/hooks/useReviewSession.ts for compatibility. Backend, manifests, test sources, schema and CI remain unchanged. Stop for new scope if extra edits are needed.

## Complexity Tracking

No exceptions. No forced upgrades, overrides, manual patches, direct promotion of transitive packages, substitutions or downgrades. Reject broad refreshes.
