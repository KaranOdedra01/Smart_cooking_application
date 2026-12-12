import type {
  HouseholdMemberRole,
  HouseholdMemberStatus,
  HouseholdViewerRole,
} from '@smartcook/contracts';

export function canManageHousehold(viewerRole: HouseholdViewerRole | null | undefined): boolean {
  return viewerRole === 'admin' || viewerRole === 'owner';
}

export interface HouseholdActions {
  canEdit: boolean;
  canManageMembers: boolean;
  canArchive: boolean;
}

/**
 * Derives which management affordances to show. This is a UI convenience only:
 * the server independently enforces owner/admin capability, last-owner
 * protection and society status on every request.
 */
export function householdActions(
  viewerRole: HouseholdViewerRole | null | undefined,
): HouseholdActions {
  const manage = canManageHousehold(viewerRole);
  return { canEdit: manage, canManageMembers: manage, canArchive: manage };
}

export function householdRoleLabel(role: HouseholdMemberRole): string {
  return role === 'owner' ? 'Owner' : 'Member';
}

export function householdViewerRoleLabel(role: HouseholdViewerRole): string {
  if (role === 'admin') {
    return 'Society admin';
  }
  return householdRoleLabel(role);
}

export function householdMemberStatusLabel(status: HouseholdMemberStatus): string {
  return status === 'active' ? 'Active' : 'Removed';
}

export type HouseholdStatusTone = 'success' | 'neutral';

export function householdMemberStatusTone(status: HouseholdMemberStatus): HouseholdStatusTone {
  return status === 'active' ? 'success' : 'neutral';
}

const ERROR_MESSAGES: Record<string, string> = {
  HOUSEHOLD_NOT_FOUND: 'This household could not be found or you no longer have access.',
  HOUSEHOLD_MEMBER_NOT_FOUND: 'That household member no longer exists.',
  HOUSEHOLD_MEMBER_EXISTS: 'That person is already a member of this household.',
  HOUSEHOLD_MEMBER_NOT_ELIGIBLE:
    'Only active residents of this society can be added to a household.',
  LAST_HOUSEHOLD_OWNER_REQUIRED: 'A household must keep at least one owner.',
  SOCIETY_SUSPENDED: 'This society is suspended, so households cannot be managed right now.',
  SOCIETY_NOT_FOUND: 'This society could not be found or you no longer have access.',
  FORBIDDEN: 'You do not have permission to manage this household.',
  VALIDATION_ERROR: 'The change was rejected because some details were invalid.',
  NETWORK_ERROR: 'You appear to be offline. Reconnect and try again.',
};

export function householdErrorMessage(code: string | undefined): string {
  if (!code) {
    return 'The change could not be applied. Please try again.';
  }
  return ERROR_MESSAGES[code] ?? 'The change could not be applied. Please try again.';
}
