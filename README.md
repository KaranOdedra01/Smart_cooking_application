# Smart Shared Cook Management Platform

A production-oriented Android-first platform where residents of a housing society book
cooks from a shared cook network. Each cook visits a household and cooks in that
household's own kitchen. Households supply groceries, utensils and instructions; cooks
supply labour.

There is no common kitchen and no centralised food preparation or distribution.

> **Current status: M0 Foundation.** The mobile shell, backend foundation, shared
> packages, tooling and health checks are in place. Authentication, booking flows and
> business features are not implemented yet.

## Technology stack

| Layer              | Technology                                         |
| ------------------ | -------------------------------------------------- |
| Mobile             | React Native, Expo SDK 54, TypeScript, Expo Router |
| Backend            | Node.js, Express 5, TypeScript                     |
| Database           | MongoDB Atlas, Mongoose                            |
| Auth (upcoming M1) | JWT access + rotating refresh tokens               |
| Scheduling         | Independent pure TypeScript package                |
| Package manager    | Bun workspaces                                     |
| Logging            | Pino / pino-http                                   |
| Validation         | Zod                                                |
| Tests              | Vitest, Supertest                                  |

Deferred by design: Redis, SMS OTP, paid mapping services, payment gateways, AI features,
grocery delivery, common kitchens and continuous GPS tracking.

## Repository structure

```
/
├── app/                        Expo Router routes
│   └── (tabs)/                 Home and Platform screens
├── assets/
├── components/ui/              Reusable buttons, inputs, cards, states
├── features/                   Feature-scoped code (home content for M0)
├── hooks/
├── lib/                        Theme tokens, API environment configuration
├── server/                     Express API and worker
│   └── src/
│       ├── config/             Validated environment
│       ├── db/                 Mongoose connection
│       ├── lib/                Logger, errors, graceful shutdown
│       ├── middleware/         Request logging, error handling
│       └── routes/             Health endpoints
├── packages/
│   ├── contracts/              Shared Zod schemas and TypeScript types
│   └── scheduling/             Pure scheduling-engine boundary
├── docs/
│   ├── architecture.md         Approved v2 architecture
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

| Variable       | Required | Description                                                   |
| -------------- | -------- | ------------------------------------------------------------- |
| `NODE_ENV`     | No       | `development`, `test` or `production` (default `development`) |
| `PORT`         | No       | API port (default `4001`)                                     |
| `MONGODB_URI`  | Yes      | `mongodb://` or `mongodb+srv://` connection string            |
| `CORS_ORIGINS` | No       | Comma-separated origins, or `*` for local development         |
| `LOG_LEVEL`    | No       | Pino level (default `info`)                                   |

Startup fails with a clear message when required values are missing or malformed.
Production rejects localhost/`127.0.0.1` MongoDB URIs.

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

M0 creates no business collections. It only connects Mongoose and reports readiness.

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
- No authentication, booking, payment or fake production data.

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

## Next milestone

M1 adds authentication, sessions, society membership and role-based access. It will not be
started until M0 is reviewed and approved.

## Budget notes

The foundation avoids paid infrastructure beyond a MongoDB Atlas free tier and a small
API/worker host. Redis, SMS OTP, paid mapping and payment gateways are deliberately
deferred. See `docs/architecture.md` for the deployment model.
