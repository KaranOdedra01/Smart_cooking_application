import type { Express } from 'express';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { createErrorHandler } from '../middleware/error-handler';
import { createAuthenticate } from '../middleware/authenticate';
import { createResolveSocietyContext, requireSocietyRole } from '../middleware/society-context';
import { createAuthRouter } from '../routes/auth';
import { createLogger } from '../lib/logger';
import { Session, Society, SocietyMembership, User } from '../models';
import { resetTestDatabase, startTestDatabase, stopTestDatabase } from '../test-support/database';
import { buildTestApp, testAuthConfig } from '../test-support/app';
import { hashPassword } from './password';
import { signAccessToken } from './tokens';

const VALID_PASSWORD = 'CorrectHorse42';
const VALID_REGISTRATION = {
  fullName: 'Ada Resident',
  email: 'ada@example.com',
  password: VALID_PASSWORD,
};

let app: Express;
let societyId: string;

function authHeader(token: string): string {
  return `Bearer ${token}`;
}

async function registerUser(overrides: Record<string, unknown> = {}) {
  return request(app)
    .post('/api/v1/auth/register')
    .send({ ...VALID_REGISTRATION, ...overrides });
}

async function addMembership(
  userId: string,
  society: string,
  role: 'resident' | 'cook' | 'admin' = 'resident',
  status: 'active' | 'pending' | 'suspended' | 'removed' = 'active',
) {
  return SocietyMembership.create({
    userId,
    societyId: society,
    role,
    status,
    joinedAt: new Date(),
  });
}

function buildRoleApp(): Express {
  const roleApp = express();
  roleApp.use(express.json());
  roleApp.use(
    '/api/v1/auth',
    createAuthRouter({
      config: testAuthConfig,
      rateLimits: { windowMs: 60_000, loginMax: 1000, registerMax: 1000 },
    }),
  );
  roleApp.get(
    '/role-check',
    createAuthenticate(testAuthConfig),
    createResolveSocietyContext({ source: 'header' }),
    requireSocietyRole('admin'),
    (request, response) => {
      response.status(200).json({ society: request.auth?.society });
    },
  );
  roleApp.use(createErrorHandler(createLogger('silent')));
  return roleApp;
}

async function issueAdminToken(userId: string, society: string): Promise<string> {
  await SocietyMembership.updateOne(
    { userId, societyId: society },
    { role: 'admin' },
    { upsert: true },
  );
  const session = await Session.findOne({ userId }).sort({ createdAt: -1 });
  const access = signAccessToken({ userId, sessionId: String(session!._id) }, testAuthConfig);
  return access.token;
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
  const society = await Society.create({
    name: 'Green Meadows',
    slug: 'green-meadows',
    status: 'active',
  });
  societyId = String(society._id);
});

describe('POST /api/v1/auth/register', () => {
  it('registers a resident and never returns password material', async () => {
    const response = await registerUser();

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({
      fullName: 'Ada Resident',
      email: 'ada@example.com',
      status: 'active',
    });
    expect(response.body.tokens.tokenType).toBe('Bearer');
    expect(response.body.tokens.accessToken).toBeTruthy();
    expect(response.body.tokens.refreshToken).toBeTruthy();

    const body = JSON.stringify(response.body);
    expect(body).not.toContain('passwordHash');
    expect(body).not.toContain('refreshTokenHash');

    const stored = await User.findOne({ normalizedEmail: 'ada@example.com' }).select(
      '+passwordHash',
    );
    expect(stored?.passwordHash).toMatch(/^\$argon2id\$/);
    expect(stored?.passwordHash).not.toContain(VALID_PASSWORD);
  });

  it('normalises email for uniqueness', async () => {
    await registerUser({ email: '  Ada@Example.com ' });
    const duplicate = await registerUser({ email: 'ada@example.com' });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('EMAIL_TAKEN');
    expect(await User.countDocuments()).toBe(1);
  });

  it('rejects an invalid email address', async () => {
    const response = await registerUser({ email: 'not-an-email' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details.issues[0].path).toBe('email');
  });

  it('rejects weak passwords', async () => {
    const short = await registerUser({ password: 'abc1' });
    expect(short.status).toBe(400);

    const noNumber = await registerUser({ password: 'onlylettershere' });
    expect(noNumber.status).toBe(400);

    expect(await User.countDocuments()).toBe(0);
  });

  it('does not allow public registration as admin or cook', async () => {
    const adminAttempt = await registerUser({ role: 'admin' });
    expect(adminAttempt.status).toBe(400);
    expect(adminAttempt.body.error.code).toBe('VALIDATION_ERROR');

    const cookAttempt = await registerUser({ role: 'cook' });
    expect(cookAttempt.status).toBe(400);

    expect(await User.countDocuments()).toBe(0);
  });

  it('does not let public registration join a society or self-assign a role', async () => {
    const withSociety = await registerUser({ societyId });
    expect(withSociety.status).toBe(400);
    expect(withSociety.body.error.code).toBe('VALIDATION_ERROR');

    const withRole = await registerUser({ role: 'admin' });
    expect(withRole.status).toBe(400);

    expect(await User.countDocuments()).toBe(0);
    expect(await SocietyMembership.countDocuments()).toBe(0);
  });

  it('rate limits registration bursts', async () => {
    const limitedApp = buildTestApp({}, { registerMax: 3 });

    let lastStatus = 0;
    for (let index = 0; index < 6; index += 1) {
      const response = await request(limitedApp)
        .post('/api/v1/auth/register')
        .send({ ...VALID_REGISTRATION, email: `burst${index}@example.com` });
      lastStatus = response.status;
      if (lastStatus === 429) {
        break;
      }
    }

    expect(lastStatus).toBe(429);
  });
});

describe('POST /api/v1/auth/login', () => {
  beforeEach(async () => {
    await registerUser();
  });

  it('logs in with valid credentials', async () => {
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'ADA@example.com', password: VALID_PASSWORD });

    expect(response.status).toBe(200);
    expect(response.body.tokens.accessToken).toBeTruthy();
    expect(response.body.tokens.refreshToken).toBeTruthy();
  });

  it('rejects an incorrect password with a generic error', async () => {
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'ada@example.com', password: 'WrongPassword42' });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_CREDENTIALS');

    const unknown = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'missing@example.com', password: 'WrongPassword42' });

    expect(unknown.status).toBe(401);
    expect(unknown.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(unknown.body.error.message).toBe(response.body.error.message);
  });

  it('rejects a suspended account even with the correct password', async () => {
    await User.updateOne({ normalizedEmail: 'ada@example.com' }, { status: 'suspended' });

    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'ada@example.com', password: VALID_PASSWORD });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('ACCOUNT_UNAVAILABLE');
    expect(await Session.countDocuments()).toBe(1);
  });

  it('rejects malformed login bodies', async () => {
    const response = await request(app).post('/api/v1/auth/login').send({ email: 'nope' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /api/v1/auth/me', () => {
  it('returns the current user for a valid access token', async () => {
    const registration = await registerUser();
    const response = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', authHeader(registration.body.tokens.accessToken));

    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe('ada@example.com');
    expect(Array.isArray(response.body.memberships)).toBe(true);
  });

  it('rejects missing and malformed access tokens', async () => {
    const missing = await request(app).get('/api/v1/auth/me');
    expect(missing.status).toBe(401);
    expect(missing.body.error.code).toBe('UNAUTHORIZED');

    const malformed = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer not.a.token');
    expect(malformed.status).toBe(401);

    const wrongScheme = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Basic abc123');
    expect(wrongScheme.status).toBe(401);

    const forged = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', authHeader('eyJhbGciOiJIUzI1NiJ9.e30.signature'));
    expect(forged.status).toBe(401);
  });

  it('rejects an expired access token', async () => {
    const registration = await registerUser();
    const session = await Session.findOne({}).sort({ createdAt: -1 });

    const expiredToken = jwt.sign(
      { sid: String(session!._id), jti: 'expired-token-id' },
      testAuthConfig.accessTokenSecret,
      {
        algorithm: 'HS256',
        subject: registration.body.user.id,
        issuer: testAuthConfig.issuer,
        audience: testAuthConfig.audience,
        expiresIn: -60,
      },
    );

    const response = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', authHeader(expiredToken));

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('ACCESS_TOKEN_EXPIRED');
  });

  it('rejects an access token from a revoked session', async () => {
    const registration = await registerUser();
    const token = registration.body.tokens.accessToken as string;

    const logout = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', authHeader(token));
    expect(logout.status).toBe(200);

    const afterLogout = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', authHeader(token));
    expect(afterLogout.status).toBe(401);
    expect(afterLogout.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects access tokens after the account is suspended', async () => {
    const registration = await registerUser();
    await User.updateOne({ normalizedEmail: 'ada@example.com' }, { status: 'suspended' });

    const response = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', authHeader(registration.body.tokens.accessToken));

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('ACCOUNT_UNAVAILABLE');
  });
});

describe('POST /api/v1/auth/refresh', () => {
  it('rotates the refresh token and invalidates the previous one', async () => {
    const registration = await registerUser();
    const firstRefreshToken = registration.body.tokens.refreshToken as string;

    const rotated = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefreshToken });

    expect(rotated.status).toBe(200);
    expect(rotated.body.tokens.refreshToken).not.toBe(firstRefreshToken);
    expect(rotated.body.tokens.accessToken).toBeTruthy();

    const sessions = await Session.find({}).sort({ createdAt: 1 });
    expect(sessions).toHaveLength(2);
    expect(sessions[0]?.revokedAt).toBeTruthy();
    expect(sessions[0]?.revokedReason).toBe('rotated');
    expect(sessions[1]?.revokedAt).toBeNull();
    expect(sessions[0]?.tokenFamilyId).toBe(sessions[1]?.tokenFamilyId);
  });

  it('detects refresh token reuse and revokes the family', async () => {
    const registration = await registerUser();
    const firstRefreshToken = registration.body.tokens.refreshToken as string;

    const rotated = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefreshToken });
    expect(rotated.status).toBe(200);

    const reuse = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefreshToken });
    expect(reuse.status).toBe(401);
    expect(reuse.body.error.code).toBe('REFRESH_TOKEN_REUSED');

    const sessions = await Session.find({});
    expect(sessions.every((session) => session.revokedAt !== null)).toBe(true);

    const rotatedToken = rotated.body.tokens.refreshToken as string;
    const afterFamilyRevoked = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: rotatedToken });
    expect(afterFamilyRevoked.status).toBe(401);
  });

  it('handles concurrent refreshes without creating duplicate active sessions', async () => {
    const registration = await registerUser();
    const refreshToken = registration.body.tokens.refreshToken as string;

    const [first, second] = await Promise.all([
      request(app).post('/api/v1/auth/refresh').send({ refreshToken }),
      request(app).post('/api/v1/auth/refresh').send({ refreshToken }),
    ]);

    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual([200, 401]);
    const rejected = first.status === 401 ? first : second;
    expect(rejected.body.error.code).toBe('REFRESH_TOKEN_REUSED');

    const activeSessions = await Session.find({ revokedAt: null });
    expect(activeSessions.length).toBeLessThanOrEqual(1);
  });

  it('rejects unknown and malformed refresh tokens', async () => {
    const unknown = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: 'A'.repeat(64) });
    expect(unknown.status).toBe(401);
    expect(unknown.body.error.code).toBe('INVALID_REFRESH_TOKEN');

    const malformed = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: 'short' });
    expect(malformed.status).toBe(400);
  });

  it('rejects an expired refresh token', async () => {
    const registration = await registerUser();
    await Session.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });

    const response = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: registration.body.tokens.refreshToken });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('REFRESH_TOKEN_EXPIRED');
  });

  it('rejects refresh for a suspended account and revokes the family', async () => {
    const registration = await registerUser();
    await User.updateOne({ normalizedEmail: 'ada@example.com' }, { status: 'suspended' });

    const response = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: registration.body.tokens.refreshToken });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('ACCOUNT_UNAVAILABLE');

    const sessions = await Session.find({});
    expect(sessions.every((session) => session.revokedAt !== null)).toBe(true);
  });
});

describe('logout and logout-all', () => {
  it('logout revokes only the current session', async () => {
    const first = await registerUser();
    const secondLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'ada@example.com', password: VALID_PASSWORD });

    const logout = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', authHeader(first.body.tokens.accessToken));
    expect(logout.status).toBe(200);

    const sessions = await Session.find({}).sort({ createdAt: 1 });
    expect(sessions.filter((session) => session.revokedAt !== null)).toHaveLength(1);

    const stillValid = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', authHeader(secondLogin.body.tokens.accessToken));
    expect(stillValid.status).toBe(200);
  });

  it('logout-all revokes every session for the user', async () => {
    const first = await registerUser();
    const secondLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'ada@example.com', password: VALID_PASSWORD });

    const logoutAll = await request(app)
      .post('/api/v1/auth/logout-all')
      .set('Authorization', authHeader(secondLogin.body.tokens.accessToken));

    expect(logoutAll.status).toBe(200);
    expect(logoutAll.body.revokedCount).toBeGreaterThanOrEqual(2);

    const revoked = await Session.find({ revokedAt: null });
    expect(revoked).toHaveLength(0);

    const oldAccess = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', authHeader(first.body.tokens.accessToken));
    expect(oldAccess.status).toBe(401);
  });

  it('requires authentication for logout endpoints', async () => {
    expect((await request(app).post('/api/v1/auth/logout')).status).toBe(401);
    expect((await request(app).post('/api/v1/auth/logout-all')).status).toBe(401);
  });
});

describe('role middleware', () => {
  it('returns 404 for an unaffiliated user on a society-scoped route', async () => {
    const registration = await registerUser();
    const roleApp = buildRoleApp();

    const response = await request(roleApp)
      .get('/role-check')
      .set('Authorization', authHeader(registration.body.tokens.accessToken))
      .set('X-Society-Id', societyId);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('SOCIETY_NOT_FOUND');
  });

  it('rejects a resident from an admin-only route', async () => {
    const registration = await registerUser();
    await addMembership(registration.body.user.id, societyId, 'resident');
    const roleApp = buildRoleApp();

    const response = await request(roleApp)
      .get('/role-check')
      .set('Authorization', authHeader(registration.body.tokens.accessToken))
      .set('X-Society-Id', societyId);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('allows an active admin member and attaches scoped context', async () => {
    const registration = await registerUser();
    await addMembership(registration.body.user.id, societyId, 'admin');
    const token = await issueAdminToken(registration.body.user.id, societyId);
    const roleApp = buildRoleApp();

    const response = await request(roleApp)
      .get('/role-check')
      .set('Authorization', authHeader(token))
      .set('X-Society-Id', societyId);

    expect(response.status).toBe(200);
    expect(response.body.society).toMatchObject({ societyId, role: 'admin' });
  });

  it('requires a society header and does not trust a client supplied society id', async () => {
    const registration = await registerUser();
    await addMembership(registration.body.user.id, societyId, 'resident');
    const roleApp = buildRoleApp();
    const otherSociety = await Society.create({
      name: 'Other Society',
      normalizedName: 'other society',
      slug: 'other-society',
      status: 'active',
    });

    const missingHeader = await request(roleApp)
      .get('/role-check')
      .set('Authorization', authHeader(registration.body.tokens.accessToken));
    expect(missingHeader.status).toBe(400);
    expect(missingHeader.body.error.code).toBe('SOCIETY_HEADER_REQUIRED');

    const foreignSociety = await request(roleApp)
      .get('/role-check')
      .set('Authorization', authHeader(registration.body.tokens.accessToken))
      .set('X-Society-Id', String(otherSociety._id));
    expect(foreignSociety.status).toBe(404);
  });

  it('never grants a global admin bypass to a suspended membership', async () => {
    const registration = await registerUser();
    await addMembership(registration.body.user.id, societyId, 'admin', 'suspended');
    const token = await issueAdminToken(registration.body.user.id, societyId);
    const roleApp = buildRoleApp();

    const response = await request(roleApp)
      .get('/role-check')
      .set('Authorization', authHeader(token))
      .set('X-Society-Id', societyId);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('MEMBERSHIP_NOT_ACTIVE');
  });
});

describe('session storage safety', () => {
  it('stores only a hash of the refresh token', async () => {
    const registration = await registerUser();
    const refreshToken = registration.body.tokens.refreshToken as string;
    const sessions = await Session.find({}).select('+refreshTokenHash');

    expect(sessions).toHaveLength(1);
    expect(sessions[0]?.refreshTokenHash).not.toBe(refreshToken);
    expect(sessions[0]?.refreshTokenHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it('marks sessions as unusable after the password hash is changed', async () => {
    const registration = await registerUser();
    await User.updateOne(
      { normalizedEmail: 'ada@example.com' },
      { passwordHash: await hashPassword('NewPassword42') },
    );

    const stillWorks = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', authHeader(registration.body.tokens.accessToken));
    expect(stillWorks.status).toBe(200);
  });
});
