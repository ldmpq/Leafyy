# Leafyy Constitution

## Core Principles

### I. Product Consistency

Follow [approved decisions D01–D12](../../docs/product-decisions.md). Inventory affected
behavior before refactoring. Preserve Leafyy branding, mascot, learning structure and
features unless explicitly approved otherwise. Distinguish loading, error, empty,
unavailable and disabled states. Never fabricate production data or report unconfirmed success.

### II. Simplicity First

Choose the smallest maintainable change that meets the approved requirements. Reuse
nearby patterns and justify any new abstraction with a current need. Exclude unrelated work.

### III. Architecture Integrity

Preserve the React and TypeScript SPA, Express feature modules, Drizzle ORM and PostgreSQL.
Keep validation, controllers and services in their existing roles. Verify API changes across
both clients and services and update the relevant contract documentation.

### IV. Security by Design

Never expose secrets or weaken security controls. Verify authentication, authorization,
ownership and input validation for each affected operation. Validate inputs with Zod.
Enforce access in the API using verified identity and visibility rules for reads and writes.
Never rely on UI guards or fallback identities.

### V. Testing and Quality

Retain existing tests and add regression cases for changed behavior. Run targeted checks
during development with isolated synthetic data. Verify account boundaries for data access.
Compare material UI changes before and after in a browser. Record gaps and failures honestly.

### VI. Lean AI Workflow

Limit context to the task, its dependencies and applicable rules. Keep subagents disabled
by default. Obtain explicit human authorization before delegating and bound each assignment.

### VII. Human Governance

Obtain explicit human approval before changing dependencies, architecture or databases,
and before Git delivery, including branch changes, commits, pushes and merges. Review and
report migration contents, compatibility and data impact before seeking separate execution
approval. Product approval alone never authorizes implementation, data changes or release.

## Review and Integration

Inspect the working tree before editing and preserve unrelated changes. Confirm technical
scope and approvals for each roadmap package. Before integration, review the final diff and
run full regression on the exact candidate. Record results and resolve failures or missing
checks before integrating. Placeholder scripts and green CI alone cannot establish readiness.

## Release Blockers

Prioritize all P0 items even while documentation awaits approval. Every open P0 blocks
release. Keep all seven [Milestone 1 blockers](../../docs/product-improvement-roadmap.md)
active until each has documented acceptance evidence and Security and Operations approval.
They cover dependencies (SEC-1), error and log sanitization (SEC-2), sessions (SEC-3),
environment secrets (OPS-1), restore drills (OPS-2), monitoring and rollback (OPS-3),
and PostgreSQL permissions and integrity (INT-1). Deployment requires separate approval.

## Governance

All [AGENTS.md rules](../../AGENTS.md) remain binding. Check compliance during planning
and final review. Escalate conflicts to the repository owner before affected work proceeds.
Amendments require a written rationale, impact review and explicit owner approval.
Update the version and amendment date and verify template alignment. Increment MAJOR for
incompatible changes, MINOR for new or expanded rules and PATCH for clarifications.

**Version**: 1.0.0 | **Ratified**: 2026-12-27 | **Last Amended**: 2026-12-27
