import { Types } from 'mongoose';

import {
  Session,
  Society,
  SocietyMembership,
  User,
  type MembershipRole,
  type UserStatus,
} from '../models';
import {
  accountUnavailableError,
  emailTakenError,
  invalidCredentialsError,
  invalidRefreshTokenError,
  refreshTokenExpiredError,
  refreshTokenReusedError,
  societyNotFoundError,
  unauthorizedError,
} from './errors';
import { normalizeEmail } from './normalize';
import { burnPasswordVerification, hashPassword, verifyPassword } from './password';
import {
  generateRefreshToken,
  hashRefreshToken,
  newTokenFamilyId,
  signAccessToken,
} from './tokens';
import type {
  AuthConfig,
  AuthPayload,
  AuthTokens,
  AuthUserSummary,
  DeviceInfo,
  MePayload,
  MembershipSummary,
} from './types';

export interface RegisterInput {
  fullName: string;
  email: string;
  password: string;
  societyId?: string;
  deviceInfo?: DeviceInfo;
}

export interface LoginInput {
  email: string;
  password: string;
  deviceInfo?: DeviceInfo;
}

export interface RefreshInput {
  refreshToken: string;
  deviceInfo?: DeviceInfo;
}

function nowFrom(config: AuthConfig): Date {
  return config.now?.() ?? new Date();
}

function serializeUser(user: {
  _id: unknown;
  fullName: string;
  email: string;
  status: UserStatus;
  createdAt: Date;
}): AuthUserSummary {
  return {
    id: String(user._id),
    fullName: user.fullName,
    email: user.email,
    status: user.status,
    createdAt: user.createdAt.toISOString(),
  };
}

function serializeMemberships(
  memberships: Array<{
    _id: unknown;
    societyId: unknown;
    role: MembershipRole;
    status: 'active' | 'pending' | 'suspended';
  }>,
): MembershipSummary[] {
  return memberships.map((membership) => ({
    id: String(membership._id),
    societyId: String(membership.societyId),
    role: membership.role,
    status: membership.status,
  }));
}

async function loadMemberships(userId: string): Promise<MembershipSummary[]> {
  const memberships = await SocietyMembership.find({ userId }).sort({ createdAt: 1 }).lean();
  return serializeMemberships(memberships);
}

interface IssuedSession {
  sessionId: string;
  tokens: AuthTokens;
}

async function issueSession(params: {
  userId: Types.ObjectId;
  config: AuthConfig;
  familyId: string;
  deviceInfo?: DeviceInfo;
}): Promise<IssuedSession> {
  const now = nowFrom(params.config);
  const refreshToken = generateRefreshToken();
  const refreshTokenHash = hashRefreshToken(refreshToken, params.config.refreshTokenPepper);
  const refreshExpiresAt = new Date(now.getTime() + params.config.refreshTokenTtlSeconds * 1000);

  const session = await Session.create({
    userId: params.userId,
    refreshTokenHash,
    tokenFamilyId: params.familyId,
    expiresAt: refreshExpiresAt,
    lastUsedAt: now,
    deviceInfo: params.deviceInfo,
  });

  const access = signAccessToken(
    { userId: String(params.userId), sessionId: String(session._id) },
    params.config,
  );

  return {
    sessionId: String(session._id),
    tokens: {
      accessToken: access.token,
      refreshToken,
      tokenType: 'Bearer',
      accessTokenExpiresAt: access.expiresAt.toISOString(),
      refreshTokenExpiresAt: refreshExpiresAt.toISOString(),
    },
  };
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 11000
  );
}

export async function register(input: RegisterInput, config: AuthConfig): Promise<AuthPayload> {
  const normalizedEmail = normalizeEmail(input.email);

  const existing = await User.exists({ normalizedEmail });
  if (existing) {
    throw emailTakenError();
  }

  let societyObjectId: Types.ObjectId | null = null;
  if (input.societyId) {
    if (!Types.ObjectId.isValid(input.societyId)) {
      throw societyNotFoundError();
    }
    const society = await Society.findOne({
      _id: input.societyId,
      status: 'active',
    }).lean();
    if (!society) {
      throw societyNotFoundError();
    }
    societyObjectId = society._id;
  }

  const passwordHash = await hashPassword(input.password);

  let user;
  try {
    user = await User.create({
      fullName: input.fullName,
      email: input.email.trim(),
      normalizedEmail,
      passwordHash,
      status: 'active',
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw emailTakenError();
    }
    throw error;
  }

  if (societyObjectId) {
    try {
      await SocietyMembership.create({
        userId: user._id,
        societyId: societyObjectId,
        role: 'resident',
        status: 'active',
      });
    } catch (error) {
      await User.deleteOne({ _id: user._id });
      throw error;
    }
  }

  const issued = await issueSession({
    userId: user._id,
    config,
    familyId: newTokenFamilyId(),
    deviceInfo: input.deviceInfo,
  });
  const memberships = await loadMemberships(String(user._id));

  return {
    user: serializeUser(user),
    memberships,
    tokens: issued.tokens,
  };
}

export async function login(input: LoginInput, config: AuthConfig): Promise<AuthPayload> {
  const normalizedEmail = normalizeEmail(input.email);
  const user = await User.findOne({ normalizedEmail }).select('+passwordHash');

  if (!user) {
    await burnPasswordVerification(input.password);
    throw invalidCredentialsError();
  }

  const passwordMatches = await verifyPassword(input.password, user.passwordHash);
  if (!passwordMatches) {
    throw invalidCredentialsError();
  }

  if (user.status !== 'active') {
    throw accountUnavailableError();
  }

  const issued = await issueSession({
    userId: user._id,
    config,
    familyId: newTokenFamilyId(),
    deviceInfo: input.deviceInfo,
  });
  const memberships = await loadMemberships(String(user._id));

  return {
    user: serializeUser(user),
    memberships,
    tokens: issued.tokens,
  };
}

async function revokeFamily(
  familyId: string,
  reason: 'reuse_detected' | 'account_unavailable',
  now: Date,
): Promise<void> {
  await Session.updateMany(
    { tokenFamilyId: familyId, revokedAt: null },
    { $set: { revokedAt: now, revokedReason: reason } },
  );
}

export async function refresh(input: RefreshInput, config: AuthConfig): Promise<AuthPayload> {
  const now = nowFrom(config);
  const refreshTokenHash = hashRefreshToken(input.refreshToken, config.refreshTokenPepper);
  const session = await Session.findOne({ refreshTokenHash });

  if (!session) {
    throw invalidRefreshTokenError();
  }

  if (session.revokedAt) {
    await revokeFamily(session.tokenFamilyId, 'reuse_detected', now);
    throw refreshTokenReusedError();
  }

  if (session.expiresAt.getTime() <= now.getTime()) {
    await Session.updateOne(
      { _id: session._id, revokedAt: null },
      { $set: { revokedAt: now, revokedReason: 'logout' } },
    );
    throw refreshTokenExpiredError();
  }

  const user = await User.findById(session.userId);
  if (!user) {
    await revokeFamily(session.tokenFamilyId, 'account_unavailable', now);
    throw invalidRefreshTokenError();
  }

  if (user.status !== 'active') {
    await revokeFamily(session.tokenFamilyId, 'account_unavailable', now);
    throw accountUnavailableError();
  }

  const rotatedSession = await Session.findOneAndUpdate(
    { _id: session._id, revokedAt: null },
    {
      $set: {
        revokedAt: now,
        revokedReason: 'rotated',
        lastUsedAt: now,
      },
    },
    { new: false },
  );

  if (!rotatedSession) {
    await revokeFamily(session.tokenFamilyId, 'reuse_detected', now);
    throw refreshTokenReusedError();
  }

  const issued = await issueSession({
    userId: user._id,
    config,
    familyId: session.tokenFamilyId,
    deviceInfo: input.deviceInfo ?? session.deviceInfo ?? undefined,
  });

  await Session.updateOne(
    { _id: session._id },
    { $set: { replacedBySessionId: issued.sessionId } },
  );

  const memberships = await loadMemberships(String(user._id));

  return {
    user: serializeUser(user),
    memberships,
    tokens: issued.tokens,
  };
}

export async function logout(
  params: { userId: string; sessionId: string },
  config: AuthConfig,
): Promise<void> {
  const now = nowFrom(config);
  await Session.updateOne(
    { _id: params.sessionId, userId: params.userId, revokedAt: null },
    { $set: { revokedAt: now, revokedReason: 'logout' } },
  );
}

export async function logoutAll(userId: string, config: AuthConfig): Promise<number> {
  const now = nowFrom(config);
  const result = await Session.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: now, revokedReason: 'logout_all' } },
  );
  return result.modifiedCount;
}

export async function getMe(userId: string): Promise<MePayload> {
  const user = await User.findById(userId);
  if (!user || user.status !== 'active') {
    throw unauthorizedError('The account is not available');
  }

  return {
    user: serializeUser(user),
    memberships: await loadMemberships(userId),
  };
}
