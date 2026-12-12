# Society Isolation and Authorization

Status: M1.2 implementation. This document describes how the API isolates society data,
how roles are enforced, and why no request may trust client-supplied authority. It does not
cover booking or scheduling, which arrive in later milestones.

## 1. Model of authority

Identity and authority are deliberately separate:

- `users` is **global identity only**: name, email, password hash and account status.
- `societymemberships` holds `(userId, societyId, role, status)` for each society a user
  belongs to. Roles are never stored on the global user.
- There is **no global administrator**. A user is an admin of a society only while they hold
  an `active` membership with `role = admin` in that society.

Roles: `resident`, `cook`, `admin`.
Membership statuses: `pending`, `active`, `suspended`, `removed`.

A single account may legitimately hold different roles in different societies (for example
`resident` in one and `cook` in another). Each request is authorized against exactly one
society's membership.

## 2. Request resolution sequence

Every society-scoped route runs this chain, in order:

1. `authenticate` — verifies the access JWT, then loads the user and session so suspension
   and logout apply immediately.
2. `createResolveSocietyContext({ source: 'params' | 'header' })` — resolves the society from
   the `:societyId` route parameter (or the `X-Society-Id` header for header-scoped routes)
   and:
   - rejects a missing or malformed id with `404 SOCIETY_NOT_FOUND`;
   - loads the society and rejects `archived` with `404 SOCIETY_ARCHIVED`;
   - loads the caller's membership; if none exists, returns `404 SOCIETY_NOT_FOUND`
     (the society is treated as invisible to non-members);
   - rejects `suspended` societies with `403 SOCIETY_SUSPENDED`;
   - rejects non-`active` memberships with `403 MEMBERSHIP_NOT_ACTIVE`;
   - attaches a trusted `SocietyContext` (`userId`, `societyId`, `membershipId`, `role`).
3. `requireSocietyRole(...roles)` — returns `403` when the trusted role is not allowed.
4. `validateBody` / `validateParams` — strict Zod validation.
5. The handler, which reads authority only from `request.society`.

Client-supplied `role`, `userId`, `membershipId` or a `societyId` in a body are never used to
make an authorization decision.

## 3. 404 versus 403

- **Foreign or inaccessible society** (no membership, unknown id, archived): `404`.
  Returning 404 prevents an attacker from enumerating which society IDs exist.
- **Accessible society, insufficient role**: `403`.
- **Accessible society, membership not active**: `403 MEMBERSHIP_NOT_ACTIVE`.
- **Accessible society, society suspended**: `403 SOCIETY_SUSPENDED`.

Membership identifiers are never disclosed for a society the caller does not belong to; a
target membership in another society resolves to `404 MEMBERSHIP_NOT_FOUND` even though that
id exists.

## 4. The active society pointer is not authority

`activesocietyselections` stores the society a user most recently selected. It is a
convenience preference only:

- Selecting a society requires an active membership; otherwise `404`.
- Reading the active society re-validates an active membership every time.
- If the membership was suspended or removed, the pointer is cleared and the response is
  `{ "activeSociety": null }`.

No endpoint grants access based on the stored pointer alone.

The mobile Society tab mirrors these rules for usability only: it offers switching exclusively
for societies where the caller's membership is active and hides or disables pending, suspended
and removed memberships. This is not an authorization boundary; the server re-validates every
selection and every society-scoped request. The society detail screen likewise hides
administrative controls from non-admins and from a caller acting on their own membership, and
shows invitation management only to administrators, while the server independently enforces
role gates, self-change restrictions and last-admin protection. Invitation tokens are never
persisted on the device: a link carries them only long enough to accept, and a raw token is
displayed only in development when the server returned one.

## 5. Invitation isolation

- Only an `admin` of the society may create, list or revoke invitations.
- Invitations are bound to a normalized email and an intended role.
- A user may not invite their own email.
- Only an admin may issue an `admin` invitation; a non-admin gets
  `403 INVITATION_ROLE_FORBIDDEN`.
- Acceptance requires an authenticated caller whose email matches the invitation. A
  mismatch returns `403 INVITATION_EMAIL_MISMATCH`.
- Tokens are stored only as an HMAC-SHA256 digest (`tokenHash`, `select: false`). The raw
  token is never persisted or logged.
- `GET /api/v1/societies/:societyId/invitations` is admin-only and supports an optional
  `status=pending|accepted|revoked|expired` filter. It never selects or serializes the
  `tokenHash` and never returns a raw token; `developmentToken` is only present on the
  create response outside production.
- On the client, raw tokens are never written to AsyncStorage, SecureStore or any other
  persistent storage, never logged and never used in query keys. The acceptance screen holds
  the token in memory (and, across sign-in, in the non-persisted `usePendingInvitation` store)
  and clears it once the invitation is accepted or dismissed. Development tokens are only shown
  when returned by the server and the build is not production.

See [`society-provisioning.md`](society-provisioning.md) for the bootstrap and invitation
operational procedure.

## 6. Last-administrator protection

A society must always retain at least one active administrator. The following are rejected
with `409 LAST_ADMIN_REQUIRED` when they would remove the final one:

- demoting the last active admin (`role` change away from `admin`);
- suspending or removing the last active admin (`status` change away from `active`).

The check runs before the update and again after it; if the post-update count reaches zero
the change is reverted. This also protects concurrent removals. An actor can never change
their own role or status (`403 SELF_ROLE_CHANGE_FORBIDDEN`).

## 7. Audit trail

`auditlogs` is append-only and records, at minimum:

- `society.created`, `society.status_changed`, `society.bootstrap_completed`;
- `membership.invited`, `membership.invitation_accepted`,
  `membership.invitation_revoked`;
- `membership.role_changed`, `membership.status_changed`, `membership.suspended`,
  `membership.reactivated`, `membership.removed`;
- `society_admin.added`, `society_admin.removed`.

Each entry stores the acting user, the society, the action, target type and id, an optional
reason and non-secret metadata, plus a server timestamp. Secrets, raw invitation tokens and
password material are never written to the audit log. Ordinary admins have no API to edit or
delete audit entries.

## 8. Indexes that enforce isolation

- `societymemberships`: unique `(userId, societyId)`; supporting indexes on
  `(societyId, role, status)`, `(userId, status)` and `(societyId, status, role)`.
- `invitations`: unique `tokenHash`; TTL on `expiresAt`; lookup index
  `(societyId, normalizedEmail, acceptedAt, revokedAt)`.
- `auditlogs`: `(societyId, createdAt)`, `(actorUserId, createdAt)`, `(action, createdAt)`,
  `(targetType, targetId)`.
- `bootstrapstates`: unique `key`, the one-time guard.
- `activesocietyselections`: unique `(userId)`.
- `societyconfigurations`: unique `(societyId)`.

Apply them in production with `bun run --filter @smartcook/server db:indexes`.

## 9. Tested guarantees

Real-MongoDB integration tests (no mocks) assert:

- non-members cannot list, read, select or administer a society (`404`);
- residents and cooks cannot list memberships or invite (`403`);
- a resident cannot escalate their own role, and an admin cannot change their own
  membership (`403`);
- cross-society membership ids and admin authority do not leak (`404`);
- suspension and removal at the membership boundary are enforced (`403`);
- a suspended society blocks protected operations (`403`);
- invitations are email-bound, expiring, revocable, single-use and rejected on reuse;
- concurrent invitation acceptance results in exactly one success;
- concurrent last-admin removals never leave a society without an active admin;
- bootstrap succeeds exactly once and fails closed under concurrency.

## 10. Known limitations

- Rate limiting for invitations is in-memory fixed-window per IP; a shared store is deferred.
- No email delivery exists yet; the invitation token is surfaced as `developmentToken` only
  outside production. Production invitation distribution is therefore not operational: a
  production build receives no token and cannot generate a shareable link.
- Password reset, email verification and MFA are not implemented.
- There is no standalone audit-log reading API yet; records are written for future
  administrative and compliance tooling.
