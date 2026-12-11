import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  canManageInvitations,
  canRevokeInvitation,
  formatExpiry,
  invitationErrorMessage,
  invitationRoleOptions,
  invitationStatusLabel,
  invitationStatusTone,
  isProductionBuild,
  shouldShowDevelopmentToken,
} from './invitations';

const NOW = Date.parse('2026-01-01T00:00:00.000Z');

afterEach(() => {
  vi.unstubAllEnvs();
});

function isoFromOffset(ms: number): string {
  return new Date(NOW + ms).toISOString();
}

describe('invitation management visibility', () => {
  it('only administrators can manage invitations', () => {
    expect(canManageInvitations('admin')).toBe(true);
    expect(canManageInvitations('cook')).toBe(false);
    expect(canManageInvitations('resident')).toBe(false);
    expect(canManageInvitations(null)).toBe(false);
  });

  it('offers admin invitations only because the server permits them for admins', () => {
    expect(invitationRoleOptions('admin')).toEqual(['resident', 'cook', 'admin']);
    expect(invitationRoleOptions('cook')).toEqual(['resident', 'cook']);
    expect(invitationRoleOptions('resident')).toEqual(['resident', 'cook']);
    expect(invitationRoleOptions(null)).toEqual(['resident', 'cook']);
  });
});

describe('invitation status rendering', () => {
  it('labels every status', () => {
    expect(invitationStatusLabel('pending')).toBe('Pending');
    expect(invitationStatusLabel('accepted')).toBe('Accepted');
    expect(invitationStatusLabel('revoked')).toBe('Revoked');
    expect(invitationStatusLabel('expired')).toBe('Expired');
  });

  it('maps statuses to badge tones', () => {
    expect(invitationStatusTone('pending')).toBe('warning');
    expect(invitationStatusTone('accepted')).toBe('success');
    expect(invitationStatusTone('revoked')).toBe('neutral');
    expect(invitationStatusTone('expired')).toBe('danger');
  });

  it('only allows revoking pending invitations', () => {
    expect(canRevokeInvitation({ status: 'pending' })).toBe(true);
    expect(canRevokeInvitation({ status: 'accepted' })).toBe(false);
    expect(canRevokeInvitation({ status: 'revoked' })).toBe(false);
    expect(canRevokeInvitation({ status: 'expired' })).toBe(false);
  });
});

describe('development token display', () => {
  it('never shows a token in production, even when present', () => {
    expect(shouldShowDevelopmentToken({ developmentToken: 'secret' }, { isProduction: true })).toBe(
      false,
    );
  });

  it('shows a token in development only when the server returned one', () => {
    expect(
      shouldShowDevelopmentToken({ developmentToken: 'secret' }, { isProduction: false }),
    ).toBe(true);
    expect(shouldShowDevelopmentToken({}, { isProduction: false })).toBe(false);
    expect(shouldShowDevelopmentToken({ developmentToken: '' }, { isProduction: false })).toBe(
      false,
    );
  });

  it('derives production from NODE_ENV', () => {
    vi.stubEnv('NODE_ENV', 'production');
    expect(isProductionBuild()).toBe(true);
    vi.stubEnv('NODE_ENV', 'development');
    expect(isProductionBuild()).toBe(false);
  });
});

describe('expiry formatting', () => {
  it('formats days, hours and minutes', () => {
    expect(formatExpiry(isoFromOffset(2 * 24 * 60 * 60 * 1000), NOW)).toBe('Expires in 2 days');
    expect(formatExpiry(isoFromOffset(60 * 60 * 1000), NOW)).toBe('Expires in 1 hour');
    expect(formatExpiry(isoFromOffset(30 * 60 * 1000), NOW)).toBe('Expires in 30 minutes');
  });

  it('reports expired and unknown expiries', () => {
    expect(formatExpiry(isoFromOffset(-60 * 1000), NOW)).toBe('Expired');
    expect(formatExpiry('not-a-date', NOW)).toBe('Expiry unknown');
  });
});

describe('invitation error messages', () => {
  it('maps each acceptance failure to a specific message', () => {
    const codes = [
      'INVITATION_NOT_FOUND',
      'INVITATION_EXPIRED',
      'INVITATION_REVOKED',
      'INVITATION_ALREADY_USED',
      'INVITATION_EMAIL_MISMATCH',
      'MEMBERSHIP_EXISTS',
      'SOCIETY_NOT_FOUND',
      'SOCIETY_ARCHIVED',
      'SOCIETY_SUSPENDED',
      'NETWORK_ERROR',
    ];
    const messages = codes.map((code) => invitationErrorMessage(code));
    expect(new Set(messages).size).toBe(codes.length);
    for (const message of messages) {
      expect(message.length).toBeGreaterThan(0);
    }
  });

  it('falls back safely for unknown or missing codes', () => {
    const fallback = invitationErrorMessage(undefined);
    expect(fallback).toContain('could not be processed');
    expect(invitationErrorMessage('SOMETHING_ELSE')).toBe(fallback);
  });
});
