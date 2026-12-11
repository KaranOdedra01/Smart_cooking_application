import { HttpError } from '../lib/http-error';

export const AUTH_ERROR_CODES = {
  emailTaken: 'EMAIL_TAKEN',
  invalidCredentials: 'INVALID_CREDENTIALS',
  accountUnavailable: 'ACCOUNT_UNAVAILABLE',
  invalidRefreshToken: 'INVALID_REFRESH_TOKEN',
  refreshTokenExpired: 'REFRESH_TOKEN_EXPIRED',
  refreshTokenReused: 'REFRESH_TOKEN_REUSED',
  unauthorized: 'UNAUTHORIZED',
  accessTokenExpired: 'ACCESS_TOKEN_EXPIRED',
  forbidden: 'FORBIDDEN',
  societyNotFound: 'SOCIETY_NOT_FOUND',
  societyHeaderRequired: 'SOCIETY_HEADER_REQUIRED',
} as const;

export function emailTakenError(): HttpError {
  return new HttpError(
    409,
    AUTH_ERROR_CODES.emailTaken,
    'An account with this email already exists',
  );
}

export function invalidCredentialsError(): HttpError {
  return new HttpError(401, AUTH_ERROR_CODES.invalidCredentials, 'Email or password is incorrect');
}

export function accountUnavailableError(): HttpError {
  return new HttpError(
    403,
    AUTH_ERROR_CODES.accountUnavailable,
    'This account is not available for sign in',
  );
}

export function invalidRefreshTokenError(): HttpError {
  return new HttpError(
    401,
    AUTH_ERROR_CODES.invalidRefreshToken,
    'The refresh token is invalid or has expired',
  );
}

export function refreshTokenExpiredError(): HttpError {
  return new HttpError(
    401,
    AUTH_ERROR_CODES.refreshTokenExpired,
    'The refresh token is invalid or has expired',
  );
}

export function refreshTokenReusedError(): HttpError {
  return new HttpError(
    401,
    AUTH_ERROR_CODES.refreshTokenReused,
    'The session is no longer valid. Please sign in again',
  );
}

export function unauthorizedError(message = 'Authentication is required'): HttpError {
  return new HttpError(401, AUTH_ERROR_CODES.unauthorized, message);
}

export function accessTokenExpiredError(): HttpError {
  return new HttpError(401, AUTH_ERROR_CODES.accessTokenExpired, 'The access token has expired');
}

export function forbiddenError(): HttpError {
  return new HttpError(
    403,
    AUTH_ERROR_CODES.forbidden,
    'You do not have permission for this action',
  );
}

export function societyNotFoundError(): HttpError {
  return new HttpError(404, AUTH_ERROR_CODES.societyNotFound, 'Society not found');
}

export function societyHeaderRequiredError(): HttpError {
  return new HttpError(
    400,
    AUTH_ERROR_CODES.societyHeaderRequired,
    'A valid X-Society-Id header is required',
  );
}
