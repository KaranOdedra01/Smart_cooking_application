import type {
  HouseholdMemberRole,
  HouseholdMemberStatus,
  HouseholdStatus,
  MembershipRole,
} from '../models';

export type HouseholdViewerRole = 'admin' | 'owner' | 'member';

export interface HouseholdSummary {
  id: string;
  societyId: string;
  name: string;
  unitLabel: string | null;
  addressLine: string | null;
  status: HouseholdStatus;
  createdBy: string;
  memberCount: number;
  ownerCount: number;
  viewerRole: HouseholdViewerRole;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

export interface HouseholdMemberView {
  id: string;
  householdId: string;
  societyId: string;
  userId: string;
  fullName: string;
  email: string;
  role: HouseholdMemberRole;
  status: HouseholdMemberStatus;
  joinedAt: string | null;
  createdAt: string;
}

/**
 * Trusted, server-derived household context attached after the society context
 * has been resolved. `householdRole` is null for society administrators, who
 * are granted oversight access without being a household member.
 */
export interface HouseholdContext {
  userId: string;
  societyId: string;
  membershipId: string;
  societyRole: MembershipRole;
  householdId: string;
  householdRole: HouseholdMemberRole | null;
  isSocietyAdmin: boolean;
}

export interface CreateHouseholdInput {
  name: string;
  unitLabel?: string | null;
  addressLine?: string | null;
}

export interface UpdateHouseholdInput {
  name?: string;
  unitLabel?: string | null;
  addressLine?: string | null;
}
