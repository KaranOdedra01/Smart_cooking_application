import type { InvitationStatus, MembershipRole, MembershipStatus, SocietyStatus } from '../models';

export interface SocietySummary {
  id: string;
  name: string;
  normalizedName: string;
  address: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  status: SocietyStatus;
  createdAt: string;
  updatedAt: string;
}

export interface MembershipView {
  id: string;
  societyId: string;
  userId: string;
  fullName: string;
  email: string;
  role: MembershipRole;
  status: MembershipStatus;
  joinedAt: string | null;
  createdAt: string;
}

export interface SocietyAccess {
  society: SocietySummary;
  membership: MembershipView;
}

export interface SocietyContext {
  userId: string;
  societyId: string;
  societyName: string;
  membershipId: string;
  role: MembershipRole;
}

export interface SocietyConfig {
  invitationTtlSeconds: number;
  invitationTokenPepper: string;
  bootstrapToken?: string | null;
  now?: () => Date;
}

export interface InvitationView {
  id: string;
  societyId: string;
  normalizedEmail: string;
  intendedRole: MembershipRole;
  status: InvitationStatus;
  expiresAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
  developmentToken?: string;
}

export interface BootstrapSocietyInput {
  name: string;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
}

export interface BootstrapAdminInput {
  fullName: string;
  email: string;
  password: string;
}
