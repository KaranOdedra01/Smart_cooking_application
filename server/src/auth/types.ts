import type { MembershipRole } from '../models';

export interface DeviceInfo {
  platform?: 'android' | 'ios' | 'web' | 'unknown' | null;
  appVersion?: string | null;
  deviceName?: string | null;
}

export interface AuthConfig {
  accessTokenSecret: string;
  refreshTokenPepper: string;
  issuer: string;
  audience: string;
  accessTokenTtlSeconds: number;
  refreshTokenTtlSeconds: number;
  now?: () => Date;
}

export interface AccessTokenClaims {
  sub: string;
  sid: string;
  jti: string;
  iat: number;
  exp: number;
  iss: string;
  aud: string;
}

export interface AuthenticatedSociety {
  societyId: string;
  role: MembershipRole;
  membershipId: string;
}

export interface AuthContext {
  userId: string;
  sessionId: string;
  tokenId: string;
  society?: AuthenticatedSociety;
}

export interface AuthUserSummary {
  id: string;
  fullName: string;
  email: string;
  status: 'active' | 'suspended' | 'disabled';
  createdAt: string;
}

export interface MembershipSummary {
  id: string;
  societyId: string;
  role: MembershipRole;
  status: 'active' | 'pending' | 'suspended' | 'removed';
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  accessTokenExpiresAt: string;
  refreshTokenExpiresAt: string;
}

export interface AuthPayload {
  user: AuthUserSummary;
  memberships: MembershipSummary[];
  tokens: AuthTokens;
}

export interface MePayload {
  user: AuthUserSummary;
  memberships: MembershipSummary[];
}
