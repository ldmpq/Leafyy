# Leafyy Spec Kit roadmap

Focus v1.0 on release readiness and completion of existing experiences (M1–M5).
This is a proposed sequence, not implementation or release approval.
Use the [product roadmap](product-improvement-roadmap.md) package ID to find acceptance
criteria, original references, priorities and reviewers. Apply [D01–D12](product-decisions.md)
and the [constitution](../.specify/memory/constitution.md) throughout.

Numbered items describe outcomes. Group related low-risk outcomes with shared prerequisites
into one specification with separately testable user stories. Split work when risks,
approvals or delivery schedules differ. Name each specification by package ID and outcome.
Respect the listed prerequisites and any sequence marked “then”.
A dependency on a package means its relevant outcomes must be accepted. Follow milestone
order and prioritize P0, then ready P1 work before P2 and P3. Retain original item priorities
within packages. Reuse existing evidence and reference shared requirements by ID.

## M0 — Carry forward

Keep FND-02 complete (PR #18), REG-D13-01 closed and AUD-01 complete within its recorded
limits. Use the restored heatmap as a regression baseline. Do not repeat the repository
audit. D01–D12 are approved requirements. FND-05 and FND-06 remain documentation and
review work subject to owner approval. Retain the P1 roadmap review.

## M1 — Open P0 release blockers

**First specification — OPS-1, safe startup with missing staging configuration.**
Use an isolated fixture to show that missing required settings stop startup without
exposing values and that valid settings allow startup. Exclude live secret rotation and
deployment. This has no package prerequisite and starts the path to three other blockers.

| Package | Specifications | Requires |
| --- | --- | --- |
| OPS-1 | 1. Safe startup. 2. Secret storage and rotation evidence. 3. TLS and origin verification. | — |
| SEC-1 | 1. S1 API. 2. S2 tooling. 3. S3 client. 4. S4 parsers and build. 5. S5 residual work (P1). | Current evidence for each dependency path |
| SEC-2 | 1. Safe error responses. 2. Sanitized module logs. | — |
| OPS-2 | 1. Isolated backup verification, then 2. Timed restore against approved recovery targets. | OPS-1 |
| INT-1 | 1. Two-account PostgreSQL access matrix. 2. Concurrent write and integrity evidence. | OPS-2 and isolated test database |
| SEC-3 | 1. Expiry, refresh and retry handling. 2. Logout and revocation. 3. Remember Me across restarts. | OPS-1 and approved Authentication M2 contract |
| OPS-3 | 1. Error alerts and response drill. 2. Staging rollback drill. | SEC-2 and OPS-1 |

**SEC-1 progress**

- SEC-1C-01 and SEC-1C-03 were integrated via PR #20.
- SEC-1C-02 (Vite/Rolldown/WASM) remains deferred without a release exemption.
- SEC-1C-04, SEC-1C-05 and SEC-1C-06 remain pending.

The historical audit count fell from 67 to 62 unique advisories. Verify the current
count separately on the exact candidate. SEC-1 remains an open P0 release blocker.
Use the [security review and release matrix](security-and-release-readiness.md) for S1–S5
and G01–G12. Historical results do not establish current readiness. Coordinate shared
dependency paths once. Keep the TOKEN_EXPIRED gate until both sides of SEC-3 are ready.

**INT-8 (P1, open across M1–M5)** starts with tool and browser approval. Split browser
evidence into account switching (SEC-3), keyboard and session controls (WP-01 / INT-2),
and timeout recovery (WP-05 / INT-3). Compare per-browser results with INT-1 session records.

## M2 — Learning reliability

| Package | Priority | Specifications | Requires |
| --- | --- | --- | --- |
| WP-01 | P1 | 1. Explicit free practice and safe remount. 2. SRS rating previews. 3. Empty quiz exit. | INT-1 |
| WP-02 | P1 | 1. Deck action permissions. 2. Favorite write protection. 3. Failed deletion recovery. | INT-1 |
| WP-03 | P1 | 1. Dictionary result identity. 2. Search failure and empty states. | — |
| WP-04 | P2 | 1. Translation client alignment. 2. Stale response handling. | — |
| WP-05 | P1 | 1. Duplicate-safe ratings. 2. Session completion under uncertain writes. | WP-01, INT-1 |

## M3 — Analytics and personalization

| Package | Priority | Specifications | Requires |
| --- | --- | --- | --- |
| WP-06 | P1 | 1. Local day boundaries and historical mapping, then 2. Cross-page day alignment. | WP-05 |
| WP-07 | P1 | 1. Qualifying learning days. 2. Streak continuity using those days. | WP-06, approved event rules |
| WP-08 | P2 | 1. Minutes goal. 2. Word goal. | WP-06 |
| WP-09 | P1 | 1. Metric units and legacy fields. 2. Missing data across learning views. | WP-06. Coordinate with WP-07 and WP-08 |
| WP-10 | P2 | 1. Daily dashboard action with existing widgets and scroll behavior intact. | WP-09 |

## M4 — Interface quality

| Package | Priority | Specifications | Requires |
| --- | --- | --- | --- |
| WP-11 | P2 | 1. Theme tokens, then 2. Shared controls by component. | Existing UI inventory and affected-view comparison |
| WP-12 | P2 | 1. Responsive cards. 2. Heatmap and legend. 3. Dialog sizing. | WP-11 |
| WP-13 | P2 | 1. Control names and language. 2. Keyboard focus. 3. Reduced motion. | WP-11 |
| WP-14 | P3 | 1. Vietnamese interface labels. 2. Calendar labels. | WP-06 |
| WP-15 | P2 | 1. Loading and empty states. 2. Error recovery. 3. Unavailable and disabled controls. | WP-11 |
| WP-16 | P2 | 1. Mobile sign-in entry. 2. Menu and landing links. | WP-13, approved legal destinations for links |

## M5 — Feature completion

| Package | Priority | Specifications | Requires |
| --- | --- | --- | --- |
| WP-17 | P2 | 1. Private recovery request and delivery, then 2. Single-use password reset. | SEC-3 |
| WP-18 | P2 | 1. Email change challenge, then 2. Owner-bound confirmation. | SEC-3 |
| WP-19 | P2 | 1. Supported pace options and reload behavior with unchanged SRS scheduling. | WP-01 |
| WP-20 | P3 | 1. Account-scoped audio sync. 2. Legacy browser preference handling. | SEC-3 |
| WP-21 | P2 | Connect existing actions separately. 1. Translate. 2. Writing practice. 3. Favorite. 4. Support. | WP-03, WP-04, WP-15 |

WP-15 owns reusable states. WP-21 owns missing handlers only. Reuse WP-02 protections.
For each WP, obtain product and technical scope approval and security review for identity,
access or session changes. Use targeted tests during development and browser comparisons
for material UI changes. Run full regression on the exact candidate before integration.
Release stays blocked until every P0 has evidence and Security and Operations approval.
Review all release gates and obtain separate deployment approval.

## M6 — Outside v1.0

These P3 proposals each require separate product, technical and privacy approval.
Preserve LEARN-6's historical priority and D09 placeholders. Distinguish these IDs from
historical EXT-1 through EXT-3.

| Package | Single exploratory specification | Requires |
| --- | --- | --- |
| EXT-01 | Difficult-word identification | WP-09 |
| EXT-02 | Explainable learning recommendations | EXT-01, coordinate with WP-10 |
| EXT-03 | Achievement eligibility | WP-07 |
| EXT-04 | Sample HSK course path | Approved content |
| EXT-05 | Opt-in local reminders | WP-06 |
| EXT-06 | Learning assistant evaluation | Data and provider approval |
