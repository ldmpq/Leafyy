# SEC-2 response and diagnostic contract

## Public output

Pin the pre-change status, content type, body keys and types, safe Vietnamese messages,
code presence, relevant headers and cookie actions for each route. Test unchanged success
responses separately. Never copy arbitrary text into an existing field to preserve its shape.

| Recognized case | Required behavior |
| --- | --- |
| Registration duplicate, login refusal, missing profile or onboarding user, invalid current password | Respectively 400, 401, 404 and 400. Keep success false and the existing operation-specific message. No new code |
| updatePassword missing user | Preserve the shared sanitized 500 INTERNAL_SERVER_ERROR response. Only an invalid current password selects the local 400. Missing users in getMe and setupProfile retain 404 |
| Vocabulary missing or duplicate, session missing or ended | Respectively 404, 400, 404 and 400. Preserve existing fixed messages and keys |
| Missing, invalid or expired access | 401 with TOKEN_MISSING, TOKEN_INVALID or no code respectively. Keep TOKEN_EXPIRED disabled |
| Refresh rejection, typed temporary unavailability | Preserve 401 REFRESH_TOKEN_INVALID and typed-only 503 AUTH_SERVICE_UNAVAILABLE. Keep malformed refresh JSON on its existing quiet 400 path |
| Deck denial or absence | Preserve existing typed 403/404 and visibility checks |
| Unexpected local failure with error key | Keep 500, success false and existing message. Use that safe message as the string error value on favorite toggle, topic list, both translation operations and vocabulary detail |
| Other failures | Preserve local fixed bodies where present. Shared unknown failure remains 500 INTERNAL_SERVER_ERROR. No extra keys |
| Invalid input or unmatched API route | Preserve safe 400 field/message guidance and parser codes. Unmatched API 404 retains HTML with fixed text. Preserve OPTIONS and existing content security headers |

Only genuine parsing, routing and static-file failures may use their existing special
responses. Require provenance from the component handling that request stage. A business
exception imitating parser metadata must produce a sanitized 500 using its existing local
or shared schema, even for a matching exception class, status, statusCode, expose flag,
type and code. Do not change legitimate typed rejections or quiet refresh parsing.

Never infer business status from an exception's message, name, status, code, cause or
lookalike object. Keep original operation boundaries, including unknown fallbacks for
service outcomes that a particular controller never mapped. Do not alter token issuance,
refresh conditions, session state, or access policy.

## Logs

For request failures allow exactly event, status and category. Keep the current console
error level. Use fixed names below. Do not create new events for previously silent cases.

| Event | Category and status |
| --- | --- |
| request_error | Existing VALIDATION_ERROR (400), STATIC_REQUEST_ERROR (412/416), PAYLOAD_TOO_LARGE (413), UNSUPPORTED_MEDIA_TYPE (415), INTERNAL_SERVER_ERROR (500) |
| favorite_toggle, favorite_list, topic_list, quiz_recommendations, quiz_questions | INTERNAL_SERVER_ERROR (500) |
| auth_setup_profile | USER_NOT_FOUND (404) for the recognized case, otherwise INTERNAL_SERVER_ERROR (500) |

The separate Swagger informational event may contain only a fixed label and numeric
endpoint count. Keep SPEC-001's [startup contract](../../001-safe-application-startup/contracts/startup.md)
for startup failure and readiness. Never log raw values, request data, identifiers,
headers, tokens, paths, SQL, stack traces, provider output or extra exception arguments.
Ignore nested, cyclic, multiline, non-text and hostile diagnostic input completely.
