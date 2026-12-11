import type { MembershipStatus, Role, SocietyMembership } from '@smartcook/contracts';

export function canManageMemberships(role: Role | null | undefined): boolean {
  return role === 'admin';
}

export function isSelf(actorUserId: string | null, target: SocietyMembership): boolean {
  return actorUserId !== null && target.userId === actorUserId;
}

export interface MemberActions {
  canChangeRole: boolean;
  canSuspend: boolean;
  canReactivate: boolean;
  canRemove: boolean;
}

/**
 * Derives which administrative actions to show for a member. This is UI
 * affordance only: the server independently enforces role gates, self-change
 * restrictions and last-active-admin protection.
 */
export function memberActions(
  target: SocietyMembership,
  actorUserId: string | null,
  actorRole: Role | null | undefined,
): MemberActions {
  if (!canManageMemberships(actorRole) || isSelf(actorUserId, target)) {
    return { canChangeRole: false, canSuspend: false, canReactivate: false, canRemove: false };
  }

  const active = target.status === 'active';
  return {
    canChangeRole: target.status !== 'removed',
    canSuspend: active,
    canReactivate: target.status === 'suspended',
    canRemove: target.status !== 'removed',
  };
}

export function nextRoleOptions(current: Role): Role[] {
  return (['resident', 'cook', 'admin'] as const).filter((role) => role !== current);
}

export function statusLabel(status: MembershipStatus): string {
  if (status === 'active') return 'Active';
  if (status === 'pending') return 'Pending';
  if (status === 'suspended') return 'Suspended';
  return 'Removed';
}

const ERROR_MESSAGES: Record<string, string> = {
  SELF_ROLE_CHANGE_FORBIDDEN: 'You cannot change your own role or membership status.',
  LAST_ADMIN_REQUIRED: 'A society must keep at least one active administrator.',
  MEMBERSHIP_NOT_ACTIVE: 'That membership is not active in this society.',
  MEMBERSHIP_NOT_FOUND: 'That membership no longer exists.',
  SOCIETY_SUSPENDED: 'This society is suspended, so memberships cannot be managed right now.',
  SOCIETY_NOT_FOUND: 'This society could not be found or you no longer have access.',
  SOCIETY_ARCHIVED: 'This society has been archived.',
  FORBIDDEN: 'You do not have permission to manage memberships in this society.',
  VALIDATION_ERROR: 'The change was rejected because some details were invalid.',
  NETWORK_ERROR: 'You appear to be offline. Reconnect and try again.',
};

export function membershipErrorMessage(code: string | undefined): string {
  if (!code) {
    return 'The change could not be applied. Please try again.';
  }
  return ERROR_MESSAGES[code] ?? 'The change could not be applied. Please try again.';
}
