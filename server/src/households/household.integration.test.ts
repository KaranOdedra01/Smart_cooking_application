import type { Express } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { hashPassword } from '../auth/password';
import { signAccessToken } from '../auth/tokens';
import {
  AuditLog,
  Household,
  HouseholdMember,
  Session,
  Society,
  SocietyConfiguration,
  SocietyMembership,
  User,
  normalizeSocietyName,
} from '../models';
import { resetTestDatabase, startTestDatabase, stopTestDatabase } from '../test-support/database';
import { buildTestApp, testAuthConfig } from '../test-support/app';

const PW_PREFIX = 'test';
const PW_SUFFIX = 'password1';
const PASSWORD = PW_PREFIX + PW_SUFFIX;

let app: Express;
let seedCounter = 0;

interface Actor {
  userId: string;
  accessToken: string;
  membershipId: string;
  email: string;
}

function authHeader(token: string): string {
  return `Bearer ${token}`;
}

async function createUser(
  email: string,
  status: 'active' | 'suspended' | 'disabled' = 'active',
): Promise<{ userId: string; accessToken: string }> {
  const user = await User.create({
    fullName: 'Test User',
    email,
    normalizedEmail: email.toLowerCase(),
    passwordHash: await hashPassword(PASSWORD),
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

async function createActor(
  email: string,
  societyId: string,
  role: 'resident' | 'cook' | 'admin',
  status: 'pending' | 'active' | 'suspended' | 'removed' = 'active',
): Promise<Actor> {
  const { userId, accessToken } = await createUser(email);
  const membershipId = await addMembership(userId, societyId, role, status);
  return { userId, accessToken, membershipId, email };
}

async function seedSociety(name = 'Green Meadows'): Promise<{ societyId: string; admin: Actor }> {
  seedCounter += 1;
  const society = await Society.create({
    name,
    normalizedName: normalizeSocietyName(name),
    city: 'Pune',
    status: 'active',
  });
  await SocietyConfiguration.create({ societyId: society._id });
  const admin = await createActor(
    `seed-admin-${seedCounter}@example.com`,
    String(society._id),
    'admin',
  );
  return { societyId: String(society._id), admin };
}

function householdsPath(societyId: string): string {
  return `/api/v1/societies/${societyId}/households`;
}

function householdPath(societyId: string, householdId: string): string {
  return `${householdsPath(societyId)}/${householdId}`;
}

async function createHousehold(
  societyId: string,
  token: string,
  body: Record<string, unknown> = { name: 'Maple House', unitLabel: 'B-402' },
): Promise<{ id: string; body: Record<string, unknown> }> {
  const response = await request(app)
    .post(householdsPath(societyId))
    .set('Authorization', authHeader(token))
    .send(body);
  expect(response.status).toBe(201);
  return { id: response.body.household.id as string, body: response.body.household };
}

interface MemberResponseBody {
  member?: { id: string };
  error?: { code: string };
}

async function addMember(
  societyId: string,
  householdId: string,
  token: string,
  email: string,
): Promise<{ id: string; status: number; body: MemberResponseBody }> {
  const response = await request(app)
    .post(`${householdPath(societyId, householdId)}/members`)
    .set('Authorization', authHeader(token))
    .send({ email });
  return {
    id: response.body?.member?.id as string,
    status: response.status,
    body: response.body as MemberResponseBody,
  };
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

describe('household creation', () => {
  it('lets an active resident create a household and become its first owner', async () => {
    const { societyId } = await seedSociety();
    const resident = await createActor('resident@example.com', societyId, 'resident');

    const { id, body } = await createHousehold(societyId, resident.accessToken);

    expect(body).toMatchObject({
      name: 'Maple House',
      unitLabel: 'B-402',
      status: 'active',
      viewerRole: 'owner',
      memberCount: 1,
      ownerCount: 1,
      createdBy: resident.userId,
    });

    const household = await Household.findById(id);
    expect(household?.status).toBe('active');
    expect(String(household?.createdBy)).toBe(resident.userId);

    const owner = await HouseholdMember.findOne({ householdId: id, userId: resident.userId });
    expect(owner?.role).toBe('owner');
    expect(owner?.status).toBe('active');

    const actions = (await AuditLog.find({ societyId })).map((entry) => entry.action);
    expect(actions).toContain('household.created');
    expect(actions).toContain('household_member.added');
  });

  it('lets a society administrator create a household and become its owner', async () => {
    const { societyId, admin } = await seedSociety();

    const { id, body } = await createHousehold(societyId, admin.accessToken, {
      name: 'Admin House',
    });

    expect(body).toMatchObject({ viewerRole: 'admin', ownerCount: 1 });
    const owner = await HouseholdMember.findOne({ householdId: id, userId: admin.userId });
    expect(owner?.role).toBe('owner');
  });

  it('rejects household creation by a cook', async () => {
    const { societyId } = await seedSociety();
    const cook = await createActor('cook@example.com', societyId, 'cook');

    const response = await request(app)
      .post(householdsPath(societyId))
      .set('Authorization', authHeader(cook.accessToken))
      .send({ name: 'Cook House' });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('rejects an unknown field in the create body', async () => {
    const { societyId } = await seedSociety();
    const resident = await createActor('resident@example.com', societyId, 'resident');

    const response = await request(app)
      .post(householdsPath(societyId))
      .set('Authorization', authHeader(resident.accessToken))
      .send({ name: 'Maple House', tower: 'B' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('household membership', () => {
  it('adds an active society resident and rejects duplicates', async () => {
    const { societyId } = await seedSociety();
    const owner = await createActor('owner@example.com', societyId, 'resident');
    const neighbour = await createActor('neighbour@example.com', societyId, 'resident');
    const { id } = await createHousehold(societyId, owner.accessToken);

    const first = await addMember(societyId, id, owner.accessToken, neighbour.email);
    expect(first.status).toBe(201);
    expect(first.body.member).toMatchObject({ userId: neighbour.userId, role: 'member' });

    const duplicate = await addMember(societyId, id, owner.accessToken, neighbour.email);
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error?.code).toBe('HOUSEHOLD_MEMBER_EXISTS');
  });

  it('only allows active society residents to be added', async () => {
    const { societyId } = await seedSociety();
    const owner = await createActor('owner@example.com', societyId, 'resident');
    const { id } = await createHousehold(societyId, owner.accessToken);

    const outsider = await createUser('outsider@example.com');
    const outsiderResult = await addMember(
      societyId,
      id,
      owner.accessToken,
      'outsider@example.com',
    );
    expect(outsiderResult.status).toBe(404);
    expect(outsiderResult.body.error?.code).toBe('HOUSEHOLD_MEMBER_NOT_ELIGIBLE');
    expect(outsider.userId).toBeTruthy();

    const suspended = await createActor(
      'suspended@example.com',
      societyId,
      'resident',
      'suspended',
    );
    const suspendedResult = await addMember(societyId, id, owner.accessToken, suspended.email);
    expect(suspendedResult.status).toBe(404);
    expect(suspendedResult.body.error?.code).toBe('HOUSEHOLD_MEMBER_NOT_ELIGIBLE');

    const cook = await createActor('cook@example.com', societyId, 'cook');
    const cookResult = await addMember(societyId, id, owner.accessToken, cook.email);
    expect(cookResult.status).toBe(404);
    expect(cookResult.body.error?.code).toBe('HOUSEHOLD_MEMBER_NOT_ELIGIBLE');
  });

  it('revokes access immediately when a member is removed', async () => {
    const { societyId } = await seedSociety();
    const owner = await createActor('owner@example.com', societyId, 'resident');
    const neighbour = await createActor('neighbour@example.com', societyId, 'resident');
    const { id } = await createHousehold(societyId, owner.accessToken);
    const added = await addMember(societyId, id, owner.accessToken, neighbour.email);

    const before = await request(app)
      .get(householdPath(societyId, id))
      .set('Authorization', authHeader(neighbour.accessToken));
    expect(before.status).toBe(200);

    const removed = await request(app)
      .delete(`${householdPath(societyId, id)}/members/${added.id}`)
      .set('Authorization', authHeader(owner.accessToken))
      .send({});
    expect(removed.status).toBe(200);

    const after = await request(app)
      .get(householdPath(societyId, id))
      .set('Authorization', authHeader(neighbour.accessToken));
    expect(after.status).toBe(404);
    expect(after.body.error.code).toBe('HOUSEHOLD_NOT_FOUND');
  });
});

describe('household authorization and isolation', () => {
  it('never exposes a household across societies', async () => {
    const societyA = await seedSociety('Society A');
    const societyB = await seedSociety('Society B');
    const residentA = await createActor('resident-a@example.com', societyA.societyId, 'resident');
    const { id } = await createHousehold(societyA.societyId, residentA.accessToken);

    const crossRead = await request(app)
      .get(householdPath(societyB.societyId, id))
      .set('Authorization', authHeader(societyB.admin.accessToken));
    expect(crossRead.status).toBe(404);

    const listB = await request(app)
      .get(householdsPath(societyB.societyId))
      .set('Authorization', authHeader(societyB.admin.accessToken));
    expect(listB.status).toBe(200);
    expect(listB.body.households).toHaveLength(0);

    const crossList = await request(app)
      .get(householdsPath(societyA.societyId))
      .set('Authorization', authHeader(societyB.admin.accessToken));
    expect(crossList.status).toBe(404);
  });

  it('hides households from unrelated residents and cooks', async () => {
    const { societyId } = await seedSociety();
    const owner = await createActor('owner@example.com', societyId, 'resident');
    const otherResident = await createActor('other@example.com', societyId, 'resident');
    const cook = await createActor('cook@example.com', societyId, 'cook');
    const { id } = await createHousehold(societyId, owner.accessToken);

    for (const actor of [otherResident, cook]) {
      const read = await request(app)
        .get(householdPath(societyId, id))
        .set('Authorization', authHeader(actor.accessToken));
      expect(read.status).toBe(404);

      const list = await request(app)
        .get(householdsPath(societyId))
        .set('Authorization', authHeader(actor.accessToken));
      expect(list.status).toBe(200);
      expect(list.body.households).toHaveLength(0);
    }
  });

  it('blocks access when the society is suspended', async () => {
    const { societyId } = await seedSociety();
    const owner = await createActor('owner@example.com', societyId, 'resident');
    const { id } = await createHousehold(societyId, owner.accessToken);

    await Society.updateOne({ _id: societyId }, { $set: { status: 'suspended' } });

    const read = await request(app)
      .get(householdPath(societyId, id))
      .set('Authorization', authHeader(owner.accessToken));
    expect(read.status).toBe(403);
    expect(read.body.error.code).toBe('SOCIETY_SUSPENDED');

    const list = await request(app)
      .get(householdsPath(societyId))
      .set('Authorization', authHeader(owner.accessToken));
    expect(list.status).toBe(403);
  });

  it('revokes access when the household member is suspended in the society', async () => {
    const { societyId } = await seedSociety();
    const owner = await createActor('owner@example.com', societyId, 'resident');
    const neighbour = await createActor('neighbour@example.com', societyId, 'resident');
    const { id } = await createHousehold(societyId, owner.accessToken);
    await addMember(societyId, id, owner.accessToken, neighbour.email);

    await SocietyMembership.updateOne(
      { userId: neighbour.userId, societyId },
      { $set: { status: 'suspended' } },
    );

    const read = await request(app)
      .get(householdPath(societyId, id))
      .set('Authorization', authHeader(neighbour.accessToken));
    expect(read.status).toBe(403);
    expect(read.body.error.code).toBe('MEMBERSHIP_NOT_ACTIVE');
  });

  it('makes archived households inaccessible through ordinary routes', async () => {
    const { societyId } = await seedSociety();
    const owner = await createActor('owner@example.com', societyId, 'resident');
    const { id } = await createHousehold(societyId, owner.accessToken);

    const archived = await request(app)
      .post(`${householdPath(societyId, id)}/archive`)
      .set('Authorization', authHeader(owner.accessToken))
      .send({});
    expect(archived.status).toBe(200);
    expect(archived.body.household.status).toBe('archived');

    const read = await request(app)
      .get(householdPath(societyId, id))
      .set('Authorization', authHeader(owner.accessToken));
    expect(read.status).toBe(404);

    const list = await request(app)
      .get(householdsPath(societyId))
      .set('Authorization', authHeader(owner.accessToken));
    expect(list.body.households).toHaveLength(0);
  });

  it('enforces owner versus member permissions', async () => {
    const { societyId } = await seedSociety();
    const owner = await createActor('owner@example.com', societyId, 'resident');
    const neighbour = await createActor('neighbour@example.com', societyId, 'resident');
    const { id } = await createHousehold(societyId, owner.accessToken);
    const added = await addMember(societyId, id, owner.accessToken, neighbour.email);

    const memberRead = await request(app)
      .get(householdPath(societyId, id))
      .set('Authorization', authHeader(neighbour.accessToken));
    expect(memberRead.status).toBe(200);
    expect(memberRead.body.household.viewerRole).toBe('member');

    const memberMembers = await request(app)
      .get(`${householdPath(societyId, id)}/members`)
      .set('Authorization', authHeader(neighbour.accessToken));
    expect(memberMembers.status).toBe(200);

    const memberUpdate = await request(app)
      .patch(householdPath(societyId, id))
      .set('Authorization', authHeader(neighbour.accessToken))
      .send({ name: 'Hijacked' });
    expect(memberUpdate.status).toBe(403);

    const memberAdd = await request(app)
      .post(`${householdPath(societyId, id)}/members`)
      .set('Authorization', authHeader(neighbour.accessToken))
      .send({ email: 'someone@example.com' });
    expect(memberAdd.status).toBe(403);

    const memberRoleChange = await request(app)
      .patch(`${householdPath(societyId, id)}/members/${added.id}`)
      .set('Authorization', authHeader(neighbour.accessToken))
      .send({ role: 'owner' });
    expect(memberRoleChange.status).toBe(403);

    const ownerUpdate = await request(app)
      .patch(householdPath(societyId, id))
      .set('Authorization', authHeader(owner.accessToken))
      .send({ name: 'Maple Villa' });
    expect(ownerUpdate.status).toBe(200);
    expect(ownerUpdate.body.household.name).toBe('Maple Villa');
  });
});

describe('last owner protection', () => {
  it('refuses to demote or remove the only owner', async () => {
    const { societyId } = await seedSociety();
    const owner = await createActor('owner@example.com', societyId, 'resident');
    const { id } = await createHousehold(societyId, owner.accessToken);
    const members = await request(app)
      .get(`${householdPath(societyId, id)}/members`)
      .set('Authorization', authHeader(owner.accessToken));
    const ownerMembershipId = members.body.members[0].id as string;

    const demote = await request(app)
      .patch(`${householdPath(societyId, id)}/members/${ownerMembershipId}`)
      .set('Authorization', authHeader(owner.accessToken))
      .send({ role: 'member' });
    expect(demote.status).toBe(409);
    expect(demote.body.error.code).toBe('LAST_HOUSEHOLD_OWNER_REQUIRED');

    const remove = await request(app)
      .delete(`${householdPath(societyId, id)}/members/${ownerMembershipId}`)
      .set('Authorization', authHeader(owner.accessToken))
      .send({});
    expect(remove.status).toBe(409);
    expect(remove.body.error.code).toBe('LAST_HOUSEHOLD_OWNER_REQUIRED');
  });

  it('keeps at least one owner under concurrent demotions', async () => {
    const { societyId } = await seedSociety();
    const owner = await createActor('owner@example.com', societyId, 'resident');
    const neighbour = await createActor('neighbour@example.com', societyId, 'resident');
    const { id } = await createHousehold(societyId, owner.accessToken);
    const added = await addMember(societyId, id, owner.accessToken, neighbour.email);

    const promoted = await request(app)
      .patch(`${householdPath(societyId, id)}/members/${added.id}`)
      .set('Authorization', authHeader(owner.accessToken))
      .send({ role: 'owner' });
    expect(promoted.status).toBe(200);

    const members = await request(app)
      .get(`${householdPath(societyId, id)}/members`)
      .set('Authorization', authHeader(owner.accessToken));
    const ids = members.body.members.map((member: { id: string }) => member.id as string);
    expect(ids).toHaveLength(2);

    const responses = await Promise.all(
      ids.map((membershipId: string) =>
        request(app)
          .patch(`${householdPath(societyId, id)}/members/${membershipId}`)
          .set('Authorization', authHeader(owner.accessToken))
          .send({ role: 'member' }),
      ),
    );

    for (const response of responses) {
      expect([200, 409]).toContain(response.status);
    }

    const remainingOwners = await HouseholdMember.countDocuments({
      householdId: id,
      status: 'active',
      role: 'owner',
    });
    expect(remainingOwners).toBeGreaterThanOrEqual(1);
  });
});

describe('household audit trail', () => {
  it('records updates, role changes, removals and archival', async () => {
    const { societyId } = await seedSociety();
    const owner = await createActor('owner@example.com', societyId, 'resident');
    const neighbour = await createActor('neighbour@example.com', societyId, 'resident');
    const { id } = await createHousehold(societyId, owner.accessToken);
    const added = await addMember(societyId, id, owner.accessToken, neighbour.email);

    await request(app)
      .patch(householdPath(societyId, id))
      .set('Authorization', authHeader(owner.accessToken))
      .send({ name: 'Maple Villa' });
    await request(app)
      .patch(`${householdPath(societyId, id)}/members/${added.id}`)
      .set('Authorization', authHeader(owner.accessToken))
      .send({ role: 'owner' });
    await request(app)
      .delete(`${householdPath(societyId, id)}/members/${added.id}`)
      .set('Authorization', authHeader(owner.accessToken))
      .send({});
    await request(app)
      .post(`${householdPath(societyId, id)}/archive`)
      .set('Authorization', authHeader(owner.accessToken))
      .send({});

    const actions = (await AuditLog.find({ societyId })).map((entry) => entry.action);
    expect(actions).toContain('household.updated');
    expect(actions).toContain('household_member.role_changed');
    expect(actions).toContain('household_member.removed');
    expect(actions).toContain('household.archived');
  });
});

describe('household listing visibility', () => {
  it('shows owners their households and administrators every household', async () => {
    const { societyId, admin } = await seedSociety();
    const resident = await createActor('resident@example.com', societyId, 'resident');
    await createHousehold(societyId, resident.accessToken, { name: 'Resident House' });
    await createHousehold(societyId, admin.accessToken, { name: 'Admin House' });

    const residentList = await request(app)
      .get(householdsPath(societyId))
      .set('Authorization', authHeader(resident.accessToken));
    expect(residentList.status).toBe(200);
    expect(residentList.body.households).toHaveLength(1);
    expect(residentList.body.households[0].name).toBe('Resident House');

    const adminList = await request(app)
      .get(householdsPath(societyId))
      .set('Authorization', authHeader(admin.accessToken));
    expect(adminList.status).toBe(200);
    expect(adminList.body.households).toHaveLength(2);
    expect(
      adminList.body.households.every((h: { viewerRole: string }) => h.viewerRole === 'admin'),
    ).toBe(true);
  });
});
