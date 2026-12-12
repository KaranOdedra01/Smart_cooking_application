import { Router } from 'express';

import type { AuthConfig } from '../auth/types';
import { createAuthenticate } from '../middleware/authenticate';
import {
  createResolveHouseholdContext,
  requireHouseholdCapability,
} from '../middleware/household-context';
import { createResolveSocietyContext } from '../middleware/society-context';
import { validateBody } from '../middleware/validate';
import { householdNotFoundError } from '../households/errors';
import {
  addHouseholdMember,
  archiveHousehold,
  createHousehold,
  getHouseholdDetail,
  listHouseholdMembers,
  listHouseholds,
  removeHouseholdMember,
  updateHousehold,
  updateHouseholdMember,
} from '../households/service';
import {
  addHouseholdMemberSchema,
  archiveHouseholdSchema,
  createHouseholdSchema,
  removeHouseholdMemberSchema,
  updateHouseholdMemberSchema,
  updateHouseholdSchema,
} from './household-schemas';

export interface HouseholdRouterDependencies {
  authConfig: AuthConfig;
}

function requireParam(value: string | string[] | undefined): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw householdNotFoundError();
  }
  return value;
}

/**
 * Household routes. Every route first resolves the society (active society +
 * active society membership) and then, for household-specific paths, resolves
 * the household scoped to that society. Authorization is enforced entirely on
 * the server; request bodies are validated and never mass-assigned.
 */
export function createHouseholdRouter({ authConfig }: HouseholdRouterDependencies): Router {
  const router = Router();
  const authenticate = createAuthenticate(authConfig);
  const resolveSociety = createResolveSocietyContext({ source: 'params' });
  const resolveHousehold = createResolveHouseholdContext();
  const read = requireHouseholdCapability('read');
  const manage = requireHouseholdCapability('manage');

  router.get('/:societyId/households', authenticate, resolveSociety, async (request, response) => {
    const households = await listHouseholds(request.society!);
    response.status(200).json({ households });
  });

  router.post(
    '/:societyId/households',
    authenticate,
    resolveSociety,
    validateBody(createHouseholdSchema),
    async (request, response) => {
      const household = await createHousehold(request.society!, request.body);
      response.status(201).json({ household });
    },
  );

  router.get(
    '/:societyId/households/:householdId',
    authenticate,
    resolveSociety,
    resolveHousehold,
    read,
    async (request, response) => {
      const household = await getHouseholdDetail(request.household!);
      response.status(200).json({ household });
    },
  );

  router.patch(
    '/:societyId/households/:householdId',
    authenticate,
    resolveSociety,
    resolveHousehold,
    manage,
    validateBody(updateHouseholdSchema),
    async (request, response) => {
      const household = await updateHousehold(request.household!, request.body);
      response.status(200).json({ household });
    },
  );

  router.post(
    '/:societyId/households/:householdId/archive',
    authenticate,
    resolveSociety,
    resolveHousehold,
    manage,
    validateBody(archiveHouseholdSchema),
    async (request, response) => {
      const household = await archiveHousehold(request.household!, request.body.reason);
      response.status(200).json({ household });
    },
  );

  router.get(
    '/:societyId/households/:householdId/members',
    authenticate,
    resolveSociety,
    resolveHousehold,
    read,
    async (request, response) => {
      const members = await listHouseholdMembers(request.household!);
      response.status(200).json({ members });
    },
  );

  router.post(
    '/:societyId/households/:householdId/members',
    authenticate,
    resolveSociety,
    resolveHousehold,
    manage,
    validateBody(addHouseholdMemberSchema),
    async (request, response) => {
      const member = await addHouseholdMember(request.household!, request.body);
      response.status(201).json({ member });
    },
  );

  router.patch(
    '/:societyId/households/:householdId/members/:membershipId',
    authenticate,
    resolveSociety,
    resolveHousehold,
    manage,
    validateBody(updateHouseholdMemberSchema),
    async (request, response) => {
      const member = await updateHouseholdMember(
        request.household!,
        requireParam(request.params.membershipId),
        request.body,
      );
      response.status(200).json({ member });
    },
  );

  router.delete(
    '/:societyId/households/:householdId/members/:membershipId',
    authenticate,
    resolveSociety,
    resolveHousehold,
    manage,
    validateBody(removeHouseholdMemberSchema),
    async (request, response) => {
      await removeHouseholdMember(
        request.household!,
        requireParam(request.params.membershipId),
        request.body.reason,
      );
      response.status(200).json({ success: true });
    },
  );

  return router;
}
