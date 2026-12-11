import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as authApi from '../api/auth-api';
import { ApiError } from '../api/client';
import { refreshTokenStorage } from './token-storage';
import { useAuthStore } from './store';
import type { AuthPayload } from '../../features/auth/types';

vi.mock('../api/auth-api', () => ({
  login: vi.fn(),
  register: vi.fn(),
  refresh: vi.fn(),
  me: vi.fn(),
  logout: vi.fn(),
  logoutAll: vi.fn(),
  getDeviceInfo: vi.fn(() => ({ platform: 'android' })),
}));

vi.mock('./token-storage', () => ({
  refreshTokenStorage: {
    get: vi.fn(),
    set: vi.fn(),
    clear: vi.fn(),
  },
}));

const mockedApi = vi.mocked(authApi);
const mockedStorage = vi.mocked(refreshTokenStorage);

function payload(overrides: Partial<AuthPayload> = {}): AuthPayload {
  return {
    user: {
      id: 'user-1',
      fullName: 'Ada Resident',
      email: 'ada@example.com',
      status: 'active',
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    memberships: [
      {
        id: 'membership-1',
        societyId: '0123456789abcdef01234567',
        role: 'resident',
        status: 'active',
      },
    ],
    tokens: {
      accessToken: 'access-token-value',
      refreshToken: 'rotated-refresh-token-value',
      tokenType: 'Bearer',
      accessTokenExpiresAt: '2026-01-01T00:15:00.000Z',
      refreshTokenExpiresAt: '2026-02-01T00:00:00.000Z',
    },
    ...overrides,
  };
}

function resetStore(): void {
  useAuthStore.setState({
    status: 'unauthenticated',
    user: null,
    memberships: [],
    accessToken: null,
    pendingAction: null,
    error: null,
    restoreError: null,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedStorage.get.mockResolvedValue(null);
  mockedStorage.set.mockResolvedValue(undefined);
  mockedStorage.clear.mockResolvedValue(undefined);
  resetStore();
});

describe('session restoration', () => {
  it('stays signed out when no refresh token is stored', async () => {
    await useAuthStore.getState().restore();

    expect(mockedApi.refresh).not.toHaveBeenCalled();
    expect(useAuthStore.getState().status).toBe('unauthenticated');
  });

  it('restores a session from the secure store and rotates the refresh token', async () => {
    mockedStorage.get.mockResolvedValue('stored-refresh-token');
    mockedApi.refresh.mockResolvedValue(payload());

    await useAuthStore.getState().restore();

    expect(mockedApi.refresh).toHaveBeenCalledWith({ refreshToken: 'stored-refresh-token' });
    expect(mockedStorage.set).toHaveBeenCalledWith('rotated-refresh-token-value');
    expect(useAuthStore.getState()).toMatchObject({
      status: 'authenticated',
      accessToken: 'access-token-value',
      user: { email: 'ada@example.com' },
      restoreError: null,
    });
  });

  it('clears an invalid stored session and returns to the welcome state', async () => {
    mockedStorage.get.mockResolvedValue('invalid-refresh-token');
    mockedApi.refresh.mockRejectedValue(
      new ApiError({ message: 'Invalid session', code: 'INVALID_REFRESH_TOKEN', status: 401 }),
    );

    await useAuthStore.getState().restore();

    expect(mockedStorage.clear).toHaveBeenCalled();
    expect(useAuthStore.getState()).toMatchObject({
      status: 'unauthenticated',
      accessToken: null,
      user: null,
      restoreError: null,
    });
  });

  it('surfaces a network error when the session cannot be verified', async () => {
    mockedStorage.get.mockResolvedValue('stored-refresh-token');
    mockedApi.refresh.mockRejectedValue(
      new ApiError({
        message: 'Cannot reach the server.',
        code: 'NETWORK_ERROR',
        status: 0,
      }),
    );

    await useAuthStore.getState().restore();

    expect(mockedStorage.clear).toHaveBeenCalled();
    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(useAuthStore.getState().restoreError).toContain('Cannot reach the server');
  });

  it('does not duplicate concurrent restoration requests', async () => {
    mockedStorage.get.mockResolvedValue('stored-refresh-token');
    mockedApi.refresh.mockResolvedValue(payload());

    await Promise.all([
      useAuthStore.getState().restore(),
      useAuthStore.getState().restore(),
      useAuthStore.getState().restore(),
    ]);

    expect(mockedApi.refresh).toHaveBeenCalledTimes(1);
  });
});

describe('login and registration', () => {
  it('exposes a login loading state and stores the session on success', async () => {
    let resolveLogin: (value: AuthPayload) => void = () => undefined;
    mockedApi.login.mockImplementation(
      () =>
        new Promise<AuthPayload>((resolve) => {
          resolveLogin = resolve;
        }),
    );

    const pending = useAuthStore.getState().login({
      email: 'ada@example.com',
      password: 'KitchenPass2026',
    });

    await Promise.resolve();
    expect(useAuthStore.getState().pendingAction).toBe('login');

    resolveLogin(payload());
    await pending;

    expect(useAuthStore.getState()).toMatchObject({
      status: 'authenticated',
      pendingAction: null,
      error: null,
    });
    expect(mockedStorage.set).toHaveBeenCalledWith('rotated-refresh-token-value');
  });

  it('exposes a safe error state when login fails', async () => {
    mockedApi.login.mockRejectedValue(
      new ApiError({
        message: 'Email or password is incorrect',
        code: 'INVALID_CREDENTIALS',
        status: 401,
      }),
    );

    await expect(
      useAuthStore.getState().login({ email: 'ada@example.com', password: 'KitchenPass2026' }),
    ).rejects.toThrow('Email or password is incorrect');

    expect(useAuthStore.getState()).toMatchObject({
      status: 'unauthenticated',
      pendingAction: null,
      error: 'Email or password is incorrect',
    });
  });

  it('registers a resident and signs them in', async () => {
    mockedApi.register.mockResolvedValue(payload());

    await useAuthStore.getState().register({
      fullName: 'Ada Resident',
      email: 'ada@example.com',
      password: 'KitchenPass2026',
    });

    expect(mockedApi.register).toHaveBeenCalledWith({
      fullName: 'Ada Resident',
      email: 'ada@example.com',
      password: 'KitchenPass2026',
    });
    expect(useAuthStore.getState().status).toBe('authenticated');
    expect(useAuthStore.getState().memberships[0]?.role).toBe('resident');
  });
});

describe('refreshSession', () => {
  it('rotates the refresh token and returns a fresh access token', async () => {
    mockedStorage.get.mockResolvedValue('stored-refresh-token');
    mockedApi.refresh.mockResolvedValue(payload());

    const accessToken = await useAuthStore.getState().refreshSession();

    expect(mockedApi.refresh).toHaveBeenCalledWith({ refreshToken: 'stored-refresh-token' });
    expect(mockedStorage.set).toHaveBeenCalledWith('rotated-refresh-token-value');
    expect(accessToken).toBe('access-token-value');
    expect(useAuthStore.getState()).toMatchObject({
      status: 'authenticated',
      accessToken: 'access-token-value',
      user: { email: 'ada@example.com' },
    });
  });

  it('signs out and returns null when the stored session is invalid', async () => {
    mockedStorage.get.mockResolvedValue('invalid-refresh-token');
    mockedApi.refresh.mockRejectedValue(
      new ApiError({ message: 'Invalid session', code: 'INVALID_REFRESH_TOKEN', status: 401 }),
    );

    const accessToken = await useAuthStore.getState().refreshSession();

    expect(accessToken).toBeNull();
    expect(mockedStorage.clear).toHaveBeenCalled();
    expect(useAuthStore.getState()).toMatchObject({
      status: 'unauthenticated',
      accessToken: null,
      user: null,
    });
  });

  it('returns null without calling the API when no token is stored', async () => {
    mockedStorage.get.mockResolvedValue(null);

    const accessToken = await useAuthStore.getState().refreshSession();

    expect(accessToken).toBeNull();
    expect(mockedApi.refresh).not.toHaveBeenCalled();
    expect(useAuthStore.getState().status).toBe('unauthenticated');
  });

  it('does not duplicate concurrent refresh requests', async () => {
    mockedStorage.get.mockResolvedValue('stored-refresh-token');
    mockedApi.refresh.mockResolvedValue(payload());

    await Promise.all([
      useAuthStore.getState().refreshSession(),
      useAuthStore.getState().refreshSession(),
      useAuthStore.getState().refreshSession(),
    ]);

    expect(mockedApi.refresh).toHaveBeenCalledTimes(1);
  });

  it('does not restore a session when logout happens during a refresh', async () => {
    useAuthStore.setState({
      status: 'authenticated',
      accessToken: 'access-token-value',
      user: payload().user,
      memberships: payload().memberships,
    });
    mockedStorage.get.mockResolvedValue('stored-refresh-token');
    mockedApi.logout.mockResolvedValue({ success: true });

    let resolveRefresh: (value: AuthPayload) => void = () => undefined;
    mockedApi.refresh.mockImplementation(
      () =>
        new Promise<AuthPayload>((resolve) => {
          resolveRefresh = resolve;
        }),
    );

    const refreshPromise = useAuthStore.getState().refreshSession();
    await vi.waitFor(() => expect(mockedApi.refresh).toHaveBeenCalled());

    await useAuthStore.getState().logout();
    resolveRefresh(payload());

    const result = await refreshPromise;

    expect(result).toBeNull();
    expect(mockedStorage.set).not.toHaveBeenCalled();
    expect(useAuthStore.getState()).toMatchObject({
      status: 'unauthenticated',
      accessToken: null,
      user: null,
    });
  });

  it('does not let an older refresh overwrite a newer login session', async () => {
    useAuthStore.setState({
      status: 'authenticated',
      accessToken: 'old-access-token',
      user: payload().user,
      memberships: payload().memberships,
    });
    mockedStorage.get.mockResolvedValue('stored-refresh-token');

    let resolveRefresh: (value: AuthPayload) => void = () => undefined;
    mockedApi.refresh.mockImplementation(
      () =>
        new Promise<AuthPayload>((resolve) => {
          resolveRefresh = resolve;
        }),
    );

    const refreshPromise = useAuthStore.getState().refreshSession();
    await vi.waitFor(() => expect(mockedApi.refresh).toHaveBeenCalled());

    const newSession = payload({
      user: { ...payload().user, id: 'user-2', email: 'new@example.com' },
      tokens: {
        ...payload().tokens,
        accessToken: 'new-access-token',
        refreshToken: 'new-refresh-token',
      },
    });
    mockedApi.login.mockResolvedValue(newSession);
    await useAuthStore.getState().login({ email: 'new@example.com', password: 'Password123' });

    resolveRefresh(payload());
    const result = await refreshPromise;

    expect(result).toBeNull();
    expect(mockedStorage.set).toHaveBeenCalledTimes(1);
    expect(mockedStorage.set).toHaveBeenCalledWith('new-refresh-token');
    expect(useAuthStore.getState()).toMatchObject({
      status: 'authenticated',
      accessToken: 'new-access-token',
      user: { email: 'new@example.com' },
    });
  });
});

describe('logout', () => {
  function signIn(): void {
    useAuthStore.setState({
      status: 'authenticated',
      accessToken: 'access-token-value',
      user: payload().user,
      memberships: payload().memberships,
    });
  }

  it('revokes the session and clears secure storage', async () => {
    signIn();
    mockedApi.logout.mockResolvedValue({ success: true });

    await useAuthStore.getState().logout();

    expect(mockedApi.logout).toHaveBeenCalledWith('access-token-value');
    expect(mockedStorage.clear).toHaveBeenCalled();
    expect(useAuthStore.getState()).toMatchObject({
      status: 'unauthenticated',
      accessToken: null,
      user: null,
    });
  });

  it('still signs out locally when the server is unreachable', async () => {
    signIn();
    mockedApi.logout.mockRejectedValue(new Error('offline'));

    await useAuthStore.getState().logout();

    expect(mockedStorage.clear).toHaveBeenCalled();
    expect(useAuthStore.getState().status).toBe('unauthenticated');
  });

  it('revokes all sessions and clears local state', async () => {
    signIn();
    mockedApi.logoutAll.mockResolvedValue({ success: true, revokedCount: 3 });

    await useAuthStore.getState().logoutAll();

    expect(mockedApi.logoutAll).toHaveBeenCalledWith('access-token-value');
    expect(useAuthStore.getState().status).toBe('unauthenticated');
  });
});
