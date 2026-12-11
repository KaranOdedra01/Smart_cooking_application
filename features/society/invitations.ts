import type { Invitation, InvitationStatus, Role } from '@smartcook/contracts';

import type { BadgeTone } from '@/components/ui';

/**
 * Pure helpers for the invitation management UI. They mirror, but never
 * replace, the server's authorization rules: the server remains authoritative
 * about who may invite whom and which roles are allowed.
 */
export function canManageInvitations(role: Role | null | undefined): boolean {
  return role === 'admin';
}

/**
 * Roles an administrator may offer when inviting. Resident and cook are always
 * available. Admin invitations are only offered because the server contract
 * explicitly permits an administrator to invite another administrator
 * (`inviteMember` only rejects admin invitations from non-admin actors).
 */
export function invitationRoleOptions(actorRole: Role | null | undefined): Role[] {
  if (actorRole === 'admin') {
    return ['resident', 'cook', 'admin'];
  }
  return ['resident', 'cook'];
}

export function invitationStatusLabel(status: InvitationStatus): string {
  switch (status) {
    case 'accepted':
      return 'Accepted';
    case 'revoked':
      return 'Revoked';
    case 'expired':
      return 'Expired';
    default:
      return 'Pending';
  }
}

export function invitationStatusTone(status: InvitationStatus): BadgeTone {
  switch (status) {
    case 'accepted':
      return 'success';
    case 'revoked':
      return 'neutral';
    case 'expired':
      return 'danger';
    default:
      return 'warning';
  }
}

export function canRevokeInvitation(invitation: Pick<Invitation, 'status'>): boolean {
  return invitation.status === 'pending';
}

/**
 * A development token is only ever shown when the server actually returned one
 * and the app is not running in production. Never assume the token is present.
 */
export function shouldShowDevelopmentToken(
  invitation: Pick<Invitation, 'developmentToken'>,
  env: { isProduction: boolean },
): boolean {
  if (env.isProduction) {
    return false;
  }
  return typeof invitation.developmentToken === 'string' && invitation.developmentToken.length > 0;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function plural(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? '' : 's'}`;
}

/** Human-readable expiry relative to `now`. */
export function formatExpiry(expiresAt: string, now: number = Date.now()): string {
  const target = new Date(expiresAt).getTime();
  if (Number.isNaN(target)) {
    return 'Expiry unknown';
  }
  const diff = target - now;
  if (diff <= 0) {
    return 'Expired';
  }
  if (diff >= DAY) {
    return `Expires in ${plural(Math.floor(diff / DAY), 'day')}`;
  }
  if (diff >= HOUR) {
    return `Expires in ${plural(Math.floor(diff / HOUR), 'hour')}`;
  }
  return `Expires in ${plural(Math.max(1, Math.floor(diff / MINUTE)), 'minute')}`;
}

export function isProductionBuild(): boolean {
  return process.env.NODE_ENV === 'production';
}

const INVITATION_ERROR_MESSAGES: Record<string, string> = {
  INVITATION_NOT_FOUND: 'This invitation link is invalid or no longer exists.',
  INVITATION_EXPIRED: 'This invitation has expired. Ask a society admin for a new one.',
  INVITATION_REVOKED: 'This invitation was revoked by a society admin.',
  INVITATION_ALREADY_USED: 'This invitation has already been accepted.',
  INVITATION_EMAIL_MISMATCH:
    'This invitation was issued to a different email address. Sign in with the invited email and try again.',
  INVITATION_ROLE_FORBIDDEN: 'You are not allowed to issue an invitation for that role.',
  INVITATION_PENDING: 'An active invitation already exists for this email address.',
  MEMBERSHIP_EXISTS: 'You are already a member of this society.',
  SOCIETY_NOT_FOUND: 'This society could not be found or is no longer available.',
  SOCIETY_ARCHIVED: 'This society has been archived.',
  SOCIETY_SUSPENDED: 'This society is currently suspended.',
  FORBIDDEN: 'You do not have permission to do that.',
  VALIDATION_ERROR: 'Some details were invalid. Check the email address and role.',
  NETWORK_ERROR: 'You appear to be offline. Reconnect and try again.',
  UNAUTHENTICATED: 'Sign in to accept this invitation.',
  RATE_LIMITED: 'Too many attempts. Please wait a moment and try again.',
};

export function invitationErrorMessage(code: string | undefined): string {
  if (!code) {
    return 'The invitation could not be processed. Please try again.';
  }
  return (
    INVITATION_ERROR_MESSAGES[code] ?? 'The invitation could not be processed. Please try again.'
  );
}
