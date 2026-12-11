import type { QueryClient } from '@tanstack/react-query';
import type { ActiveSociety } from '@smartcook/contracts';

import { societyKeys } from './query-keys';

/**
 * Invalidates every query that depends on a society's current state. Keys are
 * namespaced by the authenticated user, so this can never touch another
 * account's cache.
 */
export function invalidateSocietyScoped(
  queryClient: QueryClient,
  userId: string,
  societyId: string,
): void {
  void queryClient.invalidateQueries({ queryKey: societyKeys.detail(userId, societyId) });
  void queryClient.invalidateQueries({ queryKey: societyKeys.active(userId) });
  void queryClient.invalidateQueries({ queryKey: societyKeys.list(userId) });
}

export function setActiveSociety(
  queryClient: QueryClient,
  userId: string,
  payload: ActiveSociety,
): void {
  queryClient.setQueryData(societyKeys.active(userId), payload);
}

/**
 * Drops all cached data for a society the user is no longer viewing. Called
 * when the active society changes so stale detail data from the previous
 * society cannot resurface.
 */
export function removeSocietyDetail(
  queryClient: QueryClient,
  userId: string,
  societyId: string,
): void {
  queryClient.removeQueries({ queryKey: societyKeys.detail(userId, societyId) });
}

/**
 * Applies the result of accepting an invitation. The newly joined society is
 * refreshed into the caller's list and the active-society query is invalidated
 * so the established selection flow (auto-select when there is a single
 * eligible society) decides what becomes active. An existing active society is
 * never silently replaced here.
 */
export function applyInvitationAcceptance(
  queryClient: QueryClient,
  userId: string,
  societyId: string,
): void {
  void queryClient.invalidateQueries({ queryKey: societyKeys.list(userId) });
  void queryClient.invalidateQueries({ queryKey: societyKeys.detail(userId, societyId) });
  void queryClient.invalidateQueries({ queryKey: societyKeys.active(userId) });
  void queryClient.invalidateQueries({ queryKey: ['auth-me'] });
}

/**
 * Applies the result of a successful active-society switch: writes the new
 * active payload, discards the previous society's detail cache, and refreshes
 * everything scoped to the newly active society.
 */
export function applyActiveSocietySwitch(
  queryClient: QueryClient,
  userId: string,
  payload: ActiveSociety,
  previousSocietyId: string | null,
): void {
  setActiveSociety(queryClient, userId, payload);

  const activeId = payload.activeSociety?.society.id ?? null;
  if (previousSocietyId && previousSocietyId !== activeId) {
    removeSocietyDetail(queryClient, userId, previousSocietyId);
  }

  if (activeId) {
    invalidateSocietyScoped(queryClient, userId, activeId);
  } else {
    void queryClient.invalidateQueries({ queryKey: societyKeys.all(userId) });
  }
}
