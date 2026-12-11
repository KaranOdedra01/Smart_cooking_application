import type { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';

import { createQueryClient } from '../../lib/query/query-client';
import { authCacheScope, createCacheScopeTracker } from '../../lib/query/auth-cache';

import { invalidateSocietyScoped, setActiveSociety } from './cache';
import { societyKeys } from './query-keys';

function seed(client: QueryClient, userId: string, societyId: string) {
  client.setQueryData(societyKeys.list(userId), { societies: [] });
  client.setQueryData(societyKeys.active(userId), { activeSociety: null });
  client.setQueryData(societyKeys.detail(userId, societyId), { id: societyId });
  client.setQueryData(societyKeys.memberships(userId, societyId), { memberships: [] });
  client.setQueryData(societyKeys.invitations(userId, societyId), { invitations: [] });
}

function isInvalidated(client: QueryClient, key: readonly unknown[]): boolean {
  return client.getQueryState(key)?.isInvalidated ?? false;
}

describe('society cache helpers', () => {
  it('invalidates only the switched society and only for the current user', () => {
    const client = createQueryClient();
    seed(client, 'user-a', 'soc-1');
    seed(client, 'user-a', 'soc-2');
    seed(client, 'user-b', 'soc-1');

    invalidateSocietyScoped(client, 'user-a', 'soc-1');

    expect(isInvalidated(client, societyKeys.detail('user-a', 'soc-1'))).toBe(true);
    expect(isInvalidated(client, societyKeys.memberships('user-a', 'soc-1'))).toBe(true);
    expect(isInvalidated(client, societyKeys.invitations('user-a', 'soc-1'))).toBe(true);
    expect(isInvalidated(client, societyKeys.active('user-a'))).toBe(true);
    expect(isInvalidated(client, societyKeys.list('user-a'))).toBe(true);

    expect(isInvalidated(client, societyKeys.detail('user-a', 'soc-2'))).toBe(false);
    expect(isInvalidated(client, societyKeys.detail('user-b', 'soc-1'))).toBe(false);
  });

  it('writes the new active society into the current user scope', () => {
    const client = createQueryClient();
    const payload = {
      activeSociety: {
        society: { id: 'soc-1', name: 'Green Meadows' },
        membership: { id: 'mem-1' },
      },
    } as never;

    setActiveSociety(client, 'user-a', payload);

    expect(client.getQueryData(societyKeys.active('user-a'))).toEqual(payload);
    expect(client.getQueryData(societyKeys.active('user-b'))).toBeUndefined();
  });
});

describe('auth cache scope', () => {
  it('maps auth status and user to a stable scope', () => {
    expect(authCacheScope('authenticated', 'user-a')).toBe('user:user-a');
    expect(authCacheScope('authenticated', null)).toBe('anonymous');
    expect(authCacheScope('unauthenticated', 'user-a')).toBe('anonymous');
    expect(authCacheScope('initializing', null)).toBe('anonymous');
  });

  it('signals a clear on logout and account switch but not on first establish', () => {
    const tracker = createCacheScopeTracker();
    expect(tracker.update('anonymous')).toBe(false);
    expect(tracker.update('user:user-a')).toBe(true);
    expect(tracker.update('user:user-a')).toBe(false);
    expect(tracker.update('user:user-b')).toBe(true);
    expect(tracker.update('anonymous')).toBe(true);
  });

  it('prevents cross-user cache reads after a scope change clears the cache', () => {
    const client = createQueryClient();
    seed(client, 'user-a', 'soc-1');

    const tracker = createCacheScopeTracker();
    tracker.update('user:user-a');
    const shouldClear = tracker.update('user:user-b');
    if (shouldClear) {
      client.clear();
    }

    expect(client.getQueryData(societyKeys.list('user-a'))).toBeUndefined();
    expect(client.getQueryData(societyKeys.detail('user-a', 'soc-1'))).toBeUndefined();
  });
});
