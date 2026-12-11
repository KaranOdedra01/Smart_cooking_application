import { HttpError } from '../lib/http-error';

export const SOCIETY_ERROR_CODES = {
  societyNotFound: 'SOCIETY_NOT_FOUND',
  societySuspended: 'SOCIETY_SUSPENDED',
  societyArchived: 'SOCIETY_ARCHIVED',
  membershipNotFound: 'MEMBERSHIP_NOT_FOUND',
  membershipNotActive: 'MEMBERSHIP_NOT_ACTIVE',
  membershipExists: 'MEMBERSHIP_EXISTS',
  lastAdmin: 'LAST_ADMIN_REQUIRED',
  invitationNotFound: 'INVITATION_NOT_FOUND',
  invitationExpired: 'INVITATION_EXPIRED',
  invitationAlreadyUsed: 'INVITATION_ALREADY_USED',
  invitationRevoked: 'INVITATION_REVOKED',
  invitationEmailMismatch: 'INVITATION_EMAIL_MISMATCH',
  invitationRoleForbidden: 'INVITATION_ROLE_FORBIDDEN',
  selfRoleChange: 'SELF_ROLE_CHANGE_FORBIDDEN',
  bootstrapDisabled: 'BOOTSTRAP_DISABLED',
  bootstrapCompleted: 'BOOTSTRAP_COMPLETED',
  bootstrapInvalidToken: 'BOOTSTRAP_TOKEN_INVALID',
  provisioningKeyInvalid: 'PROVISIONING_KEY_INVALID',
} as const;

export function societyNotFoundError(): HttpError {
  return new HttpError(404, SOCIETY_ERROR_CODES.societyNotFound, 'Society not found');
}

export function societySuspendedError(): HttpError {
  return new HttpError(403, SOCIETY_ERROR_CODES.societySuspended, 'This society is suspended');
}

export function societyArchivedError(): HttpError {
  return new HttpError(404, SOCIETY_ERROR_CODES.societyArchived, 'Society not found');
}

export function membershipNotFoundError(): HttpError {
  return new HttpError(404, SOCIETY_ERROR_CODES.membershipNotFound, 'Membership not found');
}

export function membershipNotActiveError(status: string): HttpError {
  return new HttpError(
    403,
    SOCIETY_ERROR_CODES.membershipNotActive,
    `Your membership in this society is ${status}`,
  );
}

export function membershipExistsError(): HttpError {
  return new HttpError(
    409,
    SOCIETY_ERROR_CODES.membershipExists,
    'A membership already exists for this user',
  );
}

export function lastAdminError(): HttpError {
  return new HttpError(
    409,
    SOCIETY_ERROR_CODES.lastAdmin,
    'A society must retain at least one active administrator',
  );
}

export function invitationNotFoundError(): HttpError {
  return new HttpError(404, SOCIETY_ERROR_CODES.invitationNotFound, 'Invitation not found');
}

export function invitationExpiredError(): HttpError {
  return new HttpError(410, SOCIETY_ERROR_CODES.invitationExpired, 'This invitation has expired');
}

export function invitationAlreadyUsedError(): HttpError {
  return new HttpError(
    409,
    SOCIETY_ERROR_CODES.invitationAlreadyUsed,
    'This invitation has already been accepted',
  );
}

export function invitationRevokedError(): HttpError {
  return new HttpError(410, SOCIETY_ERROR_CODES.invitationRevoked, 'This invitation was revoked');
}

export function invitationEmailMismatchError(): HttpError {
  return new HttpError(
    403,
    SOCIETY_ERROR_CODES.invitationEmailMismatch,
    'This invitation was issued to a different email address',
  );
}

export function invitationRoleForbiddenError(): HttpError {
  return new HttpError(
    403,
    SOCIETY_ERROR_CODES.invitationRoleForbidden,
    'You are not allowed to issue an invitation for that role',
  );
}

export function selfRoleChangeError(): HttpError {
  return new HttpError(
    403,
    SOCIETY_ERROR_CODES.selfRoleChange,
    'You cannot change your own membership role or status',
  );
}

export function bootstrapDisabledError(): HttpError {
  return new HttpError(
    404,
    SOCIETY_ERROR_CODES.bootstrapDisabled,
    'Society bootstrap is not enabled',
  );
}

export function bootstrapCompletedError(): HttpError {
  return new HttpError(
    409,
    SOCIETY_ERROR_CODES.bootstrapCompleted,
    'Initial society bootstrap has already been completed',
  );
}

export function bootstrapInvalidTokenError(): HttpError {
  return new HttpError(
    403,
    SOCIETY_ERROR_CODES.bootstrapInvalidToken,
    'The bootstrap token is invalid',
  );
}
