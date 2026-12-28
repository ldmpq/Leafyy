# Feature Specification: OPS-1 Safe Application Startup

**Feature Branch**: None created. The feature directory identifies this draft.
**Created**: 2026-12-28
**Status**: Draft · P0 release blocker
**Input**: [OPS-1, first outcome](../../docs/spec-kit-roadmap.md#m1--open-p0-release-blockers)
under the [Leafyy Constitution](../../.specify/memory/constitution.md).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Refuse unsafe staging startup (Priority: P1)

As an operator, I need to know which setting prevents startup without revealing its value
or allowing learners to reach a partially configured service.

**Why this priority**: Accepting traffic or leaking credentials makes staging unsafe.

**Independent Test**: Start from a valid isolated configuration. Vary one required setting
at a time. Observe the entire launch, including early output and availability.

**Acceptance Scenarios**:

1. **Given** a missing, empty or whitespace-only required setting, **when** staging starts,
   **then** it exits unsuccessfully before announcing readiness or accepting any request.
2. **Given** a malformed connection address or either signing secret below the minimum,
   **when** staging starts, **then** it refuses startup and identifies the affected setting
   and reason without printing any supplied value.
3. **Given** multiple faults and a valid development configuration available locally,
   **when** staging starts, **then** it refuses startup without substituting local values.
   The operator can identify at least one fault from the safe diagnostic.

### User Story 2 - Confirm a corrected launch (Priority: P1)

As an operator, I need proof that correcting the configuration restores service safely.

**Why this priority**: A service that always refuses startup cannot satisfy OPS-1.

**Independent Test**: Launch with valid synthetic settings and isolated supporting services.

**Acceptance Scenarios**:

1. **Given** valid settings and available prerequisites, **when** staging starts, **then**
   a read-only availability check succeeds without exposing sensitive values.
2. **Given** a refused launch, **when** the operator corrects all faults and starts again,
   **then** the same availability check succeeds without disabling validation.

### User Story 3 - Preserve development startup (Priority: P2)

As a developer, I need existing local startup procedures to keep working.

**Why this priority**: Staging safeguards must preserve local workflows and validation.

**Independent Test**: Compare identical isolated development cases before and after the change.

**Acceptance Scenarios**:

1. **Given** a valid local configuration, **when** development is selected explicitly or
   by the existing default, **then** startup succeeds without new required settings.
2. **Given** a missing required local secret, **when** development starts, **then** the
   existing refusal remains in effect.

### Edge Cases

- Test each signing secret separately at nine and ten nonblank characters.
- Include a malformed address containing a synthetic credential marker.
- If a required supporting service is unavailable, startup must never report readiness
  or disclose connection details, even when the address is well formed.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A launch designated for staging MUST validate the required set below before
  serving requests. Missing, empty and whitespace-only values MUST fail validation.
  Development defaults and local credentials MUST NOT satisfy missing staging requirements.
- **FR-002**: The connection address MUST be a well-formed absolute database URL with a
  supported scheme and host. Each signing secret MUST meet the existing ten-character
  minimum. An address without a host or with an unsupported scheme MUST fail.
- **FR-003**: Invalid configuration MUST end the launch with a nonzero exit status,
  no readiness announcement and no accepted requests, even transiently.
- **FR-004**: Configuration errors MUST identify an affected setting by name and a safe
  reason such as missing or invalid. All launch paths MUST keep credentials, connection
  strings and sensitive input fragments out of logs, console output and diagnostics.
- **FR-005**: With valid configuration and isolated prerequisites available, staging MUST
  become available for a read-only check. Failed prerequisite checks MUST prevent readiness.
- **FR-006**: Development MUST retain its current mode selection, defaults, required
  inputs and acceptance or refusal behavior.

### Key Entities

- **Required staging settings** comprise the database connection address (DATABASE_URL),
  access signing secret (JWT_ACCESS_SECRET) and refresh signing secret (JWT_REFRESH_SECRET).
- **Launch outcome** records readiness, refusal reason and affected setting name where
  applicable. Test evidence must contain no configuration values.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All 14 negative cases exit unsuccessfully with zero accepted requests and
  zero readiness announcements. Cover nine absence cases (three settings by three forms),
  two address faults (missing host and unsupported scheme), two short-secret cases and
  one combined failure with local defaults available.
- **SC-002**: For every negative case an operator can identify a faulty setting and its
  failure category from the diagnostic alone. Across all launches, zero synthetic secret
  markers or connection strings appear in output or retained evidence.
- **SC-003**: Both a fresh valid launch at the secret length boundary and a corrected
  relaunch pass the read-only check. An unavailable prerequisite yields zero ready signals.
- **SC-004**: All three development cases match baseline outcomes. Every scenario uses
  synthetic inputs with zero contacts to live or shared services.

## Assumptions

- The isolated exercise explicitly designates staging before validation. Leafyy currently
  recognizes development, test and production. Planning must define how staging is selected
  without silently falling back to development or assuming a deployed environment.
- The required set follows current mandatory startup inputs. Settings with existing defaults
  remain optional. Supporting services and all credentials are disposable and isolated.
- Live deployment, secret storage and rotation, TLS and origin configuration, database
  schema changes and dependency changes are excluded. This outcome alone cannot close
  OPS-1 or authorize release.
