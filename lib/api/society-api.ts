import {
  API_PREFIX,
  SOCIETY_ROUTES,
  type ActiveSociety,
  type Invitation,
  type InvitationListPayload,
  type InvitationStatus,
  type MembershipStatus,
  type Role,
  type SocietyAccess,
  type SocietyListPayload,
  type SocietyMembership,
} from '@smartcook/contracts';

import { authedRequest } from './authed-request';

/**
 * Contract route builders are absolute (`/api/v1/...`) while the configured API
 * base URL already includes the version prefix. Strip it so a single prefix is
 * applied when the request is built.
 */
export function stripApiPrefix(path: string): string {
  if (path === API_PREFIX) {
    return '/';
  }
  if (path.startsWith(`${API_PREFIX}/`)) {
    return path.slice(API_PREFIX.length);
  }
  return path;
}

function route(path: string): string {
  return stripApiPrefix(path);
}

export function listSocieties(): Promise<SocietyListPayload> {
  return authedRequest<SocietyListPayload>({
    method: 'GET',
    path: route(SOCIETY_ROUTES.list),
  });
}

export function getActiveSociety(): Promise<ActiveSociety> {
  return authedRequest<ActiveSociety>({
    method: 'GET',
    path: route(SOCIETY_ROUTES.active),
  });
}

export function selectActiveSociety(societyId: string): Promise<ActiveSociety> {
  return authedRequest<ActiveSociety>({
    method: 'POST',
    path: route(SOCIETY_ROUTES.active),
    body: { societyId },
  });
}

export function getSociety(societyId: string): Promise<SocietyAccess> {
  return authedRequest<SocietyAccess>({
    method: 'GET',
    path: route(SOCIETY_ROUTES.detail(societyId)),
  });
}

export function listMemberships(societyId: string): Promise<{ memberships: SocietyMembership[] }> {
  return authedRequest<{ memberships: SocietyMembership[] }>({
    method: 'GET',
    path: route(SOCIETY_ROUTES.memberships(societyId)),
  });
}

export function listInvitations(
  societyId: string,
  status?: InvitationStatus,
): Promise<InvitationListPayload> {
  const base = route(SOCIETY_ROUTES.invitations(societyId));
  const path = status ? `${base}?status=${encodeURIComponent(status)}` : base;
  return authedRequest<InvitationListPayload>({ method: 'GET', path });
}

export function createInvitation(
  societyId: string,
  input: { email: string; intendedRole: Role; reason?: string },
): Promise<{ invitation: Invitation }> {
  return authedRequest<{ invitation: Invitation }>({
    method: 'POST',
    path: route(SOCIETY_ROUTES.invitations(societyId)),
    body: input,
  });
}

export function revokeInvitation(
  societyId: string,
  invitationId: string,
): Promise<{ success: true }> {
  return authedRequest<{ success: true }>({
    method: 'POST',
    path: route(SOCIETY_ROUTES.revokeInvitation(societyId, invitationId)),
  });
}

export function updateMembership(
  societyId: string,
  membershipId: string,
  input: { role?: Role; status?: MembershipStatus; reason?: string },
): Promise<{ membership: SocietyMembership }> {
  return authedRequest<{ membership: SocietyMembership }>({
    method: 'PATCH',
    path: route(SOCIETY_ROUTES.membership(societyId, membershipId)),
    body: input,
  });
}

export function removeMembership(
  societyId: string,
  membershipId: string,
  input?: { reason?: string },
): Promise<{ success: true }> {
  return authedRequest<{ success: true }>({
    method: 'DELETE',
    path: route(SOCIETY_ROUTES.membership(societyId, membershipId)),
    body: input,
  });
}

export function acceptInvitation(
  societyId: string,
  invitationId: string,
  token: string,
): Promise<ActiveSociety> {
  return authedRequest<ActiveSociety>({
    method: 'POST',
    path: route(SOCIETY_ROUTES.acceptInvitation(societyId, invitationId)),
    body: { token },
  });
}
