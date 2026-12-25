# Leafyy Agent Instructions

These instructions apply to the entire repository. Follow existing code and nearby conventions; do not infer undocumented runtime or deployment behavior. The source-grounded overview is in [docs/repository-analysis.md](docs/repository-analysis.md).

## 1. Project overview

Leafyy is a Chinese-language learning application. The repository contains a React single-page frontend in `frontend/`, a TypeScript/Express API in `backend/`, and a PostgreSQL service definition in `docker-compose.yml`. Backend feature areas include authentication, vocabulary, topics, decks, SRS, quizzes, translation, favorites, library, and dashboard. API mounting is defined in `backend/src/app.ts`.

## 2. Verified technology stack

- **Frontend:** React 19, TypeScript, Vite, React Router, Zustand, Axios, Tailwind CSS 4, `next-themes`, `lucide-react`, `emoji-picker-react`, and `hanzi-writer` (`frontend/package.json`).
- **Backend:** Node.js/TypeScript, Express 5, Drizzle ORM and Drizzle Kit, PostgreSQL, Zod, JWT, bcryptjs, CORS, Swagger, dotenv, Google Generative AI, `google-translate-api-x`, OpenCC, and `pinyin-pro` (`backend/package.json`).
- **Database:** PostgreSQL; local Compose configuration uses PostgreSQL 16 Alpine (`docker-compose.yml`).
- **ORM:** Drizzle ORM. Do not describe or implement this project as using Prisma.

Use the package manifests as the source of truth for dependencies and available scripts; do not add dependencies or assume tools that are not declared.

## 3. Frontend architecture and conventions

- Application entry: `frontend/src/main.tsx`; page routing: `frontend/src/App.tsx`.
- Pages and feature UI are under `frontend/src/pages/`; shared UI and client infrastructure are under `frontend/src/shared/` (including `lib/`, `router/`, and `store/`).
- Follow the organization and naming style of the nearest existing page/component/hook. Keep shared behavior in the existing shared areas where that matches nearby code.
- Use React and TypeScript patterns consistent with surrounding code. Respect frontend TypeScript checks (`frontend/tsconfig.app.json`) and ESLint rules (`frontend/eslint.config.js`); avoid introducing unused locals/parameters and handle lint warnings deliberately.
- Do not treat `ProtectedRoute` as a security boundary: it only checks for a locally stored token. Enforce access on the API as well.

## 4. Backend architecture and conventions

- API assembly and route mounts: `backend/src/app.ts`; process startup: `backend/src/server.ts`.
- Feature modules live under `backend/src/modules/<feature>/`. Follow the existing route/controller/service/validation organization when editing a feature; use shared middleware, schema, types, and utilities under `backend/src/shared/` where appropriate.
- Use the existing Express, TypeScript, Drizzle, and Zod conventions. Backend TypeScript has `strict: true` in `backend/tsconfig.json`.
- Routes should make validation and authentication middleware explicit. Existing shared middleware includes `backend/src/shared/middlewares/validate.middleware.ts` and `backend/src/shared/middlewares/auth.middleware.ts`.

## 5. Database and Drizzle ORM conventions

- PostgreSQL schema declarations are in `backend/src/shared/schema/index.ts`; connection setup is in `backend/src/config/database.ts`; Drizzle configuration and migrations are under `backend/drizzle.config.ts` and `backend/drizzle/`.
- Use Drizzle schema/query APIs and PostgreSQL-compatible migrations. Do not introduce Prisma or an alternate persistence layer without explicit direction.
- Before proposing a database change, inspect the current schema, related queries, migration journal, and existing migrations. Check for schema/migration drift rather than assuming generated migrations match current database state.
- Explain the intended migration and its compatibility/data implications. **Do not execute, apply, push, or otherwise run database migrations or schema-changing operations without explicit user approval.** Generating a migration file is also a database change proposal: review its contents and report it before any execution.
- Treat scripts that delete, truncate, reseed, or import data as potentially destructive. Inspect their effects and obtain explicit approval before running them.

## 6. API communication conventions

- API routes are mounted under `/api/` in `backend/src/app.ts`. Follow existing feature route paths and response conventions; document API contract changes in the relevant route/API documentation where applicable.
- The current frontend Axios client is `frontend/src/shared/lib/axiosClient.ts`; it sets the local API base URL, JSON headers, credentials, and Bearer access-token behavior. Do not assume production URLs or deployment overrides from this local configuration.
- Validate request bodies, parameters, and query values with the existing Zod validation approach before using them. Verify how the shared validation middleware handles the schema shape used by the endpoint.
- For external translation or AI integrations, preserve clear error handling and do not assume network/provider availability.

## 7. Authentication and authorization rules

For every security-sensitive change, explicitly verify **authentication, authorization, ownership, and input validation** for the affected endpoint and data. Do not infer access control from frontend routing or UI visibility.

- Backend authentication uses `authenticateJwt` in `backend/src/shared/middlewares/auth.middleware.ts`; authenticated identity is derived from the verified token payload. Check the actual payload fields and request typing when consuming identity.
- Inspect route-level middleware before changing behavior. Confirm whether an endpoint is intentionally public or must be authenticated; do not silently broaden access.
- For user-owned records, scope reads and writes to the authenticated user and verify ownership before mutation. Consider private/public visibility rules for reads.
- Validate authorization for every related operation, not only create/delete paths. Never use a fallback user identity for user-specific writes.
- The frontend token-presence check in `frontend/src/shared/router/ProtectedRoute.tsx` is not a substitute for API authorization.
- When changing login, token refresh, logout, or credential handling, compare the frontend contract (`frontend/src/shared/lib/axiosClient.ts`, `frontend/src/shared/store/authStore.ts`) with the backend auth routes/services before editing either side.
- Never expose tokens, passwords, database connection strings, or other credentials in source, logs, reports, or responses.

## 8. Coding standards

- Keep changes focused and consistent with the style of the files being modified; avoid unrelated refactors.
- Preserve TypeScript types and handle errors explicitly. Do not add broad `any` types where a suitable type can be used; frontend lint currently warns on explicit `any`.
- Keep request parsing, authorization, database access, and response formatting in the roles used by the surrounding feature module; do not introduce new architectural layers without evidence or need.
- Update Swagger annotations or adjacent API documentation when changing a documented endpoint contract.
- Never log sensitive data, including credentials, tokens, database connection strings, or personal information.

## 9. Testing requirements

- Add or update tests for behavior changed, especially auth, authorization/ownership, validation, database operations, and cross-layer API contracts. Do not claim a behavior is tested unless a real test executed it.
- The current `test` scripts in `frontend/package.json` and `backend/package.json` are placeholders that exit successfully; they do not establish coverage. If changing test infrastructure, first inspect repository dependencies and CI (`.github/workflows/ci.yml`) and describe any required additions.
- Use only scripts actually present in the relevant package manifest. Current package scripts include frontend `dev`, `build`, `lint`, `test`, `preview` and backend `dev`, `build`, `start`, `db:generate`, `db:migrate`, `db:push`, and `db:studio`.
- Do not run migration or schema-push scripts as part of testing without explicit user approval. Prefer tests isolated from shared or production data.

## 10. Git and change management rules

- Inspect the working tree before editing and preserve unrelated user changes. Do not overwrite or revert changes that are not part of the task.
- Keep each change limited to the requested scope. Do not edit generated assets, lockfiles, environment files, or unrelated configuration unless the task requires it; explain any necessary generated-file changes.
- Never add secret values, credentials, local `.env` files, or generated sensitive data to changes. Do not print secret values while inspecting configuration.
- Review the final diff for unintended files and behavior. Do not commit, push, or alter branches unless explicitly requested.
- For database changes, provide a migration summary and wait for explicit approval before executing any database-changing command.

## Product and Existing Feature Preservation

- Follow [approved Product Decisions D01–D12](docs/product-decisions.md). Preserve user-facing functionality unless removal or replacement is explicitly approved.
- Inventory affected behavior before refactoring. Compare behavior and UI before and after changes. Preserve Leafyy branding, mascot, learning structure and architecture unless separately approved.
- Never fabricate production data to fill gaps or report success before confirmation. Distinguish loading, error, empty, unavailable and disabled states.
- Add regression tests for affected behavior. Verify material user-facing changes in a browser. Passing automated tests alone cannot establish complete product quality.

## Verified unknowns

Production hosting and URLs, deployment-time configuration, live database state, migration history outside the repository, and external-provider availability are not established by the checked-in source. Verify these with the user or deployment documentation rather than assuming them.
