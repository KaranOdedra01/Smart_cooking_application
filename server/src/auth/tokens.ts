import { createHmac, randomBytes, randomUUID } from 'node:crypto';

import jwt, { type JwtPayload } from 'jsonwebtoken';

import type { AccessTokenClaims, AuthConfig } from './types';

const ACCESS_TOKEN_ALGORITHM = 'HS256' as const;

export interface SignedAccessToken {
  token: string;
  tokenId: string;
  expiresAt: Date;
}

export function signAccessToken(
  params: { userId: string; sessionId: string },
  config: AuthConfig,
  ttlSeconds: number = config.accessTokenTtlSeconds,
): SignedAccessToken {
  const now = config.now?.() ?? new Date();
  const tokenId = randomUUID();
  const token = jwt.sign(
    {
      sid: params.sessionId,
      jti: tokenId,
    },
    config.accessTokenSecret,
    {
      algorithm: ACCESS_TOKEN_ALGORITHM,
      subject: params.userId,
      issuer: config.issuer,
      audience: config.audience,
      expiresIn: ttlSeconds,
    },
  );

  return {
    token,
    tokenId,
    expiresAt: new Date(now.getTime() + ttlSeconds * 1000),
  };
}

export type AccessTokenVerification =
  { ok: true; claims: AccessTokenClaims } | { ok: false; reason: 'expired' | 'invalid' };

function isAccessTokenClaims(payload: JwtPayload): payload is JwtPayload & AccessTokenClaims {
  return (
    typeof payload.sub === 'string' &&
    payload.sub.length > 0 &&
    typeof payload.sid === 'string' &&
    payload.sid.length > 0 &&
    typeof payload.jti === 'string' &&
    payload.jti.length > 0 &&
    typeof payload.iat === 'number' &&
    typeof payload.exp === 'number' &&
    typeof payload.iss === 'string' &&
    typeof payload.aud === 'string'
  );
}

export function verifyAccessToken(token: string, config: AuthConfig): AccessTokenVerification {
  try {
    const payload = jwt.verify(token, config.accessTokenSecret, {
      algorithms: [ACCESS_TOKEN_ALGORITHM],
      issuer: config.issuer,
      audience: config.audience,
      clockTolerance: 5,
    });

    if (typeof payload === 'string' || !isAccessTokenClaims(payload)) {
      return { ok: false, reason: 'invalid' };
    }

    return { ok: true, claims: payload };
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      return { ok: false, reason: 'expired' };
    }
    return { ok: false, reason: 'invalid' };
  }
}

export function generateRefreshToken(): string {
  return randomBytes(48).toString('base64url');
}

export function hashRefreshToken(token: string, pepper: string): string {
  return createHmac('sha256', pepper).update(token).digest('hex');
}

export function newTokenFamilyId(): string {
  return randomUUID();
}

export function generateInvitationToken(): string {
  return randomBytes(32).toString('base64url');
}

/**
 * Domain-separated HMAC so the invitation pepper is never used interchangeably
 * with refresh-token hashing.
 */
export function hashInvitationToken(token: string, pepper: string): string {
  return createHmac('sha256', pepper).update(`invitation:${token}`).digest('hex');
}
