# Architecture

Status: approved v2, updated with the four M0 clarifications. M0 implements only the
foundation; later sections describe committed design, not shipped features.

## 1. Business model

Residents of a housing society book cooks from a shared cook network. A cook visits an
individual household and cooks in that household's own kitchen. The household supplies
groceries, kitchen, utensils and instructions; the cook supplies labour.

Explicit non-goals: no common kitchen, no centralised food preparation, no grocery
delivery, no payments in the MVP, no AI features, no continuous GPS tracking.

## 2. Technology stack

- Mobile: React Native, Expo, TypeScript, Expo Router.
- Backend: Node.js, Express, TypeScript, Mongoose.
- Database: MongoDB Atlas.
- Auth: JWT access token plus rotating refresh token.
- Packaging: Bun workspaces.
- Scheduling: pure TypeScript package, independent of Express and Mongoose.
- Notifications: transactional outbox plus Expo Push.
- Deployment: one API process and one worker process from the same backend image.

## 3. System shape

```
Android app (Expo Router)
        │ HTTPS REST + JWT
        ▼
Express API (/api/v1)
   ├── MongoDB Atlas (source of truth)
   ├── Object storage (verification documents)
   ├── Expo Push → FCM
   └── transactional outbox
             │
             ▼
        Worker process
        ├── outbox dispatcher
        ├── recurrence materialiser
        ├── reminder scheduler
        ├── backup-offer dispatcher
        └── guard reconciler

packages/scheduling — pure engine
packages/contracts  — shared schemas and types
```

Modular monolith is intentional. The scheduling engine is a separate package, not a
separate service. The API and worker share code but run as independent processes.

## 4. Roles and access

- **Resident**: own unit, own bookings, own reviews and notifications.
- **Cook**: global identity plus per-society membership, availability, offers, and
  assigned occurrences.
- **Society admin**: one society only; verifies cooks, manages residents, configures
  rules, monitors conflicts, and reviews audit logs.

Every society-scoped API operation validates an active membership and role for that
society. Cross-society resource IDs return 404 to avoid enumeration.

## 5. Data isolation

### Globally scoped

- `users`
- `sessions`
- `deviceTokens`
- `cookProfiles` (global identity and verification)
- `skills`
- `cookSkills`

### Society-scoped

- `societies` (root)
- society config
- `towers`, `units`, `societyZones`
- `travelEstimates`
- `residentProfiles`
- `cookSocietyMemberships`
- `availabilityRules`, `availabilityExceptions`, `timeOff`
- `bookings`, `bookingOccurrences`
- `materialisationFailures`
- `backupRequests`
- `reviews`
- `auditLogs`
- `societyAnnouncements`

### System-internal, global

- `scheduleGuards` — must span societies to prevent a cook double-booking across them.
- `bookingHolds` — same reason.
- `outboxEvents`
- `idempotencyKeys` (user-scoped)

`scheduleGuards` and `bookingHolds` are never exposed through an API. They include
`societyId` on their payload for diagnostics and auditing.

## 6. Booking model

- `Booking` is the series and stores instructions, duration, recurrence, and an optional
  `preferredCookId`.
- `BookingOccurrence` is the schedulable unit and owns the authoritative `cookId`.
- Different occurrences of one series may have different cooks.
- `preferredCookId` never guarantees assignment; it only influences scoring.
- Every occurrence is validated independently on creation, materialisation, reschedule,
  backup acceptance, and admin reassignment.
- `occurrenceKey = seriesId + "|" + scheduledAt ISO` is unique and makes insertion
  idempotent.

## 7. Scheduling engine

The engine is pure: inputs are DTOs, the clock is injected, and outputs are decisions.
It never writes to MongoDB.

### Hard constraints

1. Cook active, verified, and a member of the society.
2. All required skills at or above the configured proficiency.
3. Entire booking inside availability windows, excluding breaks and unavailable
   exceptions.
4. No approved time off.
5. Lead time and maximum advance window respected.
6. Duration within configured bounds.
7. Daily and weekly minute caps respected.
8. Maximum consecutive minutes respected.
9. Maximum households per day respected.
10. No overlap with authoritative occurrences.
11. Directional travel feasible before and after every adjacent occurrence.
12. MVP: no same-day cross-society assignment unless a conservative inter-society travel
    estimate exists.

### Scoring

Only valid candidates are scored. Default weights (society-configurable): skill 25,
travel 20, workload 15, rating 15, availability fit 10, reliability 10, fairness 5.
Preferences are a normalised bonus. Deterministic tie-breaks make results reproducible.

## 8. Concurrency and transaction design

One `scheduleGuards` document per cook per UTC day:

```
{ cookId, dayKey, version, busy: [{ occurrenceId, societyId, unitId, zoneId, startAt, endAt }] }
```

An occurrence is recorded in every UTC day it touches. A candidate locks every day
touched by `[start − maxTravelMinutes, end + maxTravelMinutes]`.

Commit pseudo-flow:

1. Start a MongoDB transaction with `snapshot` reads and `majority` writes.
2. Revalidate membership, skills, availability, time off, and workload from the latest
   documents.
3. For each touched day:
   - Ensure the guard exists **before** the booking transaction. Guard creation is
     idempotent and is retried outside any aborted transaction. M0 clarification: never
     rely on recovering from a duplicate-key error inside an aborted transaction.
   - Read the guard and validate interval and travel conflicts.
   - Update with `{ _id, version }` matched and `version + 1`; a mismatch is a write
     conflict and retries the whole callback.
4. Re-read authoritative occurrences overlapping the candidate range and revalidate both
   cooking-time overlap and directional travel feasibility.
5. Insert the occurrence with its deterministic key.
6. Consume a hold only if `expiresAt > server now`.
7. Write outbox events.
8. Commit with bounded retries (5 attempts, 3-second deadline, jittered backoff).

A losing transaction receives a write conflict and re-enters with a fresh snapshot, so
guard validation always sees the latest document state. Guards are an accelerator;
occurrences remain authoritative and a reconciler repairs drift.

## 9. Recurring bookings

- A short transaction creates the series and the first occurrence only.
- The worker materialises future occurrences in bounded batches: 14-day chunks, max 25
  occurrences per run, one short transaction per occurrence.
- The horizon is rolling: 60 days ahead by default.
- `seriesVersion`/generation guards prevent an outdated worker from materialising with
  obsolete rules. The worker reads the current series version, writes occurrences tagged
  with that generation, and discards results if the version changed while processing.
- Failed dates are recorded in `materialisationFailures` and reported to the resident and
  admin. They are never silently dropped.
- Deterministic `occurrenceKey` makes materialisation idempotent across retries and
  crashes.
- Edits support this occurrence, this and future, or the entire series.

## 10. Travel estimation

- `units.zoneId` maps households to zones.
- `travelEstimates` stores directional `(societyId, fromZoneId, toZoneId) → minutes`.
- Effective travel = estimate + configurable safety buffer.
- Resolution order: same unit reset → unit estimate → zone estimate → conservative
  fallback.
- Missing information is never zero. The fallback uses the maximum of the configured
  default and a conservative zone default, plus buffer, and carries a
  `TRAVEL_FALLBACK_USED` warning.
- MVP blocks same-day cross-society assignments unless an explicit conservative
  inter-society estimate exists.

## 11. Holds

- Holds have `expiresAt` and an `active | consumed | expired | released` status.
- Every read and acceptance compares `expiresAt` with the injected server clock.
- TTL indexes are cleanup only and never the correctness mechanism.
- Accepting a hold revalidates availability, skills, travel, workload, and guards.
- Default lifetime is five minutes.

## 12. Admin overrides

Allowed operational exceptions:

- Assign a different fully valid cook.
- Adjust duration within configured bounds and revalidate.
- Cancel, complete, mark no-show, or reopen an occurrence.
- Waive a cancellation policy flag.
- Release or recreate a hold.
- Block cook time (can cascade cancellations, never creates overlap).
- Resolve materialisation failures with a valid alternative.

Never allowed: overlapping appointments, insufficient travel, outside availability,
missing skills, hard workload breaches, cross-society access, or bookings in the past.
Admin scheduling actions use the same commit primitive as normal bookings. Every override
requires `admin.override`, a non-empty reason, and an audit record with actor, before,
after, request ID, and timestamp.

## 13. Notifications

Business writes and outbox events share one MongoDB transaction. The worker claims
events, renders templates, sends through Expo Push or in-app rows, checks receipts, and
retries with backoff. Dedupe keys prevent duplicate reminders. Quiet hours are
configurable and bypassed for urgent cancellations and backup offers.

## 14. Security

- Access JWT: 15 minutes, held in memory.
- Refresh token: opaque, hashed in `sessions`, rotated, reuse revokes the family.
- Mobile tokens in `expo-secure-store`.
- Passwords hashed with Argon2id (bcrypt cost 12 fallback).
- Zod validation, Helmet, strict CORS, rate limits, idempotency keys, private document
  storage with signed URLs, PII-redacted logs, and Atlas least-privilege access.
- Production rejects local MongoDB URIs.

## 15. Testing and deployment

Tests cover engine constraints, property-based non-overlap, concurrent booking races,
recurrence idempotency, midnight boundaries, timezone/DST transitions, travel conflicts,
expired holds, and society isolation. Mobile E2E uses Maestro on Android.

Deployment uses an API process and a worker process from one image, MongoDB Atlas, and
object storage. Android releases use EAS Build and staged Play Store rollout. Redis, SMS
OTP, paid mapping, advanced analytics, and payments are deferred.

## 16. MVP scope

One launch society with multi-society schema. Email/password auth, roles, cook
verification, availability, travel-aware booking, occurrence assignment, weekly series,
bounded materialisation, cancellation with backup offers, in-app and push notifications,
admin console, and audit logs. The end-to-end booking workflow is the priority.

## 17. M0 clarifications (final)

1. **Guard initialisation** happens safely before booking transactions. Guard creation is
   idempotent and retried outside an aborted transaction; duplicate-key recovery is never
   assumed inside an aborted MongoDB transaction.
2. **Cross-society travel** is blocked for same-day assignments unless an explicit
   conservative inter-society estimate exists.
3. **Series generation protection** prevents outdated recurrence workers from creating
   occurrences with obsolete rules.
4. **Final occurrence validation** checks both cooking-time overlap and directional travel
   feasibility against authoritative occurrences, not only guards.

## 18. M1.1 authentication foundation

Implemented in M1.1, without starting booking or scheduling work:

- **Global identity vs society role.** `users` stores account identity and status only.
  `societymemberships` stores `(userId, societyId, role, status)` with a unique compound
  index. Public registration is strict and always resident; cook and admin identities are
  provisioned through a controlled operator procedure. A minimal `societies` root model
  exists so memberships and provisioning reference a real society; M1.2 expands society
  administration.
- **Access tokens.** HS256 JWT with `iss`, `aud`, `sub`, `sid`, `jti` and a 15-minute default
  lifetime. Every authenticated request verifies the claims and then loads the user and
  session, so revocation and account suspension apply immediately rather than waiting for
  JWT expiry.
- **Refresh tokens.** Opaque 48-byte random values, stored only as an HMAC-SHA256 digest
  keyed by `AUTH_REFRESH_TOKEN_PEPPER`. Every refresh revokes the presented session and
  creates a replacement session in the same `tokenFamilyId`. Replaying a rotated token
  revokes the entire family. TTL indexes are cleanup only; expiry is checked against the
  server clock.
- **Session records.** One document per issued refresh token retains `revokedAt`,
  `revokedReason` and `replacedBySessionId` until expiry so reuse detection works. Logout-all
  revokes every non-revoked session for the user.
- **Middleware order for society-scoped endpoints.**
  `authenticate` → `requireSocietyRole(...roles)` → `validateBody` → handler.
  `requireSocietyRole` reads `X-Society-Id`, validates an active membership and attaches
  `request.auth.society`. Non-members receive 404; role failures receive 403. There is no
  global admin bypass.
- **Rate limits and errors.** In-memory fixed-window limits protect login and registration.
  All failures use the shared API error envelope; login errors are generic and a dummy
  Argon2 verification reduces account enumeration timing differences.
- **Mobile.** Access tokens stay in memory. Refresh tokens use `expo-secure-store` on native
  platforms and memory only on the web preview. Expo Router guards the `(tabs)` group and
  restores the session before routing.
- **Indexes.** Production requires
  `bun run --filter @smartcook/server db:indexes` during deployment. Tests use a real
  MongoDB binary through `mongodb-memory-server`.

Deferred beyond M1.1: password reset, email verification, MFA, device management screens,
society administration screens and invitations, and a shared rate-limit store.

## 19. M1.2 society isolation, membership and RBAC

Implemented in M1.2, without starting mobile society screens, booking or scheduling work:

- **Global identity, society-scoped authority.** `users` remains global account identity.
  Role and status live only on `societymemberships`, keyed by a unique
  `(userId, societyId)` index. There is no global administrator: an admin holds authority
  solely through an active membership in one society.
- **Explicit one-time bootstrap.** The very first society and its initial administrator are
  created through `POST /societies/bootstrap`, guarded by a constant-time comparison of the
  `X-Bootstrap-Token` header against `SOCIETY_BOOTSTRAP_TOKEN`. A unique single-document
  `BootstrapState` guard is claimed _before_ any user or society is written, so concurrent
  or repeated bootstrap attempts fail closed with `409 BOOTSTRAP_COMPLETED`. The endpoint is
  disabled entirely when no token is configured. No admin password is hardcoded.
- **Re-validated request context.** `createResolveSocietyContext` runs after `authenticate`
  on every society-scoped route. It loads the society, rejects archived and suspended
  societies, requires an existing membership, requires `status = active`, and attaches a
  trusted `SocietyContext` (including the membership id and role). `requireSocietyRole`
  then enforces role gates. Client-provided roles, user IDs or society IDs are never trusted.
- **404 vs 403.** Foreign or inaccessible society IDs return `404 SOCIETY_NOT_FOUND` so IDs
  cannot be enumerated; a valid membership with insufficient role returns `403`. Suspended
  or removed memberships return `403 MEMBERSHIP_NOT_ACTIVE`; a suspended society returns
  `403 SOCIETY_SUSPENDED`.
- **Invitations.** Only admins invite. Invitations are bound to a normalized email, carry an
  intended role, expire (`INVITATION_TTL_SECONDS`) and are revocable. Only an HMAC-SHA256
  digest of the token (domain-separated with `invitation:` and keyed by the refresh pepper)
  is stored; the raw token is returned only as `developmentToken` outside production.
  Acceptance requires a matching authenticated email, checks expiry/revocation/reuse, then
  atomically claims the invitation with a conditional `findOneAndUpdate` and upserts an
  active membership. Concurrent acceptance yields exactly one `200`. Self-invites and
  non-admin requests for an `admin` invitation are rejected.
- **Last-admin protection.** Demoting, suspending or removing the final active admin is
  rejected with `409 LAST_ADMIN_REQUIRED`. `updateMembership` re-counts active admins after
  the update and reverts if the count reaches zero, which also makes concurrent removals
  safe. Actors cannot change their own role or status.
- **Audit log.** Append-only `auditlogs` records capture society creation, bootstrap,
  invitations, acceptance, role changes, suspension/reactivation/removal and society status
  changes, with actor, society, action, target type/id, reason and metadata. Secrets and raw
  tokens are never written to audit entries.
- **Active society pointer.** `activesocietyselections` stores only a non-authoritative
  convenience preference per user. Every read re-validates an active membership and clears
  stale pointers to revoked or suspended memberships.
- **Validation and errors.** Strict Zod schemas reject unknown fields (including attempted
  role injection). All failures use the shared API error envelope.
- **Tests.** Real-MongoDB integration tests (`mongodb-memory-server`) cover bootstrap
  one-time and concurrency, cross-society isolation, role gates, self-escalation, suspended
  and removed memberships, invitation lifecycle, concurrent invitation acceptance, and
  concurrent last-admin removal. No authorization behaviour is validated only against mocks.

Deferred beyond M1.2: mobile society administration screens, password reset, email
verification, MFA, booking, scheduling and payments.

## 20. M1.3 mobile society management

Implemented incrementally. Workstreams A–D (shared types, guard consolidation, contract
tests, server invitation listing and the mobile data layer) are complete; society screens
are still pending.

- **Shared contracts.** The mobile app depends on `@smartcook/contracts` via a workspace
  dependency. `MembershipStatus` and `MembershipSummary` are type-only re-exports so the
  mobile bundle gains no runtime coupling, and `removed` is now part of the mobile status
  union. Contract schemas are covered by direct tests.
- **Single role guard.** The legacy header-based `requireSocietyRole`/`requireRole` in
  `middleware/authenticate.ts` were removed. `createResolveSocietyContext` +
  `requireSocietyRole` in `middleware/society-context.ts` is the only society authorization
  path, used by every production society route. A suspended membership now consistently
  returns `403 MEMBERSHIP_NOT_ACTIVE` instead of the legacy `404`.
- **Invitation listing.** `GET /societies/:societyId/invitations` is admin-only, resolves
  the society from the route param through the canonical context guard, and supports an
  optional `status` filter. It never returns `tokenHash` or a raw token.
- **Mobile request layer.** `lib/api/client.ts` supports `GET`, `POST`, `PATCH` and
  `DELETE` plus custom headers. `lib/api/authed-request.ts` attaches the current access
  token and, on a single `401`, delegates to the existing epoch-guarded `refreshSession`
  before retrying exactly once. The retry is not re-wrapped, so a rejected token cannot
  loop, and no second refresh mechanism exists.
- **Society client and cache.** `lib/api/society-api.ts` builds requests from
  `SOCIETY_ROUTES`, stripping the version prefix that the configured base URL already
  contains. `features/society/query-keys.ts` namespaces every key by the authenticated user
  and, where relevant, the society id; tokens never appear in keys. Mutations invalidate
  only the affected user/society scope, and selecting an active society writes the new
  active payload before invalidating.
- **Cache isolation.** `lib/query/auth-cache.ts` derives a cache scope from auth status and
  user id; `useAuthCacheScope` clears the React Query cache whenever the identity changes
  (logout, session loss or account switch), so cached data cannot leak between users.

### 20.1 Mobile society selection (Workstream E)

- **Society tab.** `app/(tabs)/society.tsx` is a new tab alongside Home and Platform. It lists
  every society the caller belongs to with its name, location, membership role and status,
  and shows the active society separately.
- **Selection rules.** `features/society/selection.ts` exposes pure helpers:
  `isSelectableSociety` requires an active society _and_ an active membership, so pending,
  suspended and removed memberships can never be activated. `decideAutoSelection` auto-selects
  the only eligible society, preserves an already valid active society, and never auto-picks
  when several are eligible (the user chooses explicitly).
- **Switching.** `useSocietySelection` loads the list and active selection and performs the
  one-time auto-selection; the UI switches through the existing `POST /societies/active`
  mutation. A failed switch leaves the previous active society intact and surfaces an error.
- **Stale data.** `applyActiveSocietySwitch` writes the new active payload, removes the
  previous society's cached detail data and invalidates the newly active society, so data from
  the previously active society cannot reappear.
- **Home indicator.** `ActiveSocietyIndicator` shows the current society, role and location on
  the Home tab (display-only; authorization stays server-side).
- **States.** The screen handles loading, empty (no memberships), error, offline
  (`NETWORK_ERROR`), auto-selecting and post-switch success states.

### 20.2 Society membership management (Workstream F)

- **Society detail screen.** `app/society/[societyId].tsx` lives in an auth-guarded
  `app/society/_layout.tsx` stack and is reached from the Society tab. It shows the society
  name, location, status, the caller's role and membership status.
- **Admin-only member list.** The screen reads the caller's role from the server-resolved
  society detail and only requests memberships when that role is `admin`. The server still
  authorizes `GET /societies/:societyId/memberships`, so hiding controls is a usability
  affordance, not an authorization boundary.
- **Actions.** Administrators can change a member's role between resident, cook and admin,
  suspend an active membership, reactivate a suspended one, and remove a membership. Role
  changes and reactivations apply immediately; suspension and removal require confirmation in
  `ConfirmDialog`. Removed memberships are terminal and offer no actions.
- **Self protection.** Controls are hidden for the caller's own membership; the server also
  rejects self role/status changes with `SELF_ROLE_CHANGE_FORBIDDEN`. Last-active-admin
  protection remains enforced server-side (`LAST_ADMIN_REQUIRED`) and is surfaced in the UI.
- **Errors and states.** `features/society/membership.ts` maps server error codes
  (`SELF_ROLE_CHANGE_FORBIDDEN`, `LAST_ADMIN_REQUIRED`, `MEMBERSHIP_NOT_ACTIVE`,
  `SOCIETY_SUSPENDED`, `FORBIDDEN`, `NETWORK_ERROR`, …) to friendly copy. The screen handles
  loading, empty, error, offline and post-mutation success states. Non-admins see read-only
  society information with an explanatory notice.
- **Refresh.** Successful role/status/removal mutations invalidate the society detail scope,
  which refreshes the membership list. Suspended and removed memberships continue to be
  rejected by the server on every protected request.

### 20.3 Society invitations UI (Workstream G)

- **Admin invitation management.** The society detail screen renders `InvitationSection` only
  for administrators. It reuses the existing `GET/POST /societies/:societyId/invitations` and
  `POST /societies/:societyId/invitations/:id/revoke` endpoints through
  `useSocietyInvitations`, `useCreateInvitation` and `useRevokeInvitation`; no new routes or
  authorization rules were introduced.
- **Roles.** The invite form offers resident and cook always, and admin only because the server
  contract explicitly permits an administrator to invite another administrator. The server
  remains authoritative (`INVITATION_ROLE_FORBIDDEN`, self-invite rejection).
- **List and status.** Invitations are listed newest first with pending first, showing the
  email, intended role, status (`pending`/`accepted`/`revoked`/`expired`) and a relative expiry.
  Only pending invitations expose a revoke action, which is confirmed in `ConfirmDialog`.
- **Token security.** The raw invitation token is never persisted, logged, placed in a query key
  or rendered in production. A `developmentToken` is shown (and a shareable link built) only
  when the server actually returned one and the app is not a production build. The admin can
  copy the link (Expo Clipboard) or open the native share sheet; the token state is cleared only
  when the admin dismisses the panel with **Done**, never before the link has been handed to a
  copy or share action. Email delivery does not exist, so the UI never claims a message was
  sent.
- **Invitation links.** `features/society/invite-link.ts` builds and parses custom-scheme links
  (`<scheme>://society/join?societyId=…&invitationId=…&token=…`) using the configured
  `expo.scheme`, without a URL polyfill. Parsing rejects missing identifiers, short tokens and
  malformed percent-encoding (returning `null` instead of throwing) so arbitrary pasted or
  deep-linked input cannot crash the join screen. These are exactly the values the accept
  endpoint requires.
- **Acceptance.** `app/society/join.tsx` is reachable before sign-in (the society stack permits
  only the join route unauthenticated). It reads the token from router params or an incoming
  Expo Linking URL, supports pasting the full invitation link as a fallback, and requires
  authentication before calling the existing accept endpoint. The token is carried through the
  sign-in flow only in the in-memory `usePendingInvitation` store.
- **Post-acceptance.** `applyInvitationAcceptance` invalidates the society list, detail,
  memberships, active-society and `auth-me` queries. It never silently replaces an existing
  active society; the established selection flow decides what becomes active. Errors
  (`INVITATION_EXPIRED`, `INVITATION_REVOKED`, `INVITATION_ALREADY_USED`,
  `INVITATION_EMAIL_MISMATCH`, `MEMBERSHIP_EXISTS`, `SOCIETY_*`, `NETWORK_ERROR`, …) are mapped
  to clear copy.

### 20.4 Invitation distribution limitation (current)

Invitation **distribution is not yet a production workflow.** The server only returns a raw
`developmentToken` outside production; in a production build the create-invitation response
contains no token and no shareable link is built. No email delivery exists, so there is
currently no supported way to deliver an invitation to a real invitee in production. The
invitation UI therefore never claims that a message was sent, and the development-only share
panel is hidden in production builds. Delivering production invitations requires a new server
capability (e.g. email delivery) and is explicitly out of scope for M1.3.
