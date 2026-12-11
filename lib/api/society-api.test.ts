import { beforeEach, describe, expect, it, vi } from 'vitest';

const { authedRequestMock } = vi.hoisted(() => ({ authedRequestMock: vi.fn() }));

vi.mock('./authed-request', () => ({ authedRequest: authedRequestMock }));

import {
  acceptInvitation,
  createInvitation,
  getActiveSociety,
  getSociety,
  listInvitations,
  listMemberships,
  listSocieties,
  removeMembership,
  revokeInvitation,
  selectActiveSociety,
  stripApiPrefix,
  updateMembership,
} from './society-api';

beforeEach(() => {
  authedRequestMock.mockReset();
  authedRequestMock.mockResolvedValue({});
});

describe('stripApiPrefix', () => {
  it('removes the version prefix so the base URL is not doubled', () => {
    expect(stripApiPrefix('/api/v1/societies')).toBe('/societies');
    expect(stripApiPrefix('/api/v1')).toBe('/');
  });

  it('leaves already-relative paths untouched', () => {
    expect(stripApiPrefix('/societies/active')).toBe('/societies/active');
  });
});

describe('society api client', () => {
  it('lists societies and the active selection with GET', async () => {
    await listSocieties();
    expect(authedRequestMock).toHaveBeenLastCalledWith({
      method: 'GET',
      path: '/societies',
    });

    await getActiveSociety();
    expect(authedRequestMock).toHaveBeenLastCalledWith({
      method: 'GET',
      path: '/societies/active',
    });
  });

  it('selects an active society with POST and a body', async () => {
    await selectActiveSociety('soc-1');
    expect(authedRequestMock).toHaveBeenLastCalledWith({
      method: 'POST',
      path: '/societies/active',
      body: { societyId: 'soc-1' },
    });
  });

  it('reads society detail, memberships and invitations', async () => {
    await getSociety('soc-1');
    expect(authedRequestMock).toHaveBeenLastCalledWith({
      method: 'GET',
      path: '/societies/soc-1',
    });

    await listMemberships('soc-1');
    expect(authedRequestMock).toHaveBeenLastCalledWith({
      method: 'GET',
      path: '/societies/soc-1/memberships',
    });

    await listInvitations('soc-1');
    expect(authedRequestMock).toHaveBeenLastCalledWith({
      method: 'GET',
      path: '/societies/soc-1/invitations',
    });

    await listInvitations('soc-1', 'pending');
    expect(authedRequestMock).toHaveBeenLastCalledWith({
      method: 'GET',
      path: '/societies/soc-1/invitations?status=pending',
    });
  });

  it('creates and revokes invitations with POST', async () => {
    await createInvitation('soc-1', { email: 'new@example.com', intendedRole: 'cook' });
    expect(authedRequestMock).toHaveBeenLastCalledWith({
      method: 'POST',
      path: '/societies/soc-1/invitations',
      body: { email: 'new@example.com', intendedRole: 'cook' },
    });

    await revokeInvitation('soc-1', 'inv-1');
    expect(authedRequestMock).toHaveBeenLastCalledWith({
      method: 'POST',
      path: '/societies/soc-1/invitations/inv-1/revoke',
    });
  });

  it('updates memberships with PATCH', async () => {
    await updateMembership('soc-1', 'mem-1', { role: 'cook' });
    expect(authedRequestMock).toHaveBeenLastCalledWith({
      method: 'PATCH',
      path: '/societies/soc-1/memberships/mem-1',
      body: { role: 'cook', status: undefined, reason: undefined },
    });
  });

  it('removes memberships with DELETE and an optional reason', async () => {
    await removeMembership('soc-1', 'mem-1', { reason: 'moved away' });
    expect(authedRequestMock).toHaveBeenLastCalledWith({
      method: 'DELETE',
      path: '/societies/soc-1/memberships/mem-1',
      body: { reason: 'moved away' },
    });
  });

  it('accepts an invitation with the token in the body only', async () => {
    await acceptInvitation('soc-1', 'inv-1', 'raw-token-value');
    expect(authedRequestMock).toHaveBeenLastCalledWith({
      method: 'POST',
      path: '/societies/soc-1/invitations/inv-1/accept',
      body: { token: 'raw-token-value' },
    });
  });
});
