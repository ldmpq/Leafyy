# SEC-2 research and decisions

Evidence from main at b3017ea. Paths below are relative to backend/src.
Line numbers locate current behavior, not future edits.

## Keep existing protections

**Decision** — Reuse app.ts:33–47,82–130 for malformed refresh JSON, recognized parser
and static failures, generic 500, safe request_error logging and headers already sent.
Keep modules/auth/auth.error.ts (AuthError.kindOf and mapAuthError), the JWT middleware,
modules/deck/deck.service.ts:6–10 (DeckAccessError), and existing authorization checks.
Keep server.ts and config/env.ts unchanged. SPEC-001 commit 0531098 is an ancestor of
main through PR #22. Preserve config/swagger.ts:43's endpoint count but drop the absolute
route glob from its diagnostic because it can expose the local profile path.

**Rationale** — A global handler cannot sanitize a response already sent by a controller.
Replacing every error with a common envelope would break clients. Keep existing safe
paths and test them alongside the local corrections.

## Remaining disclosures

| Evidence under modules/ | Decision and reason |
| --- | --- |
| favorite/favorite.controller.ts:26–27,44–45 | Both catches log the exception. Toggle also copies its message into error. Keep favorite.service.ts:7–11's storage protection and test the controller independently with an unexpected failure. |
| topic/topic.controller.ts:15–19 | Replace raw log and reflected error text with bounded outputs. |
| translate/translate.controller.ts:20,35 | Both translation and conversion expose provider messages. Preserve distinct response wording and keys. |
| vocabulary/vocabulary.controller.ts:36–43,57–58 and vocabulary.service.ts:124,187 | Detail reflects error text. Detail and create select business responses by prefix. Use trusted outcomes. |
| auth/auth.controller.ts:16–17,33–34,66–67,84–85,112–114 and auth.service.ts:61,115,120,187,206,212,229 | Five catches trust message prefixes and profile setup logs the exception. Map recognized service outcomes per operation. Keep refresh separate. |
| srs/srs.controller.ts:86–91 and srs.service.ts:219–220 | Exact text and prefix checks can both be imitated. Recognize session outcomes by identity. |
| quiz/quiz.controller.ts:46,75 | Two reads log raw failures. Keep their existing safe 500 bodies. Submission already returns fixed validation text at lines 90–94. |

**Decision** — Use a small closed set of module-local error identities for the fixed
service rejections, following the existing typed error pattern. Compare only trusted
identities at the original catch sites. Keep the current Vietnamese text as fixed
public literals. Do not reuse shared mutable exception instances. For unknown values
use the original safe local fallback or shared generic failure. Never forward arbitrary
metadata as a trusted parser failure from a business catch.

**Provenance** — app.ts:90–115 checks metadata that a business error can reproduce.
Use the existing middleware order to classify parser errors at the parser boundary
before entering business handlers. Keep malformed refresh handling first. Preserve
genuine router and static failures at their own boundaries. Prevent unclassified
business errors from reaching those special mappings with their original metadata.
A broader list of error properties cannot prove origin. No new error framework is needed.

**Compatibility** — auth.service.ts:206 can reject a missing user during updatePassword.
auth.controller.ts:83–88 maps only the wrong-password case locally. Pin the existing
shared 500 for a missing user separately from the two profile 404 paths.

**Alternatives considered** — Prefix matching, exact string matching and recursive
redaction all trust attacker-controlled content. A new logging service adds no value
to six existing module calls. Emit bounded objects through the existing console mechanism.

## Boundary checks

- app.ts:60–82 leaves unmatched routes to the framework. The installed finalhandler
  at index.js:107 incorporates the requested path in its default 404. Characterize
  unmatched API requests, then keep the 404 status and existing HTML format with fixed
  text and equivalent protective headers. Leave unrelated paths and methods alone.
- shared/middlewares/validate.middleware.ts:22–30 emits issue paths and messages.
  Test actual bound schemas for reflection. Preserve safe field guidance. Restrict only
  proven dynamic components. The quiz record validation uses a separate fixed response.
- Existing tests/infrastructure/global-error.test.ts substitutes routers. Supplement it
  with mounted route tests. Existing auth, access and startup suites remain regression gates.
