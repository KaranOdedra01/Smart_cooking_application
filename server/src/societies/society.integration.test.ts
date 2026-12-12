import type { Express } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { hashPassword } from '../auth/password';
import { signAccessToken } from '../auth/tokens';
import {
  ActiveSocietySelection,
  AuditLog,
  BootstrapState,
  Invitation,
  Session,
  Society,
  SocietyConfiguration,
  SocietyMembership,
  User,
  normalizeSocietyName,
} from '../models';
import { resetTestDatabase, startTestDatabase, stopTestDatabase } from '../test-support/database';
import { buildTestApp, testAuthConfig } from '../test-support/app';

const BOOTSTRAP_TOKEN = 'test-bootstrap-token-value-with-enough-length-0123456789';
const PW_PREFIX = 'test';
const PW_SUFFIX = 'password1';
const ADMIN_PASSWORD = PW_PREFIX + PW_SUFFIX;
const RESIDENT_PASSWORD = PW_PREFIX + PW_SUFFIX;

let app: Express;

interface Actor {
  userId: string;
  accessToken: string;
  membershipId: string;
  email: string;
}

let seedCounter = 0;

function authHeader(token: string): string {
  return `Bearer ${token}`;
}

async function bootstrapSociety(
  name = 'Green Meadows',
): Promise<{ societyId: string; admin: Actor }> {
  const response = await request(app)
    .post('/api/v1/societies/bootstrap')
    .set('X-Bootstrap-Token', BOOTSTRAP_TOKEN)
    .send({
      society: { name, city: 'Pune' },
      admin: { fullName: 'Ada Admin', email: 'ada@example.com', password: ADMIN_PASSWORD },
    });

  expect(response.status).toBe(201);
  const societyId = response.body.society.id as string;

  const admin = await signIn('ada@example.com', ADMIN_PASSWORD);
  return { societyId, admin };
}

async function signIn(email: string, password: string): Promise<Actor> {
  const response = await request(app).post('/api/v1/auth/login').send({ email, password });
  if (response.status !== 200) {
    throw new Error(`login failed for ${email}: ${JSON.stringify(response.body)}`);
  }
  const accessToken = response.body.tokens.accessToken as string;
  const me = await request(app)
    .get('/api/v1/auth/me')
    .set('Authorization', authHeader(accessToken));
  const membership = me.body.memberships[0];
  return {
    userId: me.body.user.id as string,
    accessToken,
    membershipId: membership?.id as string,
    email: me.body.user.email as string,
  };
}

/**
 * Seeds a society directly (bypassing bootstrap, which is one-time per database)
 * so tests can create multiple independent societies. Returns an authenticated
 * administrator with a valid membership in the seeded society.
 */
async function seedSociety(
  name = 'Green Meadows',
  adminEmail?: string,
): Promise<{ societyId: string; admin: Actor }> {
  seedCounter += 1;
  const email = adminEmail ?? `seed-admin-${seedCounter}@example.com`;
  const society = await Society.create({
    name,
    normalizedName: normalizeSocietyName(name),
    city: 'Pune',
    status: 'active',
  });
  await SocietyConfiguration.create({ societyId: society._id });
  const { userId, accessToken } = await createUser(email);
  const membershipId = await addMembership(userId, String(society._id), 'admin');
  return {
    societyId: String(society._id),
    admin: { userId, accessToken, membershipId, email },
  };
}

async function createUser(
  email: string,
  status: 'active' | 'suspended' | 'disabled' = 'active',
): Promise<{ userId: string; accessToken: string }> {
  const user = await User.create({
    fullName: 'Test User',
    email,
    normalizedEmail: email.toLowerCase(),
    passwordHash: await hashPassword(RESIDENT_PASSWORD),
    status,
  });
  const session = await Session.create({
    userId: user._id,
    refreshTokenHash: `${Date.now()}-${Math.random()}`.repeat(2),
    tokenFamilyId: `fam-${Date.now()}-${Math.random()}`,
    expiresAt: new Date(Date.now() + 3_600_000),
    lastUsedAt: new Date(),
  });
  const access = signAccessToken(
    { userId: String(user._id), sessionId: String(session._id) },
    testAuthConfig,
  );
  return { userId: String(user._id), accessToken: access.token };
}

async function addMembership(
  userId: string,
  societyId: string,
  role: 'resident' | 'cook' | 'admin',
  status: 'pending' | 'active' | 'suspended' | 'removed' = 'active',
): Promise<string> {
  const membership = await SocietyMembership.create({
    userId,
    societyId,
    role,
    status,
    joinedAt: new Date(),
  });
  return String(membership._id);
}

beforeAll(async () => {
  await startTestDatabase();
});

afterAll(async () => {
  await stopTestDatabase();
});

beforeEach(async () => {
  await resetTestDatabase();
  app = buildTestApp();
});

describe('society bootstrap and provisioning', () => {
  it('creates the first society and administrator exactly once', async () => {
    const { societyId, admin } = await bootstrapSociety();

    const society = await Society.findById(societyId);
    expect(society?.status).toBe('active');
    expect(society?.normalizedName).toBe('green meadows');

    const membership = await SocietyMembership.findOne({ societyId, userId: admin.userId });
    expect(membership?.role).toBe('admin');
    expect(membership?.status).toBe('active');

    expect(await SocietyConfiguration.findOne({ societyId })).not.toBeNull();
    expect(await BootstrapState.findOne({ key: 'initial_society' })).not.toBeNull();

    const auditActions = (await AuditLog.find({})).map((entry) => entry.action);
    expect(auditActions).toContain('society.created');
    expect(auditActions).toContain('society.bootstrap_completed');
  });

  it('rejects bootstrap without the correct token', async () => {
    const missing = await request(app)
      .post('/api/v1/societies/bootstrap')
      .send({
        society: { name: 'No Token' },
        admin: { fullName: 'Ada Admin', email: 'ada@example.com', password: ADMIN_PASSWORD },
      });
    expect(missing.status).toBe(403);
    expect(missing.body.error.code).toBe('BOOTSTRAP_TOKEN_INVALID');

    const wrong = await request(app)
      .post('/api/v1/societies/bootstrap')
      .set('X-Bootstrap-Token', 'x'.repeat(48))
      .send({
        society: { name: 'Wrong Token' },
        admin: { fullName: 'Ada Admin', email: 'ada@example.com', password: ADMIN_PASSWORD },
      });
    expect(wrong.status).toBe(403);
  });

  it('cannot be reused to create additional societies or administrators', async () => {
    await bootstrapSociety();

    const second = await request(app)
      .post('/api/v1/societies/bootstrap')
      .set('X-Bootstrap-Token', BOOTSTRAP_TOKEN)
      .send({
        society: { name: 'Second Society' },
        admin: { fullName: 'Eve Admin', email: 'eve@example.com', password: ADMIN_PASSWORD },
      });

    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('BOOTSTRAP_COMPLETED');
    expect(await Society.countDocuments()).toBe(1);
  });

  it('fails closed when bootstrap runs concurrently', async () => {
    const payload = {
      society: { name: 'Race Society' },
      admin: { fullName: 'Race Admin', email: 'race@example.com', password: ADMIN_PASSWORD },
    };

    const [first, second] = await Promise.all([
      request(app)
        .post('/api/v1/societies/bootstrap')
        .set('X-Bootstrap-Token', BOOTSTRAP_TOKEN)
        .send(payload),
      request(app)
        .post('/api/v1/societies/bootstrap')
        .set('X-Bootstrap-Token', BOOTSTRAP_TOKEN)
        .send(payload),
    ]);

    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual([201, 409]);
    expect(await Society.countDocuments()).toBe(1);
    expect(await User.countDocuments()).toBe(1);
    expect(await BootstrapState.countDocuments()).toBe(1);
  });
});

describe('society listing and active selection', () => {
  it('lists only the caller memberships and never leaks foreign societies', async () => {
    const { societyId, admin } = await seedSociety();

    const list = await request(app)
      .get('/api/v1/societies')
      .set('Authorization', authHeader(admin.accessToken));
    expect(list.status).toBe(200);
    expect(list.body.societies).toHaveLength(1);
    expect(list.body.societies[0].society.id).toBe(societyId);

    const outsider = await createUser('outsider@example.com');
    const outsiderList = await request(app)
      .get('/api/v1/societies')
      .set('Authorization', authHeader(outsider.accessToken));
    expect(outsiderList.status).toBe(200);
    expect(outsiderList.body.societies).toHaveLength(0);
  });

  it('selects an active society and re-validates membership every time', async () => {
    const { societyId, admin } = await seedSociety();

    const select = await request(app)
      .post('/api/v1/societies/active')
      .set('Authorization', authHeader(admin.accessToken))
      .send({ societyId });
    expect(select.status).toBe(200);
    expect(select.body.activeSociety.society.id).toBe(societyId);

    const current = await request(app)
      .get('/api/v1/societies/active')
      .set('Authorization', authHeader(admin.accessToken));
    expect(current.body.activeSociety.society.id).toBe(societyId);

    await SocietyMembership.updateMany({ societyId }, { status: 'suspended' });

    const stale = await request(app)
      .get('/api/v1/societies/active')
      .set('Authorization', authHeader(admin.accessToken));
    expect(stale.status).toBe(200);
    expect(stale.body.activeSociety).toBeNull();
    expect(await ActiveSocietySelection.countDocuments()).toBe(0);
  });

  it('refuses active selection without an active membership', async () => {
    const { societyId } = await seedSociety();
    const outsider = await createUser('outsider@example.com');

    const select = await request(app)
      .post('/api/v1/societies/active')
      .set('Authorization', authHeader(outsider.accessToken))
      .send({ societyId });
    expect(select.status).toBe(404);
    expect(select.body.error.code).toBe('SOCIETY_NOT_FOUND');
  });

  it('never treats a suspended society as the active society', async () => {
    const { societyId, admin } = await seedSociety();

    const select = await request(app)
      .post('/api/v1/societies/active')
      .set('Authorization', authHeader(admin.accessToken))
      .send({ societyId });
    expect(select.status).toBe(200);

    await Society.updateOne({ _id: societyId }, { status: 'suspended' });

    // A stored pointer to a now-suspended society is cleared, not returned.
    const current = await request(app)
      .get('/api/v1/societies/active')
      .set('Authorization', authHeader(admin.accessToken));
    expect(current.status).toBe(200);
    expect(current.body.activeSociety).toBeNull();
    expect(await ActiveSocietySelection.countDocuments()).toBe(0);

    // A suspended society cannot be (re)selected as active.
    const reselect = await request(app)
      .post('/api/v1/societies/active')
      .set('Authorization', authHeader(admin.accessToken))
      .send({ societyId });
    expect(reselect.status).toBe(403);
    expect(reselect.body.error.code).toBe('SOCIETY_SUSPENDED');
  });
});

describe('membership management authorization', () => {
  it('lets an admin list memberships but forbids residents and cooks', async () => {
    const { societyId, admin } = await seedSociety();
    const resident = await createUser('resident@example.com');
    await addMembership(resident.userId, societyId, 'resident');
    const cook = await createUser('cook@example.com');
    await addMembership(cook.userId, societyId, 'cook');

    const adminList = await request(app)
      .get(`/api/v1/societies/${societyId}/memberships`)
      .set('Authorization', authHeader(admin.accessToken));
    expect(adminList.status).toBe(200);

    const residentList = await request(app)
      .get(`/api/v1/societies/${societyId}/memberships`)
      .set('Authorization', authHeader(resident.accessToken));
    expect(residentList.status).toBe(403);

    const cookList = await request(app)
      .get(`/api/v1/societies/${societyId}/memberships`)
      .set('Authorization', authHeader(cook.accessToken));
    expect(cookList.status).toBe(403);
  });

  it('prevents a resident from escalating their own role', async () => {
    const { societyId } = await seedSociety();
    const resident = await createUser('resident@example.com');
    const membershipId = await addMembership(resident.userId, societyId, 'resident');

    const attempt = await request(app)
      .patch(`/api/v1/societies/${societyId}/memberships/${membershipId}`)
      .set('Authorization', authHeader(resident.accessToken))
      .send({ role: 'admin' });

    expect(attempt.status).toBe(403);
    const stored = await SocietyMembership.findById(membershipId);
    expect(stored?.role).toBe('resident');
  });

  it('forbids an admin from self-promoting via a status change', async () => {
    const { societyId, admin } = await seedSociety();

    const attempt = await request(app)
      .patch(`/api/v1/societies/${societyId}/memberships/${admin.membershipId}`)
      .set('Authorization', authHeader(admin.accessToken))
      .send({ status: 'suspended' });

    expect(attempt.status).toBe(403);
    expect(attempt.body.error.code).toBe('SELF_ROLE_CHANGE_FORBIDDEN');
  });

  it('returns 404 for a membership that belongs to another society', async () => {
    const first = await seedSociety('First Society');
    const second = await seedSociety('Second Society');

    const response = await request(app)
      .patch(`/api/v1/societies/${first.societyId}/memberships/${second.admin.membershipId}`)
      .set('Authorization', authHeader(first.admin.accessToken))
      .send({ role: 'resident' });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('MEMBERSHIP_NOT_FOUND');
  });

  it('prevents removal of the last active administrator', async () => {
    const { societyId, admin } = await seedSociety();
    const other = await createUser('second-admin@example.com');
    const otherMembership = await addMembership(other.userId, societyId, 'admin');

    const demoteOther = await request(app)
      .patch(`/api/v1/societies/${societyId}/memberships/${admin.membershipId}`)
      .set('Authorization', authHeader(other.accessToken))
      .send({ role: 'resident' });
    expect(demoteOther.status).toBe(200);

    const removeLast = await request(app)
      .delete(`/api/v1/societies/${societyId}/memberships/${otherMembership}`)
      .set('Authorization', authHeader(other.accessToken))
      .send({});
    // The only remaining admin is the caller; self-removal is forbidden.
    expect(removeLast.status).toBe(403);
    expect(
      await SocietyMembership.countDocuments({ societyId, role: 'admin', status: 'active' }),
    ).toBe(1);
  });

  it('never leaves a society without an active administrator under concurrent removals', async () => {
    const { societyId, admin: first } = await seedSociety();
    const second = await createUser('second-admin@example.com');
    const secondMembership = await addMembership(second.userId, societyId, 'admin');
    const secondSession = await signInFresh(second.userId);

    // Two admins remove each other simultaneously. At least one must survive.
    const [a, b] = await Promise.all([
      request(app)
        .delete(`/api/v1/societies/${societyId}/memberships/${secondMembership}`)
        .set('Authorization', authHeader(first.accessToken))
        .send({}),
      request(app)
        .delete(`/api/v1/societies/${societyId}/memberships/${first.membershipId}`)
        .set('Authorization', authHeader(secondSession))
        .send({}),
    ]);

    expect([a.status, b.status].every((status) => status === 200 || status === 409)).toBe(true);
    const activeAdmins = await SocietyMembership.countDocuments({
      societyId,
      role: 'admin',
      status: 'active',
    });
    expect(activeAdmins).toBeGreaterThanOrEqual(1);
  });

  it('rejects suspended and removed memberships at the society boundary', async () => {
    const { societyId } = await seedSociety();
    const suspended = await createUser('suspended@example.com');
    await addMembership(suspended.userId, societyId, 'resident', 'suspended');
    const removed = await createUser('removed@example.com');
    await addMembership(removed.userId, societyId, 'resident', 'removed');

    const suspendedResponse = await request(app)
      .get(`/api/v1/societies/${societyId}`)
      .set('Authorization', authHeader(suspended.accessToken));
    expect(suspendedResponse.status).toBe(403);
    expect(suspendedResponse.body.error.code).toBe('MEMBERSHIP_NOT_ACTIVE');

    const removedResponse = await request(app)
      .get(`/api/v1/societies/${societyId}`)
      .set('Authorization', authHeader(removed.accessToken));
    expect(removedResponse.status).toBe(403);
  });

  it('blocks protected operations for a suspended society', async () => {
    const { societyId, admin } = await seedSociety();
    await Society.updateOne({ _id: societyId }, { status: 'suspended' });

    const response = await request(app)
      .get(`/api/v1/societies/${societyId}/memberships`)
      .set('Authorization', authHeader(admin.accessToken));
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('SOCIETY_SUSPENDED');
  });
});

describe('cross-society isolation', () => {
  it('lets a dual-member access each society only through valid membership', async () => {
    const first = await seedSociety('First Society');
    const second = await seedSociety('Second Society');
    const dual = await createUser('dual@example.com');
    await addMembership(dual.userId, first.societyId, 'resident');
    await addMembership(dual.userId, second.societyId, 'cook');

    const firstView = await request(app)
      .get(`/api/v1/societies/${first.societyId}`)
      .set('Authorization', authHeader(dual.accessToken));
    expect(firstView.status).toBe(200);
    expect(firstView.body.membership.role).toBe('resident');

    const secondView = await request(app)
      .get(`/api/v1/societies/${second.societyId}`)
      .set('Authorization', authHeader(dual.accessToken));
    expect(secondView.status).toBe(200);
    expect(secondView.body.membership.role).toBe('cook');

    const list = await request(app)
      .get('/api/v1/societies')
      .set('Authorization', authHeader(dual.accessToken));
    expect(list.body.societies).toHaveLength(2);

    const third = await seedSociety('Third Society');
    const foreign = await request(app)
      .get(`/api/v1/societies/${third.societyId}`)
      .set('Authorization', authHeader(dual.accessToken));
    expect(foreign.status).toBe(404);
  });

  it('an admin of one society cannot administer another society', async () => {
    const first = await seedSociety('First Society');
    const second = await seedSociety('Second Society');

    const listForeign = await request(app)
      .get(`/api/v1/societies/${second.societyId}/memberships`)
      .set('Authorization', authHeader(first.admin.accessToken));
    expect(listForeign.status).toBe(404);

    const inviteForeign = await request(app)
      .post(`/api/v1/societies/${second.societyId}/invitations`)
      .set('Authorization', authHeader(first.admin.accessToken))
      .send({ email: 'someone@example.com', intendedRole: 'resident' });
    expect(inviteForeign.status).toBe(404);
  });
});

describe('invitations', () => {
  it('creates an invitation that exposes a development token in test mode only', async () => {
    const { societyId, admin } = await seedSociety();

    const response = await request(app)
      .post(`/api/v1/societies/${societyId}/invitations`)
      .set('Authorization', authHeader(admin.accessToken))
      .send({ email: 'invitee@example.com', intendedRole: 'resident' });

    expect(response.status).toBe(201);
    expect(response.body.invitation.developmentToken).toBeTruthy();

    const stored = await Invitation.findOne({ societyId }).select('+tokenHash');
    expect(stored?.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(stored?.tokenHash).not.toBe(response.body.invitation.developmentToken);

    const actions = (await AuditLog.find({})).map((entry) => entry.action);
    expect(actions).toContain('membership.invited');
  });

  it('never exposes a development token when token exposure is disabled (production)', async () => {
    const { societyId, admin } = await seedSociety();
    const productionApp = buildTestApp({}, {}, { exposeDevelopmentTokens: false });

    const created = await request(productionApp)
      .post(`/api/v1/societies/${societyId}/invitations`)
      .set('Authorization', authHeader(admin.accessToken))
      .send({ email: 'prod-invitee@example.com', intendedRole: 'resident' });

    expect(created.status).toBe(201);
    expect(created.body.invitation).not.toHaveProperty('developmentToken');

    // The raw token is still generated and hashed server-side; it is simply not
    // returned, so a production client cannot build a shareable link.
    const stored = await Invitation.findOne({ societyId }).select('+tokenHash');
    expect(stored?.tokenHash).toMatch(/^[a-f0-9]{64}$/);

    const listed = await request(productionApp)
      .get(`/api/v1/societies/${societyId}/invitations`)
      .set('Authorization', authHeader(admin.accessToken));
    expect(listed.status).toBe(200);
    expect(JSON.stringify(listed.body)).not.toContain('developmentToken');
  });

  it('rejects admin invitations from non-admins and self-invites', async () => {
    const { societyId, admin } = await seedSociety();
    const resident = await createUser('resident@example.com');
    await addMembership(resident.userId, societyId, 'resident');

    const selfInvite = await request(app)
      .post(`/api/v1/societies/${societyId}/invitations`)
      .set('Authorization', authHeader(admin.accessToken))
      .send({ email: admin.email, intendedRole: 'resident' });
    expect(selfInvite.status).toBe(403);

    const residentResponse = await request(app)
      .post(`/api/v1/societies/${societyId}/invitations`)
      .set('Authorization', authHeader(resident.accessToken))
      .send({ email: 'someone@example.com', intendedRole: 'resident' });
    expect(residentResponse.status).toBe(403);
  });

  it('accepts an invitation, creating an active membership and auditing it', async () => {
    const { societyId, admin } = await seedSociety();
    const invitee = await createUser('invitee@example.com');

    const invite = await request(app)
      .post(`/api/v1/societies/${societyId}/invitations`)
      .set('Authorization', authHeader(admin.accessToken))
      .send({ email: 'invitee@example.com', intendedRole: 'cook' });
    const invitationId = invite.body.invitation.id as string;
    const token = invite.body.invitation.developmentToken as string;

    const accept = await request(app)
      .post(`/api/v1/societies/${societyId}/invitations/${invitationId}/accept`)
      .set('Authorization', authHeader(invitee.accessToken))
      .send({ token });
    expect(accept.status).toBe(200);
    expect(accept.body.activeSociety.membership.role).toBe('cook');

    const membership = await SocietyMembership.findOne({ userId: invitee.userId, societyId });
    expect(membership?.status).toBe('active');
    expect(membership?.role).toBe('cook');
    expect(membership?.joinedAt).toBeInstanceOf(Date);

    const actions = (await AuditLog.find({})).map((entry) => entry.action);
    expect(actions).toContain('membership.invitation_accepted');
  });

  it('rejects an invitation addressed to a different email', async () => {
    const { societyId, admin } = await seedSociety();
    const stranger = await createUser('stranger@example.com');

    const invite = await request(app)
      .post(`/api/v1/societies/${societyId}/invitations`)
      .set('Authorization', authHeader(admin.accessToken))
      .send({ email: 'invitee@example.com', intendedRole: 'resident' });
    const invitationId = invite.body.invitation.id as string;
    const token = invite.body.invitation.developmentToken as string;

    const accept = await request(app)
      .post(`/api/v1/societies/${societyId}/invitations/${invitationId}/accept`)
      .set('Authorization', authHeader(stranger.accessToken))
      .send({ token });
    expect(accept.status).toBe(403);
    expect(accept.body.error.code).toBe('INVITATION_EMAIL_MISMATCH');
  });

  it('rejects an expired invitation', async () => {
    const { societyId, admin } = await seedSociety();
    const invitee = await createUser('invitee@example.com');

    const invite = await request(app)
      .post(`/api/v1/societies/${societyId}/invitations`)
      .set('Authorization', authHeader(admin.accessToken))
      .send({ email: 'invitee@example.com', intendedRole: 'resident' });
    const invitationId = invite.body.invitation.id as string;
    const token = invite.body.invitation.developmentToken as string;

    await Invitation.updateOne({ _id: invitationId }, { expiresAt: new Date(Date.now() - 1000) });

    const accept = await request(app)
      .post(`/api/v1/societies/${societyId}/invitations/${invitationId}/accept`)
      .set('Authorization', authHeader(invitee.accessToken))
      .send({ token });
    expect(accept.status).toBe(410);
    expect(accept.body.error.code).toBe('INVITATION_EXPIRED');
  });

  it('rejects invitation reuse', async () => {
    const { societyId, admin } = await seedSociety();
    const invitee = await createUser('invitee@example.com');

    const invite = await request(app)
      .post(`/api/v1/societies/${societyId}/invitations`)
      .set('Authorization', authHeader(admin.accessToken))
      .send({ email: 'invitee@example.com', intendedRole: 'resident' });
    const invitationId = invite.body.invitation.id as string;
    const token = invite.body.invitation.developmentToken as string;

    const first = await request(app)
      .post(`/api/v1/societies/${societyId}/invitations/${invitationId}/accept`)
      .set('Authorization', authHeader(invitee.accessToken))
      .send({ token });
    expect(first.status).toBe(200);

    const second = await request(app)
      .post(`/api/v1/societies/${societyId}/invitations/${invitationId}/accept`)
      .set('Authorization', authHeader(invitee.accessToken))
      .send({ token });
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('INVITATION_ALREADY_USED');
  });

  it('rejects a revoked invitation', async () => {
    const { societyId, admin } = await seedSociety();
    const invitee = await createUser('invitee@example.com');

    const invite = await request(app)
      .post(`/api/v1/societies/${societyId}/invitations`)
      .set('Authorization', authHeader(admin.accessToken))
      .send({ email: 'invitee@example.com', intendedRole: 'resident' });
    const invitationId = invite.body.invitation.id as string;
    const token = invite.body.invitation.developmentToken as string;

    const revoke = await request(app)
      .post(`/api/v1/societies/${societyId}/invitations/${invitationId}/revoke`)
      .set('Authorization', authHeader(admin.accessToken));
    expect(revoke.status).toBe(200);

    const accept = await request(app)
      .post(`/api/v1/societies/${societyId}/invitations/${invitationId}/accept`)
      .set('Authorization', authHeader(invitee.accessToken))
      .send({ token });
    expect(accept.status).toBe(410);
    expect(accept.body.error.code).toBe('INVITATION_REVOKED');
  });

  it('accepts an invitation exactly once under concurrent requests', async () => {
    const { societyId, admin } = await seedSociety();
    const invitee = await createUser('invitee@example.com');

    const invite = await request(app)
      .post(`/api/v1/societies/${societyId}/invitations`)
      .set('Authorization', authHeader(admin.accessToken))
      .send({ email: 'invitee@example.com', intendedRole: 'resident' });
    const invitationId = invite.body.invitation.id as string;
    const token = invite.body.invitation.developmentToken as string;

    const [first, second] = await Promise.all([
      request(app)
        .post(`/api/v1/societies/${societyId}/invitations/${invitationId}/accept`)
        .set('Authorization', authHeader(invitee.accessToken))
        .send({ token }),
      request(app)
        .post(`/api/v1/societies/${societyId}/invitations/${invitationId}/accept`)
        .set('Authorization', authHeader(invitee.accessToken))
        .send({ token }),
    ]);

    const statuses = [first.status, second.status].sort();
    expect(statuses[0]).toBe(200);
    expect(statuses[1]).toBe(409);
    expect(await SocietyMembership.countDocuments({ userId: invitee.userId, societyId })).toBe(1);
  });

  it('prevents duplicate memberships', async () => {
    const { societyId } = await seedSociety();
    const user = await createUser('dup@example.com');
    await addMembership(user.userId, societyId, 'resident');

    await expect(addMembership(user.userId, societyId, 'cook')).rejects.toThrow();
  });

  it('lets only an admin list invitations and never exposes token material', async () => {
    const { societyId, admin } = await seedSociety();
    const resident = await createUser('lister-resident@example.com');
    await addMembership(resident.userId, societyId, 'resident');
    const cook = await createUser('lister-cook@example.com');
    await addMembership(cook.userId, societyId, 'cook');

    const created = await request(app)
      .post(`/api/v1/societies/${societyId}/invitations`)
      .set('Authorization', authHeader(admin.accessToken))
      .send({ email: 'invitee@example.com', intendedRole: 'resident' });
    expect(created.status).toBe(201);
    expect(created.body.invitation.developmentToken).toBeTruthy();

    const stored = await Invitation.findOne({ societyId }).select('+tokenHash');
    const tokenHash = stored?.tokenHash as string;
    expect(tokenHash).toMatch(/^[a-f0-9]{64}$/);

    for (const actor of [resident, cook]) {
      const forbidden = await request(app)
        .get(`/api/v1/societies/${societyId}/invitations`)
        .set('Authorization', authHeader(actor.accessToken));
      expect(forbidden.status).toBe(403);
    }

    const listed = await request(app)
      .get(`/api/v1/societies/${societyId}/invitations`)
      .set('Authorization', authHeader(admin.accessToken));

    expect(listed.status).toBe(200);
    expect(listed.body.invitations).toHaveLength(1);
    const invitation = listed.body.invitations[0];
    expect(invitation).toMatchObject({
      normalizedEmail: 'invitee@example.com',
      intendedRole: 'resident',
      status: 'pending',
    });
    expect(invitation).not.toHaveProperty('tokenHash');
    expect(invitation).not.toHaveProperty('token');
    expect(invitation).not.toHaveProperty('developmentToken');

    const serialized = JSON.stringify(listed.body);
    expect(serialized).not.toContain(tokenHash);
    expect(serialized).not.toContain(created.body.invitation.developmentToken);
  });

  it('reports invitation lifecycle statuses and filters by status', async () => {
    const { societyId, admin } = await seedSociety();
    const now = Date.now();
    const base = {
      societyId,
      normalizedEmail: 'someone@example.com',
      intendedRole: 'resident' as const,
      tokenHash: 'a'.repeat(64),
      invitedBy: admin.userId,
    };

    await Invitation.create([
      { ...base, tokenHash: 'a'.repeat(64), expiresAt: new Date(now + 3_600_000) },
      {
        ...base,
        tokenHash: 'b'.repeat(64),
        expiresAt: new Date(now + 3_600_000),
        acceptedAt: new Date(now),
      },
      {
        ...base,
        tokenHash: 'c'.repeat(64),
        expiresAt: new Date(now + 3_600_000),
        revokedAt: new Date(now),
      },
      { ...base, tokenHash: 'd'.repeat(64), expiresAt: new Date(now - 1_000) },
    ]);

    const all = await request(app)
      .get(`/api/v1/societies/${societyId}/invitations`)
      .set('Authorization', authHeader(admin.accessToken));
    expect(all.status).toBe(200);
    const statuses = (all.body.invitations as Array<{ status: string }>)
      .map((entry) => entry.status)
      .sort();
    expect(statuses).toEqual(['accepted', 'expired', 'pending', 'revoked']);

    for (const status of ['pending', 'accepted', 'revoked', 'expired'] as const) {
      const filtered = await request(app)
        .get(`/api/v1/societies/${societyId}/invitations?status=${status}`)
        .set('Authorization', authHeader(admin.accessToken));
      expect(filtered.status).toBe(200);
      expect(filtered.body.invitations).toHaveLength(1);
      expect(filtered.body.invitations[0].status).toBe(status);
    }

    const invalid = await request(app)
      .get(`/api/v1/societies/${societyId}/invitations?status=unknown`)
      .set('Authorization', authHeader(admin.accessToken));
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 404 when an admin lists invitations for a foreign society', async () => {
    const first = await seedSociety();
    const second = await seedSociety();

    const response = await request(app)
      .get(`/api/v1/societies/${second.societyId}/invitations`)
      .set('Authorization', authHeader(first.admin.accessToken));

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('SOCIETY_NOT_FOUND');
  });
});

async function signInFresh(userId: string): Promise<string> {
  const session = await Session.findOne({ userId }).sort({ createdAt: -1 });
  if (!session) {
    throw new Error('no session for user');
  }
  const access = signAccessToken({ userId, sessionId: String(session._id) }, testAuthConfig);
  return access.token;
}
