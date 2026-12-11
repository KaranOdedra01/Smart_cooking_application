import { describe, expect, it } from 'vitest';

import { societyKeys } from './query-keys';

describe('society query keys', () => {
  it('namespaces every key by the authenticated user id', () => {
    expect(societyKeys.all('user-a')).toEqual(['societies', 'user-a']);
    expect(societyKeys.list('user-a')).toEqual(['societies', 'user-a', 'list']);
    expect(societyKeys.active('user-a')).toEqual(['societies', 'user-a', 'active']);
    expect(societyKeys.detail('user-a', 'soc-1')).toEqual([
      'societies',
      'user-a',
      'detail',
      'soc-1',
    ]);
  });

  it('produces distinct keys for different users so caches never collide', () => {
    expect(societyKeys.list('user-a')).not.toEqual(societyKeys.list('user-b'));
    expect(societyKeys.detail('user-a', 'soc-1')).not.toEqual(
      societyKeys.detail('user-b', 'soc-1'),
    );
  });

  it('scopes memberships and invitations to a society and status', () => {
    expect(societyKeys.memberships('user-a', 'soc-1')).toEqual([
      'societies',
      'user-a',
      'detail',
      'soc-1',
      'memberships',
    ]);
    expect(societyKeys.invitations('user-a', 'soc-1')).toEqual([
      'societies',
      'user-a',
      'detail',
      'soc-1',
      'invitations',
      'all',
    ]);
    expect(societyKeys.invitations('user-a', 'soc-1', 'pending')).not.toEqual(
      societyKeys.invitations('user-a', 'soc-1', 'revoked'),
    );
  });

  it('never includes token-like values', () => {
    const keys = [
      societyKeys.list('user-a'),
      societyKeys.active('user-a'),
      societyKeys.detail('user-a', 'soc-1'),
      societyKeys.memberships('user-a', 'soc-1'),
      societyKeys.invitations('user-a', 'soc-1', 'pending'),
    ];
    for (const key of keys) {
      expect(JSON.stringify(key)).not.toMatch(/token|bearer|access/i);
    }
  });
});
