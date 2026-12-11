import { describe, expect, it } from 'vitest';

import {
  API_PREFIX,
  type ApiError,
  type HealthStatus,
  SOCIETY_ROUTES,
  SERVICE_NAME,
  activeSocietySchema,
  apiErrorSchema,
  healthStatusSchema,
  invitationListPayloadSchema,
  invitationSchema,
  isApiError,
  membershipStatusSchema,
  roleSchema,
  societyAccessSchema,
  societyListPayloadSchema,
  societyMembershipSchema,
  societySchema,
} from './index';

const society = {
  id: 'soc_1',
  name: 'Green Meadows',
  normalizedName: 'green meadows',
  address: null,
  city: null,
  state: null,
  postalCode: null,
  status: 'active' as const,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
};

const membership = {
  id: 'mem_1',
  societyId: society.id,
  userId: 'usr_1',
  fullName: 'Ada Resident',
  email: 'ada@example.com',
  role: 'resident' as const,
  status: 'active' as const,
  joinedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
};

const access = { society, membership };

const invitation = {
  id: 'inv_1',
  societyId: society.id,
  normalizedEmail: 'new@example.com',
  intendedRole: 'cook' as const,
  status: 'pending' as const,
  expiresAt: '2026-01-08T00:00:00.000Z',
  acceptedAt: null,
  revokedAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

describe('contracts', () => {
  it('accepts the three platform roles only', () => {
    expect(roleSchema.parse('resident')).toBe('resident');
    expect(roleSchema.parse('cook')).toBe('cook');
    expect(roleSchema.parse('admin')).toBe('admin');
    expect(roleSchema.safeParse('owner').success).toBe(false);
  });

  it('validates health payloads', () => {
    const payload: HealthStatus = {
      status: 'ready',
      service: SERVICE_NAME,
      timestamp: new Date().toISOString(),
      checks: { database: 'up' },
    };

    expect(healthStatusSchema.parse(payload)).toEqual(payload);
  });

  it('validates the shared API error envelope', () => {
    const error: ApiError = {
      error: { code: 'NOT_FOUND', message: 'Route not found', requestId: 'req-1' },
    };

    expect(apiErrorSchema.parse(error)).toEqual(error);
    expect(isApiError(error)).toBe(true);
    expect(isApiError({ message: 'missing envelope' })).toBe(false);
  });

  it('exposes a versioned prefix', () => {
    expect(API_PREFIX).toBe('/api/v1');
  });
});

describe('society contracts', () => {
  it('parses a society and rejects unknown statuses', () => {
    expect(societySchema.parse(society)).toEqual(society);
    expect(societySchema.safeParse({ ...society, status: 'deleted' }).success).toBe(false);
  });

  it('includes removed in the membership status enum', () => {
    expect(membershipStatusSchema.parse('removed')).toBe('removed');
    expect(membershipStatusSchema.safeParse('invited').success).toBe(false);
  });

  it('parses memberships in every lifecycle state', () => {
    for (const status of ['active', 'pending', 'suspended', 'removed'] as const) {
      expect(societyMembershipSchema.parse({ ...membership, status }).status).toBe(status);
    }
    expect(societyMembershipSchema.safeParse({ ...membership, role: 'owner' }).success).toBe(false);
  });

  it('parses society access and list payloads', () => {
    expect(societyAccessSchema.parse(access)).toEqual(access);
    const list = { societies: [access] };
    expect(societyListPayloadSchema.parse(list)).toEqual(list);
  });

  it('parses invitation payloads with and without a development token', () => {
    expect(invitationSchema.parse(invitation)).toEqual(invitation);
    expect(invitationSchema.parse({ ...invitation, developmentToken: 'tok_123' })).toMatchObject({
      developmentToken: 'tok_123',
    });
    expect(invitationSchema.safeParse({ ...invitation, intendedRole: 'owner' }).success).toBe(
      false,
    );
  });

  it('parses invitation list payloads', () => {
    const payload = { invitations: [invitation] };
    expect(invitationListPayloadSchema.parse(payload)).toEqual(payload);
  });

  it('parses the active society payload, including no selection', () => {
    expect(activeSocietySchema.parse({ activeSociety: access })).toEqual({ activeSociety: access });
    expect(activeSocietySchema.parse({ activeSociety: null })).toEqual({ activeSociety: null });
  });
});

describe('society route builders', () => {
  it('builds every society-scoped route', () => {
    expect(SOCIETY_ROUTES.list).toBe('/api/v1/societies');
    expect(SOCIETY_ROUTES.active).toBe('/api/v1/societies/active');
    expect(SOCIETY_ROUTES.detail('soc_1')).toBe('/api/v1/societies/soc_1');
    expect(SOCIETY_ROUTES.memberships('soc_1')).toBe('/api/v1/societies/soc_1/memberships');
    expect(SOCIETY_ROUTES.membership('soc_1', 'mem_1')).toBe(
      '/api/v1/societies/soc_1/memberships/mem_1',
    );
    expect(SOCIETY_ROUTES.invitations('soc_1')).toBe('/api/v1/societies/soc_1/invitations');
    expect(SOCIETY_ROUTES.revokeInvitation('soc_1', 'inv_1')).toBe(
      '/api/v1/societies/soc_1/invitations/inv_1/revoke',
    );
    expect(SOCIETY_ROUTES.acceptInvitation('soc_1', 'inv_1')).toBe(
      '/api/v1/societies/soc_1/invitations/inv_1/accept',
    );
  });
});
