# SEC-1 evidence and decisions

## Phase 1 — Baseline

2026-12-29, Windows, main cf5481df1dc82382b123cbbb190097a090f30eb3, Node 24.11.1, npm 11.6.2. Used registry.npmjs.org with npm audit --json --package-lock-only --ignore-scripts and either --include=dev or --omit=dev. All four exit codes were 1 with valid findings. No installation. SHA-256 of local file bytes follows.

| Project | package.json | package-lock.json |
|---|---|---|
| backend | EE56C00673AC73F92F506FDEA413481383F6AF3504910B8D829ABF81A29F9CAB | C0DBE072ECB4772867A783740D810839CE1544531BF51514364501B541E4F904 |
| frontend | 08A2D7BBA9D055F0E84428F920B8DFDDBE1DAA5FAE50FC78ABF890367B30318E | 72A582E86AABAC76BD68390B4EF1152DF5B747E9EB798168F0671F4D5DECCA43 |

| View | npm affected packages | Unique IDs | Critical | High | Moderate | Low |
|---|---:|---:|---:|---:|---:|---:|
| Backend full | 12 | 26 | 0 | 14 | 10 | 2 |
| Backend omit-dev | 8 | 24 | 0 | 14 | 8 | 2 |
| Frontend full | 22 | 45 | 1 | 25 | 18 | 1 |
| Frontend omit-dev | 8 | 33 | 1 | 18 | 13 | 1 |
| All views | — | 62 | 1 | 34 | 24 | 3 |

[Inventory and parent paths](inventory.md) count object-valued advisory records once per GHSA across all views. Parent-only warnings add no IDs. Matched all 62 against GitHub advisory records by package and range, including first fixes and withdrawal status. GitHub medium maps to npm moderate. Both omit-dev views together contain 57 IDs.

The [roadmap](../../docs/spec-kit-roadmap.md) historical 67 → 62 is a separate measurement. Against the [older 66-ID catalog](../../docs/security-and-release-readiness.md), five IDs are absent (GHSA-w3gc-668g-rf8f, GHSA-ghv9-86vm-4v8m, GHSA-27r3-jxmh-p828, GHSA-m6qr-m48x-3xhh, GHSA-jqcg-44mw-7w3h) and GHSA-26pv-57r2-4g6r is new to that comparison. PR #20 completed SEC-1C-01 and SEC-1C-03. Do not replay its HTTP and process changes.

## Phase 2 — Exposure and priority

Versions are confirmed. Exploitability in deployment is unverified. Apply each row to every corresponding inventory path. Security owns triage and Operations verifies environment claims. Recheck on upstream changes and before release. Keep G04 open until every blocking path is resolved or formally excluded.

| Priority and group | Observed use and conditional exposure | Disposition |
|---|---|---|
| Critical S2 | Vite 8.1.5 appears even in omit-dev via tooling. Network exposure of the development server is unverified. The critical fix starts at 8.1.7. | Keep development servers isolated. SEC-1C-02 stays deferred without exemption until compatible Rolldown and optional WASM resolution is demonstrated. A version threshold alone is insufficient. |
| High S3 | Two Axios clients in frontend/src/shared/lib/axiosClient.ts process credentials and retries. Browser header, cancellation and form behavior merit checks. Fixed absolute base URLs differ from the slash-only prerequisite. Node proxy, HTTP/2 and follow-redirects paths are potential only. | Select the HTTP client family below. |
| High S1/S4 | Backend Zod validates requests. Oversized constrained inputs require limit review. Frontend Zod follows lint tooling. Swagger metadata paths include fast-uri and js-yaml. Untrusted schema input is unproven. | Review input bounds and isolate schema sources. Coordinate Zod once across both trees. |
| High S3 | Browser routing is used. Server rendering, server actions and attacker-controlled route patterns are unconfirmed. | Review the pinned router pair separately with deep links and routing tests. |
| High S4 | brace-expansion reaches Swagger and tooling. browserslist, nanoid and source-map-js appear in build or test paths. Hostile patterns, maps or generator inputs are unconfirmed. | Restrict build inputs and review parent constraints separately. |
| S5 P1 and remaining lower severities | postcss, baseline-browser-mapping, semver, glob, minimatch and esbuild include tooling and backend paths. jsonwebtoken also references semver. A dependency edge alone does not prove unsafe use. | Review supported branches and parent releases. Keep semver majors separate. Reassess on new exposure. |

## Resolution feasibility and limits

A single registry cutoff cannot isolate both versions. [follow-redirects](https://registry.npmjs.org/follow-redirects) 1.16.3 predates [Axios](https://registry.npmjs.org/axios) 1.22.0. Use two named [npm updates with before](https://docs.npmjs.com/cli/v11/commands/npm-update/#before) in [this order](quickstart.md). The second parent range accepts the first selection.

On 2026-12-29 the existing npm 11.21.3 Arborist resolver calculated both ideal trees in memory from the frontend lock, passing the first tree as the second virtual input. The November 1 cutoff changed only follow-redirects to 1.16.2. The December 10 cutoff selected Axios 1.22.0, retained that child and pruned proxy-from-env 2.1.0. Both selected integrity values matched the archive evidence below. The root entry was unchanged. This verifies graph feasibility only. Lock serialization, clean installs and platform acceptance remain unverified. Reject any new ID or affected path at any severity even if projections hold.

## Decision — One proposed S3 batch

SEC-1C-04 through SEC-1C-06 remain pending. No new mapping of those IDs is assumed. Prefer the client pair because one existing direct range covers both changes through a single parent with a bounded compatibility surface. Vite remains constrained, router changes affect navigation and cross-tree parser work needs separate evidence.

- [axios@1.22.0](https://registry.npmjs.org/axios/1.22.0) — [registry archive](https://registry.npmjs.org/axios/-/axios-1.22.0.tgz), verified in memory against `sha512-lVasoE0YvI6ep7jo1dAsukB7lV6VO7uqQZv03ylIc4g7Y2Vamnl0Fim+EBPgp24gUPgqbDXRAMvynAW4KK119g==`.
- [follow-redirects@1.16.2](https://registry.npmjs.org/follow-redirects/1.16.2) — [registry archive](https://registry.npmjs.org/follow-redirects/-/follow-redirects-1.16.2.tgz), verified in memory against `sha512-/kVP2U8z596Ia0gwFrwyIeo74ta5aVmSeU1FfAUMAmcEP5EP7zydmag3SLiN64NaRKef3lxsq7i/g7ltJQDGow==`.

Axios 1.18.1 → 1.22.0 satisfies ^1.18.1. The historical 1.21.0 target still matches [GHSA-26pv-57r2-4g6r](https://github.com/advisories/GHSA-26pv-57r2-4g6r). No declared engine or peers. Requires follow-redirects ^1.16.2, form-data ^4.0.6 and https-proxy-agent ^5.0.1. Retain the latter two at 4.0.6 and 5.0.1. Remove orphan proxy-from-env 2.1.0, currently referenced only by Axios. follow-redirects 1.16.0 → 1.16.2 requires Node >=4.0, no dependencies or peers. Neither candidate declares optional dependencies. Archive integrity confirms published bytes only.

If the feed and graph otherwise hold, remove 14 Axios and three redirect IDs (11 high, six moderate). Expect frontend full 45 → 28 and omit-dev 33 → 16. Global 62 → 45 leaves one critical, 23 high, 18 moderate and three low. No backend change. These are projections pending resolution and all four repeat audits.
