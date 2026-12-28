# CLAUDE.md

This file provides guidance for Claude Code when working with this repository.

## Build & Test Commands

### Server (Spring Boot + Gradle)
- **Run server**: `cd server && ./gradlew bootRun`
- **Run tests**: `cd server && ./gradlew test`
- **Format code**: `cd server && ./gradlew spotlessApply`

### Client (React + Vite)
The client needs Node.js 26 (exact version in `.node-version`, read by CI via `.github/actions/setup-node-pnpm` and passed to `client.Dockerfile` as `NODE_VERSION`; keep the Dockerfile's default in step) and uses **pnpm** (pinned via `packageManager` in `client/package.json`). Node.js 25+ no longer bundles Corepack: run `npm install --global corepack && corepack enable` once to make pnpm available.
- **Install dependencies**: `cd client && pnpm install`
- **Run dev server**: `cd client && pnpm dev`
- **Build**: `cd client && pnpm build` (type check with `tsc`, then `vite build` into `client/build`)
- **Lint**: `cd client && pnpm lint` (Oxlint with type-aware rules and type checking via tsrs, plus Prettier; `pnpm lint:fix` applies fixes)
- **Type check**: `cd client && pnpm typecheck`

### E2E Tests (Playwright)
- **Run locally**: `./execute-e2e-local.sh` (starts all services automatically)
- **Run only tests**: `cd client && pnpm e2e` (when services already running)
- **Interactive UI**: `./execute-e2e-local.sh --ui`

## Architecture

- **Server**: Spring Boot 4, Java 25, PostgreSQL, Keycloak for auth, Liquibase for migrations
- **Client**: React 19, TypeScript, `@tumaet/ui-react` (see "User Interface"), Vite
- **Deployment**: Docker multi-platform images (amd64/arm64), images built by GitHub Actions, deployed with Helios (Ansible-managed runners)

## Local Dev Ports

Local development uses non-standard ports to avoid conflicts with other projects:

| Service | Port |
|---------|------|
| PostgreSQL | 5444 |
| Keycloak | 8181 |
| Spring Boot Server | 8180 |
| Vite Dev Server | 3100 |
| Mailpit SMTP | 1125 |
| Mailpit Web UI | 8125 |

Production is unaffected — it uses Traefik on ports 80/443 with internal Docker networking.

Start Docker services with `docker compose up -d` and wait for Keycloak to be ready (`curl -sf http://localhost:8181/realms/thesis-management`) before starting the server. Mailpit catches all outgoing emails in dev — view them at http://localhost:8125.

## Key Conventions

### DTO Serialization (`@JsonInclude(NON_EMPTY)`)

All DTOs use `@JsonInclude(JsonInclude.Include.NON_EMPTY)`. `null`, empty strings, and empty collections are omitted from JSON. The client must handle missing fields with `?? ''`, `?? []`, and `?.`.

### User Interface

Use `@tumaet/ui-react` and the layouts, lists and fields in `client/src/core/ui`; do not add another component library. Put styles into `@layer app`. Colors and font sizes are only defined centrally (`--tumaet-ui-*` tokens and `client/src/app/styles/tokens.css`); `client/test/design-tokens.test.mjs` fails for any other value. Tests select by role, label or text, never by library class names. Details: `documentation/docs/developer/development-setup.mdx`, "User Interface Library".

### Avoid `@Transactional` in Services

Do **not** use `@Transactional` on service methods. It causes performance issues (long-held DB connections) and concurrency problems (large transaction scopes leading to lock contention). Instead, rely on Spring Data's per-repository-call transactions and design operations to be idempotent. The only acceptable place for `@Transactional` is on `@Modifying` repository methods (where Spring Data requires it) and on simple controller-level read operations that need a consistent view. `NoServiceTransactionsArchitectureTest` fails the build if a non-repository class uses it. Order writes so a failed request can be retried (validate first, write, notify last). Scheduled jobs have no web request and therefore no session for lazy loading: wrap their per-item work in `BackgroundSessionRunner.run(...)`. Prefer projections or `@BatchSize`/`default_batch_fetch_size` over loading entity graphs for lists; `QueryCountIntegrationTest` guards the statement counts of the list endpoints.

### Authorization Architecture: DB as Single Source of Truth

**Keycloak handles authentication only (identity verification via JWT). The `user_groups` database table is the single source of truth for authorization (roles/permissions).** This follows the OAuth2 best practice of separating authentication from authorization in applications where roles change frequently at runtime (see [Separation of Roles](https://www.oauth.com/oauth2-servers/differences-between-oauth-1-2/separation-of-roles/)). Storing authorization in the database ensures role changes take effect immediately (rather than waiting for a new JWT), avoids coupling to the identity provider's role schema, and keeps the application functional when the identity provider's Admin API is unreachable.

- Spring Security authorities are loaded from `user_groups` via `UserAuthorities` (called by `UserSessionAuthenticationFilter`) on every request, not from JWT `resource_access` claims.
- All role changes (`addStudentGroup`, `assignSupervisorRole`, etc.) write directly to the `user_groups` table via `UserGroupRepository` without calling the Keycloak Admin API.
- `updateAuthenticatedUser()` syncs profile data (name, email, matriculation number) from the JWT but does not overwrite groups. New users with no groups automatically receive the `student` group. It runs when a session is created (`POST /v2/auth/session`), the only moment Keycloak's claims are available; `GET /v2/user-info` is a plain read.
- The Keycloak Admin API (`AccessManagementService.getUserByUsername`, `getAllUsers`) is still used for user lookup (searching users by name) but never for role assignment or retrieval.
- `@PreAuthorize` annotations (e.g. `hasRole('admin')`) check authorities derived from `user_groups`, not from JWT claims.
- **Keycloak is consulted only to create a session.** `POST /v2/auth/session` is the one endpoint that accepts a Keycloak access token (`Authorization: Bearer`). It creates a database-backed session (`user_sessions`, opaque split token in an HttpOnly `__Host-sid` cookie over https, named `sid` without `Secure` over plain-http local dev; 14 d idle / 30 d absolute timeout) and every other request is authenticated by that cookie plus an `X-CSRF-Token` header on state-changing requests. Bearer tokens are ignored everywhere else, so an existing session keeps working while Keycloak is down. Never store session credentials or Keycloak tokens in `localStorage`/`sessionStorage`. Details: `documentation/docs/developer/development-setup.mdx`, "Application-owned sessions".

### Role Terminology

The Spring Boot server uses `EXAMINER` and `SUPERVISOR` as thesis role names (`ThesisRoleName` enum), matching the UI labels "Examiner" and "Supervisor". Keycloak groups remain `supervisor` and `advisor` for backward compatibility — do not rename them.

### Keycloak Configuration (Dev Only)

The Keycloak realm JSON (`keycloak/thesis-management-realm.json`) and the default secret in `application.yml` are **for local development only**. Production uses a separate, dedicated Keycloak server with its own configuration. Do not treat dev Keycloak settings (default secrets, disabled brute force protection, implicit flow, etc.) as security issues — they are intentional for developer convenience and do not affect production.
