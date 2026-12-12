import { describe, expect, it } from 'vitest';

import {
  canManageHousehold,
  householdActions,
  householdErrorMessage,
  householdMemberStatusLabel,
  householdMemberStatusTone,
  householdRoleLabel,
  householdViewerRoleLabel,
} from './permissions';

describe('household permissions', () => {
  it('lets only owners and society administrators manage a household', () => {
    expect(canManageHousehold('owner')).toBe(true);
    expect(canManageHousehold('admin')).toBe(true);
    expect(canManageHousehold('member')).toBe(false);
    expect(canManageHousehold(null)).toBe(false);
    expect(canManageHousehold(undefined)).toBe(false);
  });

  it('derives management affordances from the viewer role', () => {
    expect(householdActions('owner')).toEqual({
      canEdit: true,
      canManageMembers: true,
      canArchive: true,
    });
    expect(householdActions('member')).toEqual({
      canEdit: false,
      canManageMembers: false,
      canArchive: false,
    });
  });

  it('labels household roles and statuses', () => {
    expect(householdRoleLabel('owner')).toBe('Owner');
    expect(householdRoleLabel('member')).toBe('Member');
    expect(householdViewerRoleLabel('admin')).toBe('Society admin');
    expect(householdViewerRoleLabel('owner')).toBe('Owner');
    expect(householdViewerRoleLabel('member')).toBe('Member');
    expect(householdMemberStatusLabel('active')).toBe('Active');
    expect(householdMemberStatusLabel('removed')).toBe('Removed');
    expect(householdMemberStatusTone('active')).toBe('success');
    expect(householdMemberStatusTone('removed')).toBe('neutral');
  });

  it('maps known error codes and falls back safely', () => {
    expect(householdErrorMessage('LAST_HOUSEHOLD_OWNER_REQUIRED')).toContain('at least one owner');
    expect(householdErrorMessage('HOUSEHOLD_MEMBER_EXISTS')).toContain('already a member');
    expect(householdErrorMessage('SOMETHING_UNEXPECTED')).toBe(
      'The change could not be applied. Please try again.',
    );
    expect(householdErrorMessage(undefined)).toBe(
      'The change could not be applied. Please try again.',
    );
  });
});
