import type { InvitationStatus } from '@smartcook/contracts';

/**
 * Query keys are always namespaced by the authenticated user so two accounts
 * sharing a device can never read each other's cached data. Tokens are never
 * part of a key.
 */
export const societyKeys = {
  all: (userId: string) => ['societies', userId] as const,
  list: (userId: string) => [...societyKeys.all(userId), 'list'] as const,
  active: (userId: string) => [...societyKeys.all(userId), 'active'] as const,
  detail: (userId: string, societyId: string) =>
    [...societyKeys.all(userId), 'detail', societyId] as const,
  memberships: (userId: string, societyId: string) =>
    [...societyKeys.detail(userId, societyId), 'memberships'] as const,
  invitations: (userId: string, societyId: string, status?: InvitationStatus) =>
    [...societyKeys.detail(userId, societyId), 'invitations', status ?? 'all'] as const,
};
