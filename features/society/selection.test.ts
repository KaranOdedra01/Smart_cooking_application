import { describe, expect, it } from 'vitest';
import type { MembershipStatus, Role, SocietyAccess, SocietyStatus } from '@smartcook/contracts';

import {
  decideAutoSelection,
  findActiveSocietyId,
  isSelectableSociety,
  membershipStatusTone,
  roleLabel,
  selectableSocieties,
  societyLocation,
} from './selection';

const ISO = '2026-01-01T00:00:00.000Z';

function access(
  id: string,
  options: {
    role?: Role;
    membershipStatus?: MembershipStatus;
    societyStatus?: SocietyStatus;
    city?: string | null;
  } = {},
): SocietyAccess {
  const { role = 'resident', membershipStatus = 'active', societyStatus = 'active' } = options;
  const city = options.city === undefined ? 'Pune' : options.city;
  return {
    society: {
      id,
      name: `Society ${id}`,
      normalizedName: `society ${id}`,
      address: null,
      city,
      state: null,
      postalCode: null,
      status: societyStatus,
      createdAt: ISO,
      updatedAt: ISO,
    },
    membership: {
      id: `mem-${id}`,
      societyId: id,
      userId: 'user-a',
      fullName: 'Ada Resident',
      email: 'ada@example.com',
      role,
      status: membershipStatus,
      joinedAt: ISO,
      createdAt: ISO,
    },
  };
}

describe('society selectability', () => {
  it('allows only active memberships in active societies', () => {
    expect(isSelectableSociety(access('soc-1'))).toBe(true);
    expect(isSelectableSociety(access('soc-1', { membershipStatus: 'suspended' }))).toBe(false);
    expect(isSelectableSociety(access('soc-1', { membershipStatus: 'removed' }))).toBe(false);
    expect(isSelectableSociety(access('soc-1', { membershipStatus: 'pending' }))).toBe(false);
    expect(isSelectableSociety(access('soc-1', { societyStatus: 'suspended' }))).toBe(false);
    expect(isSelectableSociety(access('soc-1', { societyStatus: 'archived' }))).toBe(false);
  });

  it('filters out every non-selectable membership', () => {
    const list = [
      access('active'),
      access('suspended', { membershipStatus: 'suspended' }),
      access('removed', { membershipStatus: 'removed' }),
      access('pending', { membershipStatus: 'pending' }),
      access('society-off', { societyStatus: 'suspended' }),
    ];
    expect(selectableSocieties(list).map((entry) => entry.society.id)).toEqual(['active']);
  });

  it('never reports a suspended or removed membership as the active society', () => {
    expect(findActiveSocietyId(access('soc-1'))).toBe('soc-1');
    expect(findActiveSocietyId(access('soc-1', { membershipStatus: 'suspended' }))).toBeNull();
    expect(findActiveSocietyId(access('soc-1', { membershipStatus: 'removed' }))).toBeNull();
    expect(findActiveSocietyId(null)).toBeNull();
  });
});

describe('decideAutoSelection', () => {
  it('auto-selects the only eligible society', () => {
    expect(decideAutoSelection([access('soc-1')], null)).toEqual({
      societyId: 'soc-1',
      reason: 'single-society',
    });
  });

  it('keeps an already valid active society', () => {
    expect(decideAutoSelection([access('soc-1')], access('soc-1'))).toEqual({
      societyId: null,
      reason: 'already-active',
    });
  });

  it('does not auto-select when there is nothing eligible', () => {
    expect(decideAutoSelection([access('soc-1', { membershipStatus: 'suspended' })], null)).toEqual(
      { societyId: null, reason: 'none' },
    );
    expect(decideAutoSelection([], null)).toEqual({ societyId: null, reason: 'none' });
  });

  it('does not auto-select when multiple societies are eligible', () => {
    expect(decideAutoSelection([access('soc-1'), access('soc-2')], null)).toEqual({
      societyId: null,
      reason: 'ambiguous',
    });
  });

  it('restores an existing active society among several eligible ones', () => {
    expect(decideAutoSelection([access('soc-1'), access('soc-2')], access('soc-2'))).toEqual({
      societyId: null,
      reason: 'already-active',
    });
  });

  it('treats an invalid active society as absent', () => {
    expect(
      decideAutoSelection(
        [access('soc-1'), access('soc-2')],
        access('soc-2', { membershipStatus: 'suspended' }),
      ),
    ).toEqual({ societyId: null, reason: 'ambiguous' });
  });

  it('ignores a lone ineligible society even if it is marked active', () => {
    expect(
      decideAutoSelection(
        [access('soc-1', { membershipStatus: 'removed' })],
        access('soc-1', { membershipStatus: 'removed' }),
      ),
    ).toEqual({ societyId: null, reason: 'none' });
  });
});

describe('society formatting', () => {
  it('labels roles and statuses for display', () => {
    expect(roleLabel('admin')).toBe('Society admin');
    expect(roleLabel('cook')).toBe('Cook');
    expect(roleLabel('resident')).toBe('Resident');
    expect(membershipStatusTone('active')).toBe('success');
    expect(membershipStatusTone('pending')).toBe('warning');
    expect(membershipStatusTone('suspended')).toBe('danger');
    expect(membershipStatusTone('removed')).toBe('neutral');
  });

  it('formats a location with a sensible fallback', () => {
    expect(societyLocation(access('soc-1'))).toBe('Pune');
    expect(societyLocation(access('soc-1', { city: null }))).toBe('Location not set');
  });
});
