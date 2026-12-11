import { Types } from 'mongoose';
import type { RequestHandler } from 'express';

import { accountUnavailableError, unauthorizedError, forbiddenError } from '../auth/errors';
import { verifyAccessToken } from '../auth/tokens';
import type { AccessTokenClaims, AuthConfig } from '../auth/types';
import { Session, SocietyMembership, User, type MembershipRole } from '../models';
import { HttpError } from '../lib/http-error';
import { societyHeaderRequiredError, societyNotFoundError } from '../auth/errors';

function readBearerToken(header: string | undefined): string | null {
  if (!header) {
    return null;
  }
  const [scheme, token, ...rest] = header.trim().split(/\s+/);
  if (scheme?.toLowerCase() !== 'bearer' || !token || rest.length > 0) {
    return null;
  }
  return token;
}

function isUsableClaim(claims: AccessTokenClaims): boolean {
  return Types.ObjectId.isValid(claims.sub) && Types.ObjectId.isValid(claims.sid);
}

export function createAuthenticate(config: AuthConfig): RequestHandler {
  return async (request, _response, next) => {
    try {
      const token = readBearerToken(request.header('authorization'));
      if (!token) {
        throw unauthorizedError();
      }

      const verification = verifyAccessToken(token, config);
      if (!verification.ok) {
        if (verification.reason === 'expired') {
          throw new HttpError(401, 'ACCESS_TOKEN_EXPIRED', 'The access token has expired');
        }
        throw unauthorizedError('The access token is invalid');
      }

      const { claims } = verification;
      if (!isUsableClaim(claims)) {
        throw unauthorizedError('The access token is invalid');
      }

      const [user, session] = await Promise.all([
        User.findById(claims.sub),
        Session.findOne({ _id: claims.sid, userId: claims.sub }),
      ]);

      const now = config.now?.() ?? new Date();

      if (!session || session.revokedAt || session.expiresAt.getTime() <= now.getTime()) {
        throw unauthorizedError('The session is no longer valid');
      }

      if (!user) {
        throw unauthorizedError('The account is not available');
      }

      if (user.status !== 'active') {
        throw accountUnavailableError();
      }

      request.auth = {
        userId: String(user._id),
        sessionId: String(session._id),
        tokenId: claims.jti,
      };

      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Society-scoped role guard. The client supplies X-Society-Id, which is only
 * trusted after an active membership is found for the authenticated user.
 * There is no global admin bypass.
 */
export function requireSocietyRole(...allowedRoles: MembershipRole[]): RequestHandler {
  return async (request, _response, next) => {
    try {
      if (!request.auth) {
        throw unauthorizedError();
      }

      const societyId = request.header('x-society-id');
      if (!societyId || !Types.ObjectId.isValid(societyId)) {
        throw societyHeaderRequiredError();
      }

      const membership = await SocietyMembership.findOne({
        userId: request.auth.userId,
        societyId,
        status: 'active',
      });

      if (!membership) {
        throw societyNotFoundError();
      }

      request.auth.society = {
        societyId: String(membership.societyId),
        role: membership.role,
        membershipId: String(membership._id),
      };

      if (allowedRoles.length > 0 && !allowedRoles.includes(membership.role)) {
        throw forbiddenError();
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requireRole(...allowedRoles: MembershipRole[]): RequestHandler {
  return requireSocietyRole(...allowedRoles);
}
