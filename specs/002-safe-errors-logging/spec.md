# Feature Specification: SPEC-002 — Safe Error Responses and Sanitized Logging

**Feature Branch**: None created
**Created**: 2026-12-29
**Status**: Draft · P0
**Input**: [SEC-2](../../docs/spec-kit-roadmap.md#m1--open-p0-release-blockers)
under the [Leafyy Constitution](../../.specify/memory/constitution.md).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Receive a safe, actionable error (Priority: P1)

As a learner, I need a clear explanation when a request fails so I can respond
without seeing private information or internal system details.

**Why this priority**: A module that handles its own failure can bypass shared protections.

**Independent Test**: Compare complete responses for known client errors and unexpected
failures using isolated requests with distinct synthetic markers.

**Acceptance Scenarios**:

1. **Given** invalid input or a known business rejection, **when** the request fails,
   **then** the client receives the established status, fields, code where applicable
   and safe explanation without an echo of private input.
2. **Given** an expired access token or rejected refresh, **when** authentication fails,
   **then** the current public rejection and session behavior remain unchanged.
3. **Given** an unexpected provider or storage failure, **when** a module handles it,
   **then** the client receives a safe server error even if the exception imitates a
   recognized business message.

### User Story 2 - Diagnose failures without private data (Priority: P1)

As an operator, I need enough context to classify a failure without access to learner
content or secrets.

**Why this priority**: A safe response can still leave sensitive information in logs.

**Independent Test**: Capture all application and module log output during isolated
requests and verify both the diagnostic content and the absence of synthetic markers.

**Acceptance Scenarios**:

1. **Given** a failure with nested private details, **when** a module records it,
   **then** the operator can identify the operation and failure category safely.
2. **Given** a request containing line breaks and private content, **when** it is
   logged, **then** no supplied text becomes a log field or an additional event.

### Edge Cases

- Missing, non-text or nested error details must still produce safe diagnostics.
- If a response has already started, preserve existing termination behavior without
  a second response or disclosure through subsequent logs.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: All backend error responses, including locally handled failures, must
  exclude sensitive details from bodies and headers. Use safe text in existing fields.
- **FR-002**: Preserve established statuses, response shapes, public codes, safe
  validation guidance and successful results. Only recognized failures may select a
  business rejection. Untrusted exception text alone must never select one.
- **FR-003**: Preserve authentication, authorization, ownership and input checks,
  including the current expired-token 401, refresh rejection and cookie behavior.
  Do not activate the deferred TOKEN_EXPIRED change.
- **FR-004**: Application and module logs at every level must exclude sensitive values,
  raw exceptions and untrusted free text. Retain existing diagnostic events with safe
  operation or event names, categories and status where available.
- **FR-005**: Reuse existing error handling and logging mechanisms. Preserve shared
  error handling and [SPEC-001 startup safeguards](../001-safe-application-startup/contracts/startup.md).

### Key Entities

- **Sensitive details** include credentials, tokens, cookie values, personal data,
  learner input, connection strings, queries, provider payloads, stacks and nested causes.
- **Public error** and **diagnostic event** are separate outputs. Neither may disclose
  sensitive details. Existing required session cookie operations remain unchanged.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Cover every affected local response and logging path with at least one
  isolated failure. Across the suite include 4xx and 5xx, validation, authentication,
  denied access, missing records, storage and provider failures. Zero sensitive markers
  or internal traces appear in responses or captured logs.
- **SC-002**: All affected contract comparisons pass for representative successes and
  failures. Include expired access, rejected refresh, cross-account denial and an
  unexpected failure imitating a business rejection.
- **SC-003**: Every retained failure event identifies its operation or event and category.
  Zero forged events occur. Positive controls detect synthetic markers independently in
  response, standard output and error output captures without printing samples.
- **SC-004**: All existing shared-error, authentication and SPEC-001 source and compiled
  startup regressions pass without weakened assertions or skipped cases.

## Assumptions

Use existing coverage as the baseline. Focus on remaining module paths such as favorites,
topics, translation and quiz failures. Use synthetic data and isolated substitutes only.
Authentication M2 redesign, dependency upgrades, schema changes, monitoring infrastructure
and deployment changes are excluded. SEC-2 stays open pending Security and Operations review.
