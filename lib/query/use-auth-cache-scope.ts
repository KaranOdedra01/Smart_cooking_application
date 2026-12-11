import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { useAuthStore } from '../auth/store';
import { authCacheScope, createCacheScopeTracker } from './auth-cache';

/**
 * Clears the React Query cache whenever the authenticated identity changes
 * (logout, session loss, or account switch) so cached data from one user can
 * never be shown to another.
 */
export function useAuthCacheScope(): void {
  const queryClient = useQueryClient();
  const status = useAuthStore((state) => state.status);
  const userId = useAuthStore((state) =>
    state.status === 'authenticated' ? (state.user?.id ?? null) : null,
  );
  const tracker = useRef(createCacheScopeTracker());
  const scope = authCacheScope(status, userId);

  useEffect(() => {
    if (tracker.current.update(scope)) {
      queryClient.clear();
    }
  }, [scope, queryClient]);
}
