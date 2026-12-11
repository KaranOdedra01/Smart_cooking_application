import { describe, expect, it } from 'vitest';
import type { MembershipStatus, Role, SocietyMembership } from '@smartcook/contracts';

import {
  canManageMemberships,
  isSelf,
  memberActions,
  membershipErrorMessage,
  nextRoleOptions,
  statusLabel,
} from './membership';

const ISO = '2026-01-01T00:00:00.000Z';

function member(
  overrides: { userId?: string; role?: Role; status?: MembershipStatus } = {},
): SocietyMembership {
  return {
    id: 'mem-1',
    societyId: 'soc-1',
    userId: overrides.userId ?? 'user-target',
    fullName: 'Target Member',
    email: 'target@example.com',
    role: overrides.role ?? 'resident',
    status: overrides.status ?? 'active',
    joinedAt: ISO,
    createdAt: ISO,
  };
}

describe('role-based management visibility', () => {
  it('only administrators can manage memberships', () => {
    expect(canManageMemberships('admin')).toBe(true);
    expect(canManageMemberships('cook')).toBe(false);
    expect(canManageMemberships('resident')).toBe(false);
    expect(canManageMemberships(null)).toBe(false);
  });

  it('hides every administrative action from non-admins', () => {
    const target = member();
    expect(memberActions(target, 'user-actor', 'resident')).toEqual({
      canChangeRole: false,
      canSuspend: false,
      canReactivate: false,
      canRemove: false,
    });
    expect(memberActions(target, 'user-actor', 'cook')).toEqual({
      canChangeRole: false,
      canSuspend: false,
      canReactivate: false,
      canRemove: false,
    });
  });

  it('never lets an administrator act on their own membership', () => {
    const self = member({ userId: 'user-actor' });
    expect(isSelf('user-actor', self)).toBe(true);
    expect(memberActions(self, 'user-actor', 'admin')).toEqual({
      canChangeRole: false,
      canSuspend: false,
      canReactivate: false,
      canRemove: false,
    });
  });

  it('offers the correct actions for an active member', () => {
    expect(memberActions(member({ status: 'active' }), 'user-actor', 'admin')).toEqual({
      canChangeRole: true,
      canSuspend: true,
      canReactivate: false,
      canRemove: true,
    });
  });

  it('offers reactivation instead of suspension for a suspended member', () => {
    expect(memberActions(member({ status: 'suspended' }), 'user-actor', 'admin')).toEqual({
      canChangeRole: true,
      canSuspend: false,
      canReactivate: true,
      canRemove: true,
    });
  });

  it('treats a removed member as terminal', () => {
    expect(memberActions(member({ status: 'removed' }), 'user-actor', 'admin')).toEqual({
      canChangeRole: false,
      canSuspend: false,
      canReactivate: false,
      canRemove: false,
    });
  });

  it('lists the other roles when changing a role', () => {
    expect(nextRoleOptions('resident')).toEqual(['cook', 'admin']);
    expect(nextRoleOptions('cook')).toEqual(['resident', 'admin']);
    expect(nextRoleOptions('admin')).toEqual(['resident', 'cook']);
  });

  it('labels every membership status', () => {
    expect(statusLabel('active')).toBe('Active');
    expect(statusLabel('pending')).toBe('Pending');
    expect(statusLabel('suspended')).toBe('Suspended');
    expect(statusLabel('removed')).toBe('Removed');
  });
});

describe('membership error messages', () => {
  it('maps known server error codes to friendly copy', () => {
    expect(membershipErrorMessage('SELF_ROLE_CHANGE_FORBIDDEN')).toMatch(/your own role/i);
    expect(membershipErrorMessage('LAST_ADMIN_REQUIRED')).toMatch(/at least one active admin/i);
    expect(membershipErrorMessage('MEMBERSHIP_NOT_ACTIVE')).toMatch(/not active/i);
    expect(membershipErrorMessage('SOCIETY_SUSPENDED')).toMatch(/suspended/i);
    expect(membershipErrorMessage('FORBIDDEN')).toMatch(/permission/i);
    expect(membershipErrorMessage('NETWORK_ERROR')).toMatch(/offline/i);
  });

  it('falls back gracefully for unknown or missing codes', () => {
    expect(membershipErrorMessage('SOMETHING_ELSE')).toMatch(/could not be applied/i);
    expect(membershipErrorMessage(undefined)).toMatch(/could not be applied/i);
  });
});
