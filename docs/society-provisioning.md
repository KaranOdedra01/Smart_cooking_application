# Society Provisioning and Invitations

Status: M1.2 implementation. This document describes how the **first** society and its
initial administrator are created, and how subsequent members are invited. It covers
operator procedures only; the mobile administration screens arrive in M1.3.

## 1. Principles

- There is no public signup that can create a society, join a society, or self-assign a
  role. Public registration always creates a plain resident identity with no membership.
- The first society and its first administrator come from an **explicit, token-guarded,
  one-time bootstrap**.
- No administrator email or password is hardcoded anywhere in the repository.
- Once the bootstrap has run, the bootstrap token can never create another society or
  administrator, even though the environment variable may still be set.
- Additional admins and members are added through invitations issued by an existing admin.

## 2. One-time bootstrap

### 2.1 Configure the token

Generate a random token of at least 32 characters and set it only for the bootstrap
operation:

```bash
export SOCIETY_BOOTSTRAP_TOKEN="$(openssl rand -hex 32)"
```

Requirements:

- at least 32 characters;
- no leading or trailing whitespace;
- must not be a placeholder value in production (startup rejects values containing
  `replace-with`, `changeme`, `example`, `test-only`, `verify-` or `bootstrap`).

When `SOCIETY_BOOTSTRAP_TOKEN` is **unset**, the bootstrap endpoint behaves as if it does
not exist (`404 BOOTSTRAP_DISABLED`). Leave it unset after provisioning to disable the
endpoint entirely.

### 2.2 Call the bootstrap endpoint

```bash
curl -X POST "$API_URL/api/v1/societies/bootstrap" \
  -H "Content-Type: application/json" \
  -H "X-Bootstrap-Token: $SOCIETY_BOOTSTRAP_TOKEN" \
  -d '{
    "society": { "name": "Green Meadows", "city": "Pune" },
    "admin": {
      "fullName": "Society Admin",
      "email": "admin@your-society.example",
      "password": "<strong-password>"
    }
  }'
```

A successful call returns `201` with the created society, `adminUserId` and `membershipId`.

### 2.3 One-time semantics

- The unique `bootstrapstates.key = "initial_society"` document is claimed **before** any
  user or society is written.
- Concurrent bootstrap requests race on that unique key; exactly one wins and the others
  receive `409 BOOTSTRAP_COMPLETED`. Losing requests write nothing.
- Any later call returns `409 BOOTSTRAP_COMPLETED`, regardless of token value, and cannot
  mint additional admins.
- A wrong or missing token returns `403 BOOTSTRAP_TOKEN_INVALID`; comparison is constant-time.
- If provisioning fails mid-way, partial writes are rolled back and the guard is released so
  the operator can retry.

### 2.4 After provisioning

1. Sign in as the bootstrap admin to confirm access.
2. **Unset `SOCIETY_BOOTSTRAP_TOKEN`** and restart the API so the endpoint is disabled.
3. Record who ran the bootstrap, when, and for which society.
4. Never commit the token or the admin password to the repository.

The bootstrap does not create an email-delivery or password-reset flow; rotate the admin
password through a future audited flow when it exists.

## 3. Inviting members

Only an `admin` of the society may invite. All invitation routes require a bearer access
token and re-validate an active membership.

### 3.1 Create an invitation

```bash
curl -X POST "$API_URL/api/v1/societies/$SOCIETY_ID/invitations" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"email":"resident@example.com","intendedRole":"resident"}'
```

Rules:

- `intendedRole` is `resident`, `cook` or `admin`.
- An admin may issue any role. Non-admins cannot invite at all (`403`).
- An admin may not invite their own email (`403 INVITATION_ROLE_FORBIDDEN`).
- A pending, unexpired invitation for the same email returns `409 INVITATION_PENDING`.

### 3.2 Development token

No email is sent. Outside production, the create-invitation response includes
`invitation.developmentToken` — the only time the raw token is available. It is **never**
stored (only its HMAC hash is) and is not returned in production. Do not log it or commit it.

### 3.3 Accept an invitation

The invitee must be signed in with the **same email** the invitation was addressed to:

```bash
curl -X POST "$API_URL/api/v1/societies/$SOCIETY_ID/invitations/$INVITATION_ID/accept" \
  -H "Authorization: Bearer $INVITEE_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"token":"<developmentToken>"}'
```

Acceptance:

- rejects a mismatched email (`403 INVITATION_EMAIL_MISMATCH`);
- rejects expired invitations (`410 INVITATION_EXPIRED`);
- rejects revoked invitations (`410 INVITATION_REVOKED`);
- rejects a second acceptance (`409 INVITATION_ALREADY_USED`);
- claims the invitation atomically, so concurrent acceptance produces exactly one success.

### 3.4 Revoke an invitation

```bash
curl -X POST "$API_URL/api/v1/societies/$SOCIETY_ID/invitations/$INVITATION_ID/revoke" \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

Revocation is idempotent-safe from the caller's perspective: an already accepted or revoked
invitation resolves to `404 INVITATION_NOT_FOUND` because it is no longer pending.

## 4. Role and status changes

Admins change roles and statuses through:

```bash
curl -X PATCH "$API_URL/api/v1/societies/$SOCIETY_ID/memberships/$MEMBERSHIP_ID" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"role":"cook","reason":"Onboarded as cook"}'
```

and remove members with `DELETE .../memberships/$MEMBERSHIP_ID`.

Constraints:

- an actor cannot change their own role or status (`403 SELF_ROLE_CHANGE_FORBIDDEN`);
- the final active administrator cannot be demoted, suspended or removed
  (`409 LAST_ADMIN_REQUIRED`);
- every change is written to the audit log with the actor, reason and metadata.

To change the last admin, first promote or invite another admin, then demote the original.

## 5. Relationship to the legacy `provision:admin` script

M1.1 shipped an operator script (`bun run --filter @smartcook/server provision:admin`) that
inserted an admin directly using database access. M1.2's supported first-admin path is the
bootstrap endpoint above. The script remains available for recovery on an already-initialised
deployment, but it:

- requires direct database and environment access;
- refuses to overwrite an existing email;
- does not create a `BootstrapState` record and therefore must not be used to create the
  initial society instead of the bootstrap endpoint.

For a fresh deployment, always use the bootstrap endpoint so the one-time invariant and its
audit records are established.

## 6. Checklist

- [ ] `SOCIETY_BOOTSTRAP_TOKEN` is random, ≥32 chars and not a placeholder.
- [ ] Indexes applied: `bun run --filter @smartcook/server db:indexes`.
- [ ] Bootstrap called once against the intended database.
- [ ] Admin can sign in and sees the society.
- [ ] Token unset and API restarted afterwards.
- [ ] Provisioning recorded in the operations log.
