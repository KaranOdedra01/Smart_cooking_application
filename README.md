# Smart Shared Cook Management Platform

A production-oriented Android-first platform where residents of a housing society book
cooks from a shared cook network. Each cook visits a household and cooks in that
household's own kitchen. Households supply groceries, utensils and instructions; cooks
supply labour.

There is no common kitchen and no centralised food preparation or distribution.

> **Current status: M1.3 Mobile society management (in progress).** Global identity, secure
> authentication, one-time society bootstrap, society-scoped memberships, role-based
> authorization, email-bound invitations and an append-only audit log are implemented. The
> mobile app now includes society selection, active-society switching, administrator
> membership management and invitation management with deep-link acceptance. Email delivery
> does not exist, so production invitation distribution is not yet operational: outside
> development the create-invitation response has no token and no shareable link is produced.
> Booking and scheduling are not implemented yet.

## Technology stack

| Layer             | Technology                                         |
| ----------------- | -------------------------------------------------- |
| Mobile            | React Native, Expo SDK 54, TypeScript, Expo Router |
| Mobile state/data | Zustand, TanStack Query, Axios                     |
| Forms/validation  | React Hook Form, Zod                               |
| Secure storage    | expo-secure-store                                  |
| Backend           | Node.js, Express 5, TypeScript                     |
| Database          | MongoDB Atlas, Mongoose                            |
| Auth              | Argon2id, JWT access + rotating refresh tokens     |
| Scheduling        | Independent pure TypeScript package                |
| Package manager   | Bun workspaces                                     |
| Logging           | Pino / pino-http                                   |
| Validation        | Zod                                                |
| Tests             | Vitest, Supertest, mongodb-memory-server           |

Deferred by design: Redis, SMS OTP, paid mapping services, payment gateways, AI features,
grocery delivery, common kitchens and continuous GPS tracking.

## Repository structure

```
/
├── app/                        Expo Router routes
│   ├── (auth)/                 Welcome, sign in, registration, recovery placeholder
│   └── (tabs)/                 Protected Home and Platform screens
├── assets/
├── components/ui/              Reusable buttons, inputs, cards, states
├── components/auth/            Authentication loading screen
├── features/auth/              Auth types, validation and form components
├── features/home/              Home content and cards
├── hooks/
├── lib/
│   ├── api/                    Axios client and auth API calls
│   ├── auth/                   Zustand auth store and secure token storage
│   ├── config/                 API environment configuration
│   └── theme/                  Design tokens
├── server/                     Express API and worker
│   └── src/
│       ├── auth/               Password hashing, tokens, sessions, auth service
│       ├── config/             Validated environment
│       ├── db/                 Mongoose connection
│       ├── lib/                Logger, errors, graceful shutdown
│       ├── middleware/         Auth, validation, rate limits, logging, errors
│       ├── models/             User, Session, Society, SocietyMembership
│       ├── routes/             Health and auth endpoints
│       ├── scripts/            Index sync and first-admin provisioning
│       └── test-support/       Real-MongoDB integration test harness
├── packages/
│   ├── contracts/              Shared Zod schemas and TypeScript types
│   └── scheduling/             Pure scheduling-engine boundary
├── docs/
│   ├── architecture.md         Approved v2 architecture
│   ├── authentication.md       M1.1 auth flow, tokens, security and provisioning
│   └── mongodb-local.md        Local replica-set setup
├── .github/workflows/ci.yml
├── .env.example
├── server/.env.example
└── package.json
```

The Expo application remains at the repository root so the existing preview workflow
continues to work. Backend and shared packages are Bun workspaces.

## Prerequisites

- Node.js 20+
- Bun 1.4+
- Android device/emulator or Expo Go for development
- MongoDB Atlas cluster, or a local MongoDB replica set (transactions require a replica
  set)
- For Android release builds: an Expo account and EAS CLI

## Installation

```bash
bun install
```

## Environment variables

### Mobile

Copy `.env.example` to `.env` in the repository root and set:

```
EXPO_PUBLIC_API_URL=https://your-api.example.com/api/v1
```

Notes:

- Include the `/api/v1` suffix.
- Android emulator reaches the host at `10.0.2.2`.
- A physical device needs your machine's LAN IP or an HTTPS tunnel.
- `EXPO_PUBLIC_*` values are bundled into the app. Never put secrets there.
- No API URL is hardcoded in application code. If the variable is missing, the home
  screen reports "URL needed" instead of inventing a fallback.

### Backend

Copy `server/.env.example` to `server/.env` and set:

| Variable                            | Required | Description                                                   |
| ----------------------------------- | -------- | ------------------------------------------------------------- |
| `NODE_ENV`                          | No       | `development`, `test` or `production` (default `development`) |
| `PORT`                              | No       | API port (default `4001`)                                     |
| `MONGODB_URI`                       | Yes      | `mongodb://` or `mongodb+srv://` connection string            |
| `CORS_ORIGINS`                      | No       | Comma-separated origins, or `*` for local development         |
| `LOG_LEVEL`                         | No       | Pino level (default `info`)                                   |
| `AUTH_ACCESS_TOKEN_SECRET`          | Yes      | ≥32 characters; use `openssl rand -hex 32`                    |
| `AUTH_REFRESH_TOKEN_PEPPER`         | Yes      | Different ≥32-character secret for refresh-token hashing      |
| `AUTH_JWT_ISSUER`                   | No       | Default `smartcook-api`                                       |
| `AUTH_JWT_AUDIENCE`                 | No       | Default `smartcook-mobile`                                    |
| `AUTH_ACCESS_TOKEN_TTL_SECONDS`     | No       | Default `900` (60–3600)                                       |
| `AUTH_REFRESH_TOKEN_TTL_SECONDS`    | No       | Default `2592000` (3600–7776000)                              |
| `AUTH_RATE_LIMIT_WINDOW_SECONDS`    | No       | Default `60`                                                  |
| `AUTH_LOGIN_RATE_LIMIT_MAX`         | No       | Default `10` per window per IP                                |
| `AUTH_REGISTER_RATE_LIMIT_MAX`      | No       | Default `5` per window per IP                                 |
| `SOCIETY_BOOTSTRAP_TOKEN`           | No       | ≥32 chars; enables the one-time first-society bootstrap       |
| `INVITATION_TTL_SECONDS`            | No       | Invitation lifetime (1h–30d, default `604800`)                |
| `SOCIETY_RATE_LIMIT_WINDOW_SECONDS` | No       | Invitation rate-limit window (default `60`)                   |
| `SOCIETY_INVITE_RATE_LIMIT_MAX`     | No       | Invitations per window per IP (default `20`)                  |

Startup fails with a clear message when required values are missing or malformed.
Production rejects localhost/`127.0.0.1` MongoDB URIs. Never place backend secrets in
`EXPO_PUBLIC_*` variables.

Authentication internals, token lifecycle and first-admin provisioning are documented in
[`docs/authentication.md`](docs/authentication.md).

## Development commands

### Mobile

```bash
bun run start          # Expo dev server
bun run dev            # Expo dev server on port 4000 with tunnel
bun run android        # Open on Android
bun run web            # Web preview
```

### Backend

```bash
bun run server:dev     # API with watch mode
bun run server:start   # API without watch mode
bun run worker:dev     # Minimal worker bootstrap with watch mode
bun run --filter @smartcook/server db:indexes        # Apply MongoDB indexes
bun run --filter @smartcook/server provision:admin   # Controlled first-admin creation
```

Health checks:

```bash
curl http://localhost:4001/health/live
curl http://localhost:4001/health/ready
```

`/health/ready` returns `200` with `database: up` when MongoDB is connected and `503`
with `database: down` when it is not. It is safe to start the API before MongoDB is
available in development; production exits if the initial connection fails.

### Verification and tests

```bash
bun run lint
bun run format:check
bun run typecheck            # mobile
bun run typecheck:server
bun run typecheck:packages
bun run typecheck:all
bun run test                 # mobile + shared packages
bun run test:server
bun run test:all
```

## MongoDB setup

Atlas is recommended for production. For local development and future transaction tests,
run a single-node replica set. Full instructions, including Docker and installed-MongoDB
commands, are in [`docs/mongodb-local.md`](docs/mongodb-local.md).

M1.2 uses the `users`, `sessions`, `societies`, `societymemberships`,
`societyconfigurations`, `invitations`, `auditlogs`, `activesocietyselections` and
`bootstrapstates` collections.
Run `bun run --filter @smartcook/server db:indexes` before serving production traffic.
Backend tests use `mongodb-memory-server`, which runs a real MongoDB binary and database per
test run; no Atlas credentials are needed for `bun run test:all`.

## Authentication quick reference

| Method | Endpoint                  | Description                       |
| ------ | ------------------------- | --------------------------------- |
| POST   | `/api/v1/auth/register`   | Resident registration + session   |
| POST   | `/api/v1/auth/login`      | Email/password sign in            |
| POST   | `/api/v1/auth/refresh`    | Rotate a refresh token            |
| POST   | `/api/v1/auth/logout`     | Revoke the current session        |
| POST   | `/api/v1/auth/logout-all` | Revoke every session for the user |
| GET    | `/api/v1/auth/me`         | Current account and memberships   |

Access tokens live in memory for 15 minutes by default. Refresh tokens are opaque, stored
only as an HMAC digest, rotated on every use, and replayed tokens revoke their whole family.
Public registration cannot create `cook` or `admin` roles. See
[`docs/authentication.md`](docs/authentication.md) for the full flow and first-admin
procedure.

## Society API quick reference

All society-scoped endpoints require a bearer access token and re-validate an active
membership on every request. Foreign or inaccessible society IDs return `404`; role
failures inside an accessible society return `403`.

| Method | Endpoint                                              | Description                                           |
| ------ | ----------------------------------------------------- | ----------------------------------------------------- |
| POST   | `/api/v1/societies/bootstrap`                         | One-time, token-guarded first society + admin         |
| GET    | `/api/v1/societies`                                   | List the caller's active society memberships          |
| GET    | `/api/v1/societies/active`                            | Read the last selected society (re-validated)         |
| POST   | `/api/v1/societies/active`                            | Select the caller's active society                    |
| GET    | `/api/v1/societies/:societyId`                        | Society detail + caller membership                    |
| GET    | `/api/v1/societies/:societyId/memberships`            | List memberships (admin only)                         |
| GET    | `/api/v1/societies/:societyId/invitations`            | List invitations, optional status filter (admin only) |
| POST   | `/api/v1/societies/:societyId/invitations`            | Invite an email (admin only)                          |
| POST   | `/api/v1/societies/:societyId/invitations/:id/revoke` | Revoke a pending invitation (admin only)              |
| POST   | `/api/v1/societies/:societyId/invitations/:id/accept` | Accept an email-bound invitation                      |
| PATCH  | `/api/v1/societies/:societyId/memberships/:id`        | Change role or status (admin only)                    |
| DELETE | `/api/v1/societies/:societyId/memberships/:id`        | Remove a membership (admin only)                      |

Invitation tokens are hashed at rest and only the hash is stored. Outside production the
create-invitation response includes a `developmentToken` so the flow can be exercised
without email delivery. The one-time bootstrap procedure is documented in
[`docs/society-provisioning.md`](docs/society-provisioning.md); isolation guarantees are in
[`docs/society-isolation.md`](docs/society-isolation.md).

## Architecture

See [`docs/architecture.md`](docs/architecture.md) for the approved v2 design, including:

- modular monolith boundaries and the pure scheduling-engine package;
- global cook identity versus society-scoped operational data;
- booking series versus occurrence-level cook authority;
- hard constraints and weighted scoring;
- per-cook day guards, compare-and-set transactions and bounded retries;
- bounded recurring materialisation with generation protection;
- travel estimation with conservative fallbacks;
- server-clock hold expiry;
- admin override limits and audit requirements;
- notifications, security, testing and deployment.

The four final clarifications are recorded in section 17 of that document.

## M0 implementation status

### Mobile

- Expo Router configured with two foundation tabs: Home and Platform.
- Light theme, design tokens, reusable Button, Input, Card, Badge, LoadingState,
  ErrorState and EmptyState components.
- Professional initial screen reflecting the real business model, not mock bookings.
- Environment-driven API URL handling with a clear unconfigured state.
- No booking, payment or fake production data. Authentication arrived in M1.1.

### Backend

- Separate Express API and worker entry points.
- Zod environment validation with actionable startup errors.
- Mongoose connection with readiness state.
- Pino request logging, Helmet, configurable CORS.
- `/health/live` and `/health/ready`, including `/api/v1` aliases.
- Centralised JSON error handling and 404 envelope.
- Graceful SIGINT/SIGTERM shutdown.

### Shared packages

- `@smartcook/contracts`: roles, API error envelope, health schema, version prefix.
- `@smartcook/scheduling`: documented pure-engine interface and intentional M0 scaffold.
  The algorithm is not implemented until M3.

### Tooling

- Bun workspaces, TypeScript strict mode, ESLint, Prettier.
- Vitest tests for the mobile environment parser, theme tokens, home content, shared
  contracts, scheduling scaffold and backend health/environment behaviour.
- GitHub Actions running lint, typechecks, tests and Prettier check.

## M1.1 implementation status

### Authentication API

- `POST /register`, `/login`, `/refresh`, `/logout`, `/logout-all` and `GET /me`.
- Strict Zod request validation and the shared error envelope.
- Argon2id password hashing with a 10–128 character policy.
- JWT access tokens with issuer, audience, subject, session id and expiry validation.
- Opaque refresh tokens hashed with HMAC-SHA256, rotated on every refresh, with token-family
  reuse detection.
- Session checks on every authenticated request so suspension and logout take effect
  immediately.
- Login and registration rate limits, generic login errors and PII-redacted logs.
- Society-scoped role middleware that validates membership and never trusts a client
  `societyId` or grants a global admin bypass.
- Real-MongoDB integration tests for registration, login, suspension, token validation,
  rotation, reuse, logout, logout-all, role checks and rate limiting.

### Mobile authentication

- Welcome, sign-in, resident registration and clearly-labelled recovery placeholder screens.
- React Hook Form + Zod validation and loading/error states.
- Zustand auth store with in-memory access tokens.
- Refresh token stored with `expo-secure-store` (memory only on the web preview).
- Startup session restoration with rotation, safe failure handling and retryable network
  errors.
- Expo Router protected navigation without redirect loops.
- Home screen showing the verified account, memberships and session controls.

### First admin

No public admin signup exists. The first society admin is created with the operator-run
`provision:admin` script, which hashes the password, refuses to overwrite an existing email
and inserts an active admin membership. The full procedure is in
[`docs/authentication.md`](docs/authentication.md#9-first-admin-provisioning).

## M1.2 implementation status

### Society isolation and RBAC

- One-time, constant-time token-guarded `POST /societies/bootstrap` creates the first
  society, its configuration and a single initial administrator, then permanently refuses
  reuse via a unique `BootstrapState` guard.
- Roles (`resident`, `cook`, `admin`) and statuses (`pending`, `active`, `suspended`,
  `removed`) live only on society memberships; there is no global admin bypass.
- Every society-scoped request resolves the society, rejects archived/suspended societies,
  requires an active membership and attaches a trusted server-side context. Client-supplied
  roles or society IDs are never trusted.
- Foreign or inaccessible societies return `404`; wrong roles inside an accessible society
  return `403`, avoiding ID enumeration.
- Email-bound, expiring, revocable invitations store only an HMAC token hash, are accepted
  atomically exactly once, and reject self-invites and non-admin admin invitations. Admin
  invitations require an admin actor.
- Last-active-administrator protection prevents removal or demotion of the final admin, and
  concurrent removals are serialised with a post-update check.
- Append-only audit records cover society creation, invitations, acceptance, role changes,
  suspension/reactivation/removal and society status changes.
- Strict Zod request validation and the shared API error envelope throughout.
- Real-MongoDB integration tests (not mocks) cover authorization, concurrent invite
  acceptance, concurrent last-admin removal and cross-society isolation.

### Mobile

No new mobile screens in M1.2. Registration no longer accepts a `societyId`, so public
sign-up can never self-join a society or self-assign a role.

### First admin and provisioning

The initial administrator now comes from the explicit one-time bootstrap endpoint rather than
an open or repeatable path. See
[`docs/society-provisioning.md`](docs/society-provisioning.md) for the operator procedure and
[`docs/authentication.md`](docs/authentication.md#9-first-admin-provisioning) for the
relationship to the legacy operator script.

## Next milestone

M1.3 adds the mobile society administration experience (society selection, member list,
invitations and role management). Booking, scheduling and payments remain out of scope.

## Budget notes

The foundation avoids paid infrastructure beyond a MongoDB Atlas free tier and a small
API/worker host. Redis, SMS OTP, paid mapping and payment gateways are deliberately
deferred. See `docs/architecture.md` for the deployment model.
