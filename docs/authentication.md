# Authentication

Status: M1.1 implementation. This document describes the shipped authentication and session
design. Password reset, email verification and MFA are intentionally not implemented yet.

## 1. Scope

M1.1 provides:

- Global user identity with secure email/password registration and sign in.
- Three roles (`resident`, `cook`, `admin`) held only through society memberships.
- Short-lived JWT access tokens and rotating opaque refresh tokens.
- Session revocation on logout and logout-all.
- Society-scoped role checks for future endpoints.
- Mobile welcome, sign-in, resident registration, recovery placeholder and secure session
  restoration.

Not in M1.1: password reset, email verification, MFA, society administration screens, cook or
admin dashboards, booking, scheduling, payments and notifications.

## 2. Identity and membership model

`users` is global identity: name, email, password hash and account status. A user is not
bound to a society in this collection.

`SocietyMembership` grants a role inside one society. Roles therefore never live on the
global user, and the same account can hold different membership states in different
societies in later milestones.

Public registration always creates an ordinary identity with **no society membership**:

- The request schema is strict. Fields such as `role`, `status`, `societyId` or any unknown
  property are rejected with `400 VALIDATION_ERROR`.
- An account can only gain a society membership by accepting an email-bound invitation
  issued by an admin, or by being the initial bootstrap administrator.
- Cook and society-admin memberships are never created by the public endpoint. Membership
  and role provisioning are described in [`society-provisioning.md`](society-provisioning.md)
  and [`society-isolation.md`](society-isolation.md).

## 3. Endpoints

All endpoints are under `/api/v1/auth`.

| Method | Path          | Auth   | Purpose                                 |
| ------ | ------------- | ------ | --------------------------------------- |
| POST   | `/register`   | none   | Create a resident identity and session  |
| POST   | `/login`      | none   | Verify credentials and create a session |
| POST   | `/refresh`    | none   | Rotate a refresh token                  |
| POST   | `/logout`     | Bearer | Revoke the current session              |
| POST   | `/logout-all` | Bearer | Revoke every session for the user       |
| GET    | `/me`         | Bearer | Return the account and memberships      |

Errors use the shared envelope from `@smartcook/contracts`:

```json
{
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Email or password is incorrect",
    "requestId": "…"
  }
}
```

Validation errors add `details.issues` with `path`, `message` and `code`. Authentication
responses never contain `passwordHash`, `refreshTokenHash` or raw sessions.

Common error codes:

| Code                      | Status | Meaning                                        |
| ------------------------- | ------ | ---------------------------------------------- |
| `VALIDATION_ERROR`        | 400    | Request body failed schema validation          |
| `INVALID_CREDENTIALS`     | 401    | Generic wrong email or password                |
| `ACCOUNT_UNAVAILABLE`     | 403    | Account is suspended or disabled               |
| `EMAIL_TAKEN`             | 409    | Normalised email already exists                |
| `UNAUTHORIZED`            | 401    | Missing, malformed or revoked access token     |
| `ACCESS_TOKEN_EXPIRED`    | 401    | Access JWT has expired                         |
| `INVALID_REFRESH_TOKEN`   | 401    | Unknown, malformed or expired refresh token    |
| `REFRESH_TOKEN_EXPIRED`   | 401    | Session lifetime has elapsed                   |
| `REFRESH_TOKEN_REUSED`    | 401    | Replay detected; the token family was revoked  |
| `SOCIETY_HEADER_REQUIRED` | 400    | Society-scoped route called without a valid id |
| `SOCIETY_NOT_FOUND`       | 404    | No active membership for that society          |
| `FORBIDDEN`               | 403    | Membership role is not allowed                 |
| `RATE_LIMITED`            | 429    | Login or registration rate limit exceeded      |

## 4. Password handling

- Passwords are hashed with **Argon2id** using `memoryCost: 19456 KiB`, `timeCost: 2`,
  `parallelism: 1`, `hashLength: 32` (OWASP baseline).
- Passwords are never logged, echoed or returned.
- Policy: 10–128 characters, at least one letter and one number.
- Login uses a dummy Argon2 verification when the account does not exist so that response
  timing does not trivially reveal whether an email is registered.
- Wrong email and wrong password return the same `INVALID_CREDENTIALS` message.
- A correct password on a suspended or disabled account returns `ACCOUNT_UNAVAILABLE`.

## 5. Token strategy

### Access token

- Signed JWT, `HS256`, with `iss`, `aud`, `sub` (user id), `sid` (session id), `jti`, `iat`
  and `exp`.
- Default lifetime: 15 minutes (`AUTH_ACCESS_TOKEN_TTL_SECONDS`, 60–3600).
- Held in mobile memory only. It is never written to secure storage, AsyncStorage or the
  Zustand persistence layer.
- On every authenticated request the API verifies the signature and claims, then loads the
  user and the session by `sid`. A token is rejected immediately when the session is
  revoked, the session has expired, the account is not active, or the account no longer
  exists. A JWT is therefore not treated as proof of account status indefinitely.

### Refresh token

- Opaque random value from `crypto.randomBytes(48)` encoded as base64url.
- Stored only as an HMAC-SHA256 digest keyed with `AUTH_REFRESH_TOKEN_PEPPER`. The raw token
  never touches the database.
- Default lifetime: 30 days (`AUTH_REFRESH_TOKEN_TTL_SECONDS`, 1 hour–90 days).
- Rotated on every successful refresh:
  1. The presented digest is looked up.
  2. A revoked session record means the token was replayed. The whole token family is
     revoked and `REFRESH_TOKEN_REUSED` is returned.
  3. The old session is revoked atomically with `findOneAndUpdate({_id, revokedAt: null})`.
     A concurrent loser re-reads state and is treated as reuse.
  4. A new session row in the same `tokenFamilyId` is created with a new refresh token and
     a new access token.
- Logout revokes the current session. Logout-all revokes every non-revoked session for the
  user. Because access tokens carry `sid`, revocation takes effect on the next request.

### Session records and indexes

`sessions` stores one document per issued refresh token (a rotated token keeps the old row
with `revokedAt`/`revokedReason` so replay can be detected):

- `userId` (indexed)
- `refreshTokenHash` (unique index; `select: false`)
- `tokenFamilyId` (indexed)
- `expiresAt` (TTL index, `expireAfterSeconds: 0`, cleanup only)
- `revokedAt`, `revokedReason`, `replacedBySessionId`
- `createdAt`, `lastUsedAt`, optional `deviceInfo`

TTL cleanup is not a correctness mechanism: every refresh and authenticated request checks
the clock explicitly.

## 6. Database schemas and indexes

### `users`

`fullName`, `email`, `normalizedEmail`, `passwordHash` (`select: false`), `status`
(`active | suspended | disabled`), timestamps.

- Unique index on `normalizedEmail`.
- Index on `status`.

### `sessions`

See section 5. Unique `refreshTokenHash`; `userId`; `tokenFamilyId`; compound
`(userId, revokedAt)`; TTL on `expiresAt`.

### `societies`

`name`, `normalizedName`, optional sparse-unique `slug`, `address`, `city`, `state`,
`postalCode`, `status` (`active | suspended | archived`), timestamps. M1.2 adds
`societyconfigurations`, `invitations`, `auditlogs`, `bootstrapstates` and
`activesocietyselections`; see [`society-isolation.md`](society-isolation.md).

### `societymemberships`

`userId`, `societyId`, `role` (`resident | cook | admin`), `status`
(`pending | active | suspended | removed`), optional `joinedAt`, `invitedBy`, timestamps.

- Unique compound index `(userId, societyId)`.
- Index `(societyId, role, status)`.
- Index `(userId, status)`.
- Index `(societyId, status, role)`.

Indexes are created automatically outside production. In production run
`bun run --filter @smartcook/server db:indexes` during deployment before serving traffic.

## 7. Society isolation and middleware sequence

No society is trusted from the client without a membership check. The M1.2 order for
society-scoped endpoints is:

1. `createRequestLogger` and body parsing.
2. `authenticate(config)` — verify the JWT and load the current user and session.
3. `createResolveSocietyContext({ source: 'params' | 'header' })` — resolve the society from
   `:societyId` (or `X-Society-Id`), reject archived/suspended societies, require an
   **existing** membership, require `status = active`, and attach `request.society` and
   `request.auth.society` (including the membership id and trusted role).
4. `requireSocietyRole(...allowedRoles)` — enforce the role from the trusted context.
5. `validateBody(schema)` — strict Zod validation.
6. Route handler — use `request.society` / `request.auth.userId`; never query with a
   client-supplied society id from the body.

A non-member receives `404 SOCIETY_NOT_FOUND` (not 403) to avoid confirming that a society
or membership exists, while a valid member with insufficient role receives `403`. There is
no global admin bypass: an admin is only an admin inside a society where an active admin
membership exists. Cross-society resource ids return `404`.

## 8. Rate limiting and logging

- In-memory fixed-window limiters protect `POST /login` and `POST /register`.
- Defaults: 10 login attempts and 5 registrations per 60 seconds per client IP
  (`AUTH_RATE_LIMIT_*`).
- Exceeding a limit returns `429 RATE_LIMITED` with the standard error envelope.
- Pino redacts `authorization`, cookies, `password`, `passwordHash`, `refreshToken`,
  `refreshTokenHash`, `accessToken`, `MONGODB_URI` and the JWT secrets. Request bodies are
  not logged.
- Limitation: the default store is per process. A multi-instance deployment should replace
  it with a shared store (for example Mongo-backed or a future Redis) without changing the
  route contract.

## 9. First admin provisioning

There is deliberately no public admin signup and no admin UI in M1.2. The first society and
its initial administrator are created by the **one-time bootstrap endpoint**, guarded by
`SOCIETY_BOOTSTRAP_TOKEN` and a unique single-document guard. The token can create the first
society and admin exactly once and can never mint additional admins afterwards.

The full operator procedure is documented in
[`society-provisioning.md`](society-provisioning.md). In summary:

1. Ensure `server/.env` contains `MONGODB_URI` and the auth secrets, then apply indexes:
   `bun run --filter @smartcook/server db:indexes`.
2. Set a random ≥32-character `SOCIETY_BOOTSTRAP_TOKEN` for the operation only.
3. `POST /api/v1/societies/bootstrap` with the `X-Bootstrap-Token` header, the society
   details and the initial admin's name, email and password. The password is hashed with
   Argon2id and never logged.
4. Unset the bootstrap token and restart the API so the endpoint is disabled.
5. Record who ran the bootstrap, when, and for which society.

The legacy `bun run --filter @smartcook/server provision:admin` script from M1.1 remains only
for recovery on an already-initialised deployment. It requires direct database access,
refuses to overwrite an existing email, and must not be used to create the initial society
instead of the bootstrap endpoint.

## 10. Mobile session handling

- Refresh token: `expo-secure-store` with `WHEN_UNLOCKED_THIS_DEVICE_ONLY`.
- Access token: Zustand in-memory state only.
- On startup the store reads the refresh token, calls `/auth/refresh`, stores the rotated
  token and marks the user authenticated. Failure clears the stored token and returns to
  the welcome screen. Network failures show a retryable error on the welcome screen.
- `refreshSession()` exchanges the stored refresh token for a new access token at any time
  (for example when a protected request returns `401`). It is single-flight: concurrent
  callers in the same auth epoch share one `/auth/refresh` request, so the client never
  replays the same refresh token and accidentally triggers reuse detection. A failed refresh
  clears the session and returns the user to the welcome screen.
- Every session transition (login, register, logout, logout-all, restore) bumps a monotonic
  auth epoch. A refresh captures the epoch when it starts and re-checks it before writing
  state or secure storage, so a late refresh response can never resurrect a session after
  logout or overwrite a newer login. SecureStore and in-memory state therefore stay
  consistent under concurrent 401s.
- Protected navigation uses Expo Router redirects:
  - `app/index.tsx` redirects by auth status.
  - `(auth)/_layout.tsx` sends authenticated users to `(tabs)`.
  - `(tabs)/_layout.tsx` sends unauthenticated users to `(auth)/welcome`.
  - The root shows a dedicated loading screen while restoration is in flight, avoiding
    navigation loops.
- The web preview keeps the refresh token in memory only because `expo-secure-store` is a
  native API. Web is a preview target, not a supported production client.

## 11. Environment variables

Server (`server/.env`, never commit):

| Variable                            | Required | Default            | Notes                                      |
| ----------------------------------- | -------- | ------------------ | ------------------------------------------ |
| `MONGODB_URI`                       | yes      | —                  | Atlas or replica set; no localhost in prod |
| `AUTH_ACCESS_TOKEN_SECRET`          | yes      | —                  | ≥32 chars; `openssl rand -hex 32`          |
| `AUTH_REFRESH_TOKEN_PEPPER`         | yes      | —                  | ≥32 chars; separate from the access secret |
| `AUTH_JWT_ISSUER`                   | no       | `smartcook-api`    | Validated on verify                        |
| `AUTH_JWT_AUDIENCE`                 | no       | `smartcook-mobile` | Validated on verify                        |
| `AUTH_ACCESS_TOKEN_TTL_SECONDS`     | no       | `900`              | 60–3600                                    |
| `AUTH_REFRESH_TOKEN_TTL_SECONDS`    | no       | `2592000`          | 3600–7776000                               |
| `AUTH_RATE_LIMIT_WINDOW_SECONDS`    | no       | `60`               | 1–86400                                    |
| `AUTH_LOGIN_RATE_LIMIT_MAX`         | no       | `10`               | Per window per IP                          |
| `AUTH_REGISTER_RATE_LIMIT_MAX`      | no       | `5`                | Per window per IP                          |
| `SOCIETY_BOOTSTRAP_TOKEN`           | no       | —                  | ≥32 chars; enables the one-time bootstrap  |
| `INVITATION_TTL_SECONDS`            | no       | `604800`           | 3600–2592000                               |
| `SOCIETY_RATE_LIMIT_WINDOW_SECONDS` | no       | `60`               | 1–86400                                    |
| `SOCIETY_INVITE_RATE_LIMIT_MAX`     | no       | `20`               | Invitations per window per IP              |

Mobile (`EXPO_PUBLIC_*`, public by definition):

| Variable              | Required | Notes                                                     |
| --------------------- | -------- | --------------------------------------------------------- |
| `EXPO_PUBLIC_API_URL` | yes      | Absolute URL including `/api/v1`; never put secrets in it |

Startup validation rejects missing/short secrets and unsafe lifetimes. Production also
rejects local MongoDB URIs.

## 12. Local testing

Automated backend tests use `mongodb-memory-server`, which starts a **real MongoDB** binary
and a real database per test run. They are not mocked persistence tests. The binary is
downloaded on first use; no Atlas credentials are required.

```bash
bun install
cd server
cp .env.example .env   # fill in secrets and a MongoDB URI
bun run db:indexes
bun run dev
```

Then exercise the API (replace the base URL and values):

```bash
curl -s http://localhost:4001/health/ready

curl -s -X POST http://localhost:4001/api/v1/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"fullName":"Ada Resident","email":"ada@example.com","password":"replace-with-a-strong-password"}'

curl -s -X POST http://localhost:4001/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"ada@example.com","password":"replace-with-a-strong-password"}'

curl -s http://localhost:4001/api/v1/auth/me \
  -H 'Authorization: Bearer <access-token>'
```

Run all tests from the repository root:

```bash
bun run test:all
```

## 13. Security decisions and limitations

Decisions:

- Access tokens are checked against the session on every request, so account suspension and
  logout take effect immediately at the cost of one indexed lookup.
- Rotated session rows are retained until `expiresAt` to make replay detection possible.
- Refresh tokens are hashed with a keyed HMAC (pepper), so a database leak alone is not
  enough to replay tokens.
- Generic login errors and dummy hashing reduce account enumeration.
- Society roles are always membership-scoped; there is no global admin bypass.
- Public registration is strict and server-forced to the resident role.

Known limitations:

- No password reset, email verification, MFA or email-change flow yet.
- No device/session management UI; only logout and logout-all.
- Rate limiting is per process and in memory.
- No admin UI for creating societies or invitations; provisioning is operator-run.
- Access tokens cannot be individually revoked without revoking their session; this is
  intentional in M1.1.
- The web preview does not persist sessions.
- Production index creation is a separate deployment step, not automatic.
