import { Types } from 'mongoose';
import type { RequestHandler } from 'express';

import { forbiddenError } from '../auth/errors';
import { Household, HouseholdMember } from '../models';
import { societyNotFoundError } from '../societies/errors';
import { householdNotFoundError } from '../households/errors';
import type { HouseholdContext } from '../households/types';

export type HouseholdCapability = 'read' | 'manage';

function isObjectId(value: string | string[] | undefined): value is string {
  return typeof value === 'string' && Types.ObjectId.isValid(value);
}

/**
 * Resolves the household from `:householdId`, always scoped by the already
 * resolved `request.society`. A household that belongs to another society, is
 * archived, or that the caller cannot access returns 404 so household IDs are
 * never enumerable. Society administrators receive oversight access; otherwise
 * the caller must hold an active household membership.
 *
 * Must run after `createResolveSocietyContext`, which guarantees an active
 * society and an active society membership.
 */
export function createResolveHouseholdContext(): RequestHandler {
  return async (request, _response, next) => {
    try {
      const society = request.society;
      if (!society) {
        throw societyNotFoundError();
      }

      const householdId = request.params.householdId;
      if (!isObjectId(householdId)) {
        throw householdNotFoundError();
      }

      const household = await Household.findOne({
        _id: householdId,
        societyId: society.societyId,
      }).lean();
      if (!household || household.status !== 'active') {
        throw householdNotFoundError();
      }

      const isSocietyAdmin = society.role === 'admin';
      let householdRole: HouseholdContext['householdRole'] = null;

      if (!isSocietyAdmin) {
        const membership = await HouseholdMember.findOne({
          householdId,
          societyId: society.societyId,
          userId: society.userId,
          status: 'active',
        }).lean();
        if (!membership) {
          throw householdNotFoundError();
        }
        householdRole = membership.role;
      }

      const context: HouseholdContext = {
        userId: society.userId,
        societyId: society.societyId,
        membershipId: society.membershipId,
        societyRole: society.role,
        householdId,
        householdRole,
        isSocietyAdmin,
      };
      request.household = context;
      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Capability gate for resolved household contexts. `read` is satisfied by any
 * resolvable context (society admin, household owner, or household member).
 * `manage` additionally requires an owner or a society administrator.
 */
export function requireHouseholdCapability(capability: HouseholdCapability): RequestHandler {
  return (request, _response, next) => {
    const context = request.household;
    if (!context) {
      next(householdNotFoundError());
      return;
    }

    if (capability === 'read') {
      next();
      return;
    }

    if (context.isSocietyAdmin || context.householdRole === 'owner') {
      next();
      return;
    }

    next(forbiddenError());
  };
}
