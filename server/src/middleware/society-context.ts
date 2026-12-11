import { timingSafeEqual } from 'node:crypto';

import { Types } from 'mongoose';
import type { RequestHandler } from 'express';

import { forbiddenError, societyHeaderRequiredError, unauthorizedError } from '../auth/errors';
import { Society, SocietyMembership, type MembershipRole } from '../models';
import type { SocietyContext } from '../societies/types';
import {
  bootstrapDisabledError,
  bootstrapInvalidTokenError,
  membershipNotActiveError,
  societyArchivedError,
  societyNotFoundError,
  societySuspendedError,
} from '../societies/errors';

function isObjectId(value: string | undefined): value is string {
  return typeof value === 'string' && Types.ObjectId.isValid(value);
}

/**
 * Authenticate must run first. Resolves the society either from the
 * `:societyId` route param or the `X-Society-Id` header, then enforces active
 * society status and an active membership before attaching a trusted context.
 *
 * Foreign or inaccessible societies return 404 so IDs cannot be enumerated;
 * role failures inside an accessible society return 403.
 */
export function createResolveSocietyContext(options?: {
  source?: 'params' | 'header';
}): RequestHandler {
  const source = options?.source ?? 'params';
  return async (request, _response, next) => {
    try {
      if (!request.auth) {
        throw unauthorizedError();
      }

      const rawId =
        source === 'params'
          ? (request.params.societyId as string | undefined)
          : request.header('x-society-id');

      if (source === 'header' && !rawId) {
        throw societyHeaderRequiredError();
      }
      if (!isObjectId(rawId)) {
        throw societyNotFoundError();
      }

      const society = await Society.findById(rawId).lean();
      if (!society) {
        throw societyNotFoundError();
      }
      if (society.status === 'archived') {
        throw societyArchivedError();
      }

      const membership = await SocietyMembership.findOne({
        userId: request.auth.userId,
        societyId: rawId,
      }).lean();

      if (!membership) {
        throw societyNotFoundError();
      }

      if (society.status === 'suspended') {
        throw societySuspendedError();
      }

      if (membership.status !== 'active') {
        throw membershipNotActiveError(membership.status);
      }

      const context: SocietyContext = {
        userId: request.auth.userId,
        societyId: String(society._id),
        societyName: society.name,
        membershipId: String(membership._id),
        role: membership.role,
      };
      request.auth.society = {
        societyId: context.societyId,
        role: membership.role,
        membershipId: context.membershipId,
      };
      request.society = context;
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requireSocietyRole(...allowedRoles: MembershipRole[]): RequestHandler {
  return (request, _response, next) => {
    if (!request.society) {
      next(societyNotFoundError());
      return;
    }
    if (allowedRoles.length > 0 && !allowedRoles.includes(request.society.role)) {
      next(forbiddenError());
      return;
    }
    next();
  };
}

const BOOTSTRAP_HEADER = 'x-bootstrap-token';

/**
 * Guards the one-time bootstrap endpoint. When no token is configured the
 * endpoint behaves as if it does not exist. Comparison is constant-time.
 */
export function requireBootstrapToken(expectedToken: string | null | undefined): RequestHandler {
  return (request, _response, next) => {
    if (!expectedToken) {
      next(bootstrapDisabledError());
      return;
    }

    const provided = request.header(BOOTSTRAP_HEADER);
    if (!provided) {
      next(bootstrapInvalidTokenError());
      return;
    }

    const expected = Buffer.from(expectedToken);
    const actual = Buffer.from(provided);
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
      next(bootstrapInvalidTokenError());
      return;
    }

    next();
  };
}

export { BOOTSTRAP_HEADER };
