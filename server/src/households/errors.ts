import { HttpError } from '../lib/http-error';

export const HOUSEHOLD_ERROR_CODES = {
  householdNotFound: 'HOUSEHOLD_NOT_FOUND',
  householdMemberNotFound: 'HOUSEHOLD_MEMBER_NOT_FOUND',
  householdMemberExists: 'HOUSEHOLD_MEMBER_EXISTS',
  householdMemberNotEligible: 'HOUSEHOLD_MEMBER_NOT_ELIGIBLE',
  lastOwner: 'LAST_HOUSEHOLD_OWNER_REQUIRED',
} as const;

/**
 * Foreign, archived, or otherwise inaccessible households all return 404 with
 * the same code so household IDs cannot be enumerated across societies.
 */
export function householdNotFoundError(): HttpError {
  return new HttpError(404, HOUSEHOLD_ERROR_CODES.householdNotFound, 'Household not found');
}

export function householdMemberNotFoundError(): HttpError {
  return new HttpError(
    404,
    HOUSEHOLD_ERROR_CODES.householdMemberNotFound,
    'Household member not found',
  );
}

export function householdMemberExistsError(): HttpError {
  return new HttpError(
    409,
    HOUSEHOLD_ERROR_CODES.householdMemberExists,
    'This person is already a member of the household',
  );
}

export function householdMemberNotEligibleError(): HttpError {
  return new HttpError(
    404,
    HOUSEHOLD_ERROR_CODES.householdMemberNotEligible,
    'No eligible active society resident was found for that email',
  );
}

export function lastHouseholdOwnerError(): HttpError {
  return new HttpError(
    409,
    HOUSEHOLD_ERROR_CODES.lastOwner,
    'A household must retain at least one active owner',
  );
}
