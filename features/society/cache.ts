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
