export type Role = 'resident' | 'cook' | 'admin';
export type UserStatus = 'active' | 'suspended' | 'disabled';
export type MembershipStatus = 'active' | 'pending' | 'suspended';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  status: UserStatus;
  createdAt: string;
}

export interface MembershipSummary {
  id: string;
  societyId: string;
  role: Role;
  status: MembershipStatus;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  accessTokenExpiresAt: string;
  refreshTokenExpiresAt: string;
}

export interface AuthPayload {
  user: AuthUser;
  memberships: MembershipSummary[];
  tokens: AuthTokens;
}

export interface MePayload {
  user: AuthUser;
  memberships: MembershipSummary[];
}

export interface DeviceInfo {
  platform: 'android' | 'ios' | 'web' | 'unknown';
  appVersion?: string;
  deviceName?: string;
}

export interface LoginInput {
  email: string;
  password: string;
  deviceInfo?: DeviceInfo;
}

export interface RegisterInput {
  fullName: string;
  email: string;
  password: string;
  societyId?: string;
  deviceInfo?: DeviceInfo;
}

export interface RefreshInput {
  refreshToken: string;
  deviceInfo?: DeviceInfo;
}
