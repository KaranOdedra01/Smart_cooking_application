import type { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import type { ActiveSociety, SocietyAccess } from '@smartcook/contracts';

import { createQueryClient } from '../../lib/query/query-client';
import { authCacheScope, createCacheScopeTracker } from '../../lib/query/auth-cache';

import {
  applyActiveSocietySwitch,
  applyInvitationAcceptance,
  invalidateSocietyScoped,
  removeSocietyDetail,
  setActiveSociety,
} from './cache';
import { societyKeys } from './query-keys';

const ISO = '2026-01-01T00:00:00.000Z';

function access(id: string): SocietyAccess {
  return {
    society: {
      id,
      name: `Society ${id}`,
      normalizedName: `society ${id}`,
      address: null,
      city: 'Pune',
      state: null,
      postalCode: null,
      status: 'active',
      createdAt: ISO,
      updatedAt: ISO,
    },
    membership: {
      id: `mem-${id}`,
      societyId: id,
      userId: 'user-a',
      fullName: 'Ada',
      email: 'ada@example.com',
      role: 'resident',
      status: 'active',
      joinedAt: ISO,
      createdAt: ISO,
    },
  };
}

function activePayload(id: string): ActiveSociety {
  return { activeSociety: access(id) };
}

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

  it('drops the previous society detail when switching to another society', () => {
    const client = createQueryClient();
    seed(client, 'user-a', 'soc-1');
    seed(client, 'user-a', 'soc-2');
    seed(client, 'user-b', 'soc-1');

    applyActiveSocietySwitch(client, 'user-a', activePayload('soc-2'), 'soc-1');

    expect(client.getQueryData(societyKeys.active('user-a'))).toEqual(activePayload('soc-2'));
    expect(client.getQueryData(societyKeys.detail('user-a', 'soc-1'))).toBeUndefined();
    expect(client.getQueryData(societyKeys.memberships('user-a', 'soc-1'))).toBeUndefined();
    expect(isInvalidated(client, societyKeys.detail('user-a', 'soc-2'))).toBe(true);

    expect(client.getQueryData(societyKeys.detail('user-b', 'soc-1'))).toEqual({ id: 'soc-1' });
    expect(isInvalidated(client, societyKeys.detail('user-b', 'soc-1'))).toBe(false);
  });

  it('removes only the requested society detail for the requested user', () => {
    const client = createQueryClient();
    seed(client, 'user-a', 'soc-1');
    seed(client, 'user-b', 'soc-1');

    removeSocietyDetail(client, 'user-a', 'soc-1');

    expect(client.getQueryData(societyKeys.detail('user-a', 'soc-1'))).toBeUndefined();
    expect(client.getQueryData(societyKeys.detail('user-b', 'soc-1'))).toEqual({ id: 'soc-1' });
  });
});

describe('invitation acceptance cache', () => {
  it('refreshes the list, detail and active queries without silently switching', () => {
    const client = createQueryClient();
    seed(client, 'user-a', 'soc-1');
    seed(client, 'user-b', 'soc-1');
    client.setQueryData(societyKeys.active('user-a'), activePayload('soc-1'));

    applyInvitationAcceptance(client, 'user-a', 'soc-1');

    expect(isInvalidated(client, societyKeys.list('user-a'))).toBe(true);
    expect(isInvalidated(client, societyKeys.detail('user-a', 'soc-1'))).toBe(true);
    expect(isInvalidated(client, societyKeys.memberships('user-a', 'soc-1'))).toBe(true);
    expect(isInvalidated(client, societyKeys.active('user-a'))).toBe(true);

    // An existing active society is left in place, not silently replaced.
    expect(client.getQueryData(societyKeys.active('user-a'))).toEqual(activePayload('soc-1'));

    // Another account's cache is never touched.
    expect(isInvalidated(client, societyKeys.list('user-b'))).toBe(false);
    expect(isInvalidated(client, societyKeys.detail('user-b', 'soc-1'))).toBe(false);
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
