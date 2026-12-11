import { Router } from 'express';
import type { RequestHandler } from 'express';

import type { AuthConfig } from '../auth/types';
import { createAuthenticate } from '../middleware/authenticate';
import { validateBody } from '../middleware/validate';
import {
  createResolveSocietyContext,
  requireBootstrapToken,
  requireSocietyRole,
} from '../middleware/society-context';
import type { SocietyConfig } from '../societies/types';
import {
  acceptInvitation,
  bootstrapSociety,
  getActiveSociety,
  getSocietyDetail,
  inviteMember,
  listInvitations,
  listMemberships,
  listUserSocieties,
  removeMembership,
  revokeInvitation,
  selectActiveSociety,
  updateMembership,
} from '../societies/service';
import { societyNotFoundError } from '../societies/errors';
import { getMe } from '../auth/service';
import { normalizeEmail } from '../auth/normalize';
import { HttpError } from '../lib/http-error';

function requireParam(value: string | string[] | undefined): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw societyNotFoundError();
  }
  return value;
}
import {
  acceptInvitationSchema,
  bootstrapSchema,
  inviteMemberSchema,
  listInvitationsQuerySchema,
  removeMembershipSchema,
  selectActiveSocietySchema,
  updateMembershipSchema,
} from './society-schemas';

export interface SocietyRouterDependencies {
  authConfig: AuthConfig;
  societyConfig: SocietyConfig;
  rateLimits: {
    invite: RequestHandler;
  };
  exposeDevelopmentTokens: boolean;
}

export function createSocietyRouter({
  authConfig,
  societyConfig,
  rateLimits,
  exposeDevelopmentTokens,
}: SocietyRouterDependencies): Router {
  const router = Router();
  const authenticate = createAuthenticate(authConfig);
  const resolveFromParams = createResolveSocietyContext({ source: 'params' });

  // Public, token-guarded, one-time bootstrap. Registered before parameterised
  // /:societyId routes so the literal path is never shadowed.
  router.post(
    '/bootstrap',
    requireBootstrapToken(societyConfig.bootstrapToken),
    validateBody(bootstrapSchema),
    async (request, response) => {
      const result = await bootstrapSociety(
        request.body.society,
        request.body.admin,
        societyConfig,
      );
      response.status(201).json(result);
    },
  );

  router.get('/active', authenticate, async (request, response) => {
    const activeSociety = await getActiveSociety(request.auth!.userId);
    response.status(200).json({ activeSociety });
  });

  router.post(
    '/active',
    authenticate,
    validateBody(selectActiveSocietySchema),
    async (request, response) => {
      const access = await selectActiveSociety(request.auth!.userId, request.body.societyId);
      response.status(200).json({ activeSociety: access });
    },
  );

  router.get('/', authenticate, async (request, response) => {
    const societies = await listUserSocieties(request.auth!.userId);
    response.status(200).json({ societies });
  });

  // Accept invitation. The :societyId is validated against the authenticated
  // user's email-bound invitation; it is not trusted on its own.
  router.post(
    '/:societyId/invitations/:invitationId/accept',
    authenticate,
    validateBody(acceptInvitationSchema),
    async (request, response) => {
      const user = await getMe(request.auth!.userId);
      const access = await acceptInvitation(
        { id: user.user.id, normalizedEmail: normalizeEmail(user.user.email) },
        requireParam(request.params.societyId),
        requireParam(request.params.invitationId),
        request.body.token,
        societyConfig,
      );
      response.status(200).json({ activeSociety: access });
    },
  );

  router.get('/:societyId', authenticate, resolveFromParams, async (request, response) => {
    const access = await getSocietyDetail(request.society!);
    response.status(200).json({ society: access.society, membership: access.membership });
  });

  router.get(
    '/:societyId/memberships',
    authenticate,
    resolveFromParams,
    requireSocietyRole('admin'),
    async (request, response) => {
      const memberships = await listMemberships(request.society!);
      response.status(200).json({ memberships });
    },
  );

  router.get(
    '/:societyId/invitations',
    authenticate,
    resolveFromParams,
    requireSocietyRole('admin'),
    async (request, response) => {
      const parsed = listInvitationsQuerySchema.safeParse(request.query);
      if (!parsed.success) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'Query parameters are invalid', {
          issues: parsed.error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
            code: issue.code,
          })),
        });
      }
      const invitations = await listInvitations(request.society!, { status: parsed.data.status });
      response.status(200).json({ invitations });
    },
  );

  router.post(
    '/:societyId/invitations',
    authenticate,
    resolveFromParams,
    requireSocietyRole('admin'),
    rateLimits.invite,
    validateBody(inviteMemberSchema),
    async (request, response) => {
      const invitation = await inviteMember(request.society!, request.body, societyConfig, {
        exposeDevelopmentToken: exposeDevelopmentTokens,
      });
      response.status(201).json({ invitation });
    },
  );

  router.post(
    '/:societyId/invitations/:invitationId/revoke',
    authenticate,
    resolveFromParams,
    requireSocietyRole('admin'),
    async (request, response) => {
      await revokeInvitation(
        request.society!,
        requireParam(request.params.invitationId),
        undefined,
        societyConfig,
      );
      response.status(200).json({ success: true });
    },
  );

  router.patch(
    '/:societyId/memberships/:membershipId',
    authenticate,
    resolveFromParams,
    requireSocietyRole('admin'),
    validateBody(updateMembershipSchema),
    async (request, response) => {
      const membership = await updateMembership(
        request.society!,
        requireParam(request.params.membershipId),
        request.body,
        societyConfig,
      );
      response.status(200).json({ membership });
    },
  );

  router.delete(
    '/:societyId/memberships/:membershipId',
    authenticate,
    resolveFromParams,
    requireSocietyRole('admin'),
    validateBody(removeMembershipSchema),
    async (request, response) => {
      const membershipId = requireParam(request.params.membershipId);
      await removeMembership(request.society!, membershipId, societyConfig, request.body.reason);
      response.status(200).json({ success: true });
    },
  );

  return router;
}
