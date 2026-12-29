# Tasks — SPEC-003 Dependency Security Remediation

Planning only. Execute sequentially without subagents. Design paths are relative to this directory. Application and personal paths are repository-relative.

## Phase 1 — Setup

- [X] T001 Check branch, revision and working tree against plan.md. Preserve unrelated files. Verify both SHA-256 values below before and after work and exclude both documents from delivery. Stop on unexpected state.

| Personal document | SHA-256 |
|---|---|
| docs/leafyy-report.vi.md | 1A5B5B026B8F049DD916D595987C58E0E68B7FDD44E9D95C62BFD7AABEFA9F4D |
| docs/repository-analysis.md | D1629E2E0B6B28B3E7E7DD339447606D610E71B7D0101B9BB3DB1009476B80CF |

## Phase 2 — Foundation

- [X] T002 Match backend/package.json, backend/package-lock.json, frontend/package.json and frontend/package-lock.json to research.md. Validate data-model.md Snapshot.revision, Snapshot.date, Snapshot.toolchain, Snapshot.source, Snapshot.manifest and lock digests, Snapshot.platform and Snapshot.four audit views. Reuse matching evidence. Refresh only invalid views via quickstart.md and stop on unresolved drift (FR-001, SC-001).

## Phase 3 — US1 Select the next safe batch (P0, MVP)

**Independent test** — Trace the 17 proposed targets to their parent paths and justify the single batch without installing anything.

- [X] T003 [US1] Reconcile inventory.md against research.md using data-model.md Finding.GHSA, Finding.severity, Finding.affected range, Finding.patched branch, Finding.project, Finding.mode, Finding.locked node and Finding.parent paths. Distinguish observed use from conditional exposure. Retain critical-first ranking, PR #20 fixes SEC-1C-01/03 and SEC-1C-02 Vite/Rolldown/WASM deferral without exemption. Leave all other paths outside this batch (FR-002–003, SC-001).
- [X] T004 [US1] Prepare the S3 decision per contracts/batch.md and data-model.md Batch.target IDs, Batch.package versions, Batch.approved diff, Batch.decision reference and Batch.rollback snapshot. Limit frontend/package-lock.json to Axios 1.18.1 → 1.22.0, follow-redirects 1.16.0 → 1.16.2 and conditional removal of proxy-from-env 2.1.0. Confirm registry digests, platforms, tooling and rollback inputs. Stop before branch changes, installation or implementation until explicit owner approval covers each (FR-004, SC-002).

## Phase 4 — US2 Verify one controlled remediation (P0)

**Independent test** — Compare the approved candidate with its unchanged control. Require a reproducible graph, compatible behavior, no surviving targets and no newly introduced advisory of any severity.

- [X] T005 [US2] After T004 approval, verify dedicated branch 003-dependency-security-remediation. Save both manifest/lock pairs and prior verified artifact. Prepare isolated control and candidate copies per quickstart.md. Establish baseline results for contracts/batch.md using matching evidence or missing synthetic checks before changing the lock (FR-004–005, SC-002).
- [X] T006 [US2] Generate only frontend/package-lock.json with Node 24 and npm 11.21.3 per quickstart.md. Update follow-redirects first, then Axios using the two specified cutoffs. Check each intermediate diff and reproduce the final lock from pristine inputs. Compare every node and edge, registry URL, integrity, engine, peer and optional requirement to research.md. Confirm no remaining parent needs proxy-from-env before accepting removal. Retain form-data 4.0.6 and https-proxy-agent 5.0.1. Reject any unapproved change before clean installation (FR-004–005, SC-002).
- [X] T007 [US2] Verify clean npm ci and npm ls checks per quickstart.md on isolated Windows copies of both projects. Compare resolved graphs, platform-specific dependencies and unchanged file hashes. Repeat backend and frontend full and omit-dev audits on the candidate. Compare GHSA sets and paths against inventory.md, rechecking the control for feed drift. Reject any new advisory ID or newly affected path at any severity, surviving target, missing evidence or unexplained change regardless of net count (FR-005, SC-002–003).
- [X] T008 [US2] Compare frontend/src/shared/lib/axiosClient.ts and frontend/src/pages/Review/hooks/useReviewSession.ts against every contracts/batch.md scenario with synthetic requests. Check auth, ownership, redirects, headers, cancellation, forms, 15-second review timeout and failure shapes. Run quickstart.md gates on the exact candidate. Require all 378 backend and 50 frontend originals, 47 separate compiled startup checks, SPEC-001 guards, SPEC-002 leak controls, unchanged TOKEN_EXPIRED gate, typechecks, lint and builds without skips, weakened checks or new warnings (FR-005, SC-004).

## Phase 5 — Acceptance and residual risk

- [X] T009 Record Windows evidence in this tasks.md per data-model.md Batch.before/after results and Batch.status. Include candidate hashes, graph reproducibility, ID/path deltas and correction history. Apply data-model.md Finding.disposition, Finding.evidence, Finding.owner, Finding.mitigation, Finding.reviewTrigger and Finding.releaseImpact per residual path. Require explicit Security and Operations evidence for accepted residual risks. Keep deferrals distinct. Recheck T001 exclusions and exact diff. Convergence reviews local results only. Leave Linux pending. Keep SEC-1 and all P0 gates open for Security and Operations review (FR-006, SC-003–004).

- [X] T010 Only after local convergence and separate Git delivery approval, commit, push and open a PR to main. Verify both Ubuntu jobs in .github/workflows/ci.yml against committed inputs. Follow quickstart.md for Linux clean installation, graph comparison, supplemental hashes and 47 compiled checks. Record data-model.md Batch.status and remote evidence in the PR. Missing evidence blocks final acceptance and merge approval (FR-005–006, SC-002–004).

## Dependencies and execution order

T001 → T002 → US1 (T003 → T004) → approval → US2 (T005 → T006 → T007 → T008) → T009 → local convergence → separate delivery approval → T010 → final review before merge approval.

No parallel tasks. US1 compares the two projects against one inventory. US2 freezes the Windows candidate for subsequent Linux comparison. Run each comparison sequentially.

## Implementation strategy

Deliver the US1 decision first. For US2, never force updates, downgrade, substitute, override, promote transitive dependencies or edit lockfiles manually. Reject a failing candidate and follow quickstart.md rollback. Allow at most two targeted correction cycles total within approved scope. Recheck affected evidence and require full gates on the final inputs. Reuse valid unchanged results. Stop on scope drift, missing approval or exhausted budget. No release authorization is implied.

## Local execution evidence

- T001–T004. SPEC003-D01–D06 authorize the branch, isolated S3 changes, ordered resolution, local checks and at most two corrections. Git delivery and Linux acceptance are separate. Started at cf5481df1dc82382b123cbbb190097a090f30eb3 on main with only both protected documents and this feature directory untracked. All four research hashes and both T001 hashes matched. Reconciled 62 unique advisory records including the 17 S3 targets against inventory.md. Existing PR #20 fixes and SEC-1C-02 deferral stand.
- T005. Switched to 003-dependency-security-remediation. Preserved the baseline revision and both manifest/lock pairs as rollback inputs. Synthetic adapter and loopback controls passed on Axios 1.18.1 and follow-redirects 1.16.0. Checked both clients, credentials, token changes, login exception, expired 401 logout, synthetic gated refresh queue, retry limit, rejected refresh, cancellation, review timeout, error shape, form boundary and cross-origin redirect credential stripping.
- T006. Windows Node 24.11.1 and npm 11.21.3. Both pristine runs produced SHA-256 bea38a08eab9653c7137463bf6b23f18d446993569270ee96ea42cc6af467fd5 after the November 1 UTC cutoff and 5a1409fac8e09fafd2b1f0bd473c8ccc910198f74e67720943762a9f1412b4ea after December 10 UTC. Only follow-redirects 1.16.2 and Axios 1.22.0 changed version. npm pruned proxy-from-env 2.1.0 with zero remaining references. All other entries matched. Both URLs and SHA-512 values matched research.md. No manifest change.

- T007. Windows x64 clean npm 11.21.3 installs, both full dependency listings and frontend lock listing passed. Installed versions and integrity matched for 241 backend and 263 frontend packages. The 116 and 61 omissions respectively were optional platform packages or their descendants. Neither manifest nor lock changed during installation. npm warned about existing backend glob and esbuild-kit deprecations and uncovered esbuild and Scarf install scripts. No script policy changes.
- Repeated both npm 11.6.2 audit modes on each candidate lock. Unique GHSA counts (critical/high/moderate/low) follow. Exit 1 in each view reflects residual findings.

| View | Before | After | Before severity | After severity |
|---|---:|---:|---|---|
| Backend full | 26 | 26 | 0/14/10/2 | 0/14/10/2 |
| Backend omit-dev | 24 | 24 | 0/14/8/2 | 0/14/8/2 |
| Frontend full | 45 | 28 | 1/25/18/1 | 1/14/12/1 |
| Frontend omit-dev | 33 | 16 | 1/18/13/1 | 1/7/7/1 |
| Union | 62 | 45 | 1/34/24/3 | 1/23/18/3 |

All 14 Axios and three follow-redirects IDs listed in inventory.md cleared both frontend views. Compared raw GHSA, severity, affected range, node and parent chains. No new IDs or affected paths. The only deleted incoming edge was Axios to proxy-from-env. Repeating both frontend control audits confirmed no drift. Inventory supplement for GHSA-rfgr-cjwv-66j6 in frontend full: in addition to nested semver 7.8.5, the unchanged root semver 6.3.1 via @babel/core and @babel/helper-compilation-targets is affected (>=6.0.0 <6.3.2). Both raw snapshots include both ranges. Count the GHSA once.

For each remaining inventory path including this supplement, retain the exposure, mitigation and review trigger in research.md. Security owns triage with Operations verification. SEC-1C-02 remains deferred without exemption, all other residuals pending. No risk accepted or excluded. SEC-1 and all seven P0 gates remain open.

- T008. The T005 synthetic client controls passed unchanged on Axios 1.22.0 and follow-redirects 1.16.2. No live provider was used. The normal expired-token response stayed 401 without TOKEN_EXPIRED. Windows passed 378/378 backend tests across 16 files (including SPEC-002 and source startup), 50/50 frontend across five files and 47/47 separate compiled SPEC-001 checks. No skips. Both test typechecks, backend no-emit check, both builds and frontend lint passed. Existing 61 lint warnings, plugin timing and chunk-size warnings remain.
- T009. Windows verification and local convergence passed. The SHA-256 of 9,801 sorted tracked backend/frontend path strings followed individually by their raw bytes was 606c87cb645da4fa5b0bf69e900536179d0b0f49ff93b68d5f12b6d8c3d3846b before installation and after gates. Workspace frontend/package-lock.json matches the final T006 hash. The other three package files retain the exact SHA-256 values in research.md. Only the generated frontend lock and this execution record changed. Git whitespace check passed. Both personal hashes still match T001 and remain untracked. No application, test, schema or CI edits. Zero of two correction cycles used.
## Final acceptance — 10/10 tasks complete

- SPEC003-D10 authorized supplemental Linux integrity and compiled startup verification. SPEC003-D11 authorized separate CI delivery after [PR #24](https://github.com/ldmpq/Leafyy/pull/24) merged the S3 batch at `da8021a0a19dce14a024264a4c3655ad46c1810a`. [PR #25](https://github.com/ldmpq/Leafyy/pull/25) integrated the verifier at `17496660f8ac4edb8ed89bcc090f1b380ae00ed5`.
- SPEC003-D12 authorized final evidence review and closure. SPEC003-D13 authorized this documentation-only recovery after PR #25 merged. T010 is complete. Windows and Linux acceptance applies to the approved S3 application candidate `7508b7af94b7ac7eaf5bf87391954902ee2c07f6`.
- [Ubuntu CI run 52569799265](https://github.com/ldmpq/Leafyy/actions/runs/52569799265) passed all three jobs for CI head `fad8655c9a29cd688bc29e46ab9c55b624cffaa7`. Checkout `d966fd2290881dcd4948def9b299bee5cc3224e2` matched the integrated tree. Linux clean installs matched the locked versions with no missing nonoptional packages. Both platforms passed 428/428 regression tests (378 backend, 50 frontend) and 47/47 separate compiled startup checks with no skips.
- [Sanitized artifact 18165103277](https://github.com/ldmpq/Leafyy/actions/runs/52569799265/artifacts/18165103277) verified 9801/9801 protected inputs before installation and after verification. Both Linux manifests matched the independent Git blob inventory. Manifest SHA-256 was `d1a55932a3e9895cdeb48604f5a59916c9af7d177531369726a2d3fd8c6a14a5`. The raw Linux aggregate was `03f915c5d10a680592f52642489e3af4970c8dc2d965cd196d6fef91deb84e34`. T009 records the Windows checkout digest separately.
- SPEC-003 closed for this batch. Unique advisories fell from 62 to 45. All 17/17 targeted advisories cleared with zero new advisory IDs or affected paths. The remaining 1 critical, 23 high, 18 moderate and 3 low findings remain unresolved. SEC-1C-02 (Vite/Rolldown/WASM) stays deferred without exemption. No residual risks are accepted. All seven P0 blockers remain open, including SEC-1.
