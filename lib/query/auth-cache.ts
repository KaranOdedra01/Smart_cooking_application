import type { AuthStatus } from '../auth/store';

/**
 * The cache is scoped to a single authenticated identity. Switching to another
 * user, signing out, or losing a session all change the scope, which invalidates
 * every cached query for the previous identity.
 */
export function authCacheScope(status: AuthStatus, userId: string | null): string {
  return status === 'authenticated' && userId ? `user:${userId}` : 'anonymous';
}

export interface CacheScopeTracker {
  update(next: string): boolean;
  current(): string | null;
}

/**
 * Pure scope tracker so the reset decision can be unit tested without React.
 * `update` returns true when the scope changed after a previous scope was
 * established, signalling that the query cache must be cleared.
 */
export function createCacheScopeTracker(): CacheScopeTracker {
  let scope: string | null = null;
  return {
    update(next: string) {
      const shouldClear = scope !== null && scope !== next;
      scope = next;
      return shouldClear;
    },
    current() {
      return scope;
    },
  };
}
