import { beforeEach, describe, expect, it, vi } from 'vitest';

const { apiRequestMock, getStateMock, refreshMock } = vi.hoisted(() => ({
  apiRequestMock: vi.fn(),
  getStateMock: vi.fn(),
  refreshMock: vi.fn(),
}));

vi.mock('./client', () => {
  class ApiError extends Error {
    readonly code: string;
    readonly status: number;
    readonly details?: unknown;

    constructor(params: { message: string; code: string; status: number; details?: unknown }) {
      super(params.message);
      this.name = 'ApiError';
      this.code = params.code;
      this.status = params.status;
      this.details = params.details;
    }
  }
  return { ApiError, apiRequest: apiRequestMock };
});

vi.mock('../auth/store', () => ({
  useAuthStore: { getState: getStateMock },
}));

import { ApiError } from './client';
import { authedRequest } from './authed-request';

function unauthorized(): ApiError {
  return new ApiError({ message: 'Session expired', code: 'ACCESS_TOKEN_EXPIRED', status: 401 });
}

beforeEach(() => {
  apiRequestMock.mockReset();
  refreshMock.mockReset();
  getStateMock.mockReset();
  getStateMock.mockReturnValue({ accessToken: 'token-a', refreshSession: refreshMock });
});

describe('authedRequest', () => {
  it('attaches the current access token to a successful request', async () => {
    apiRequestMock.mockResolvedValue({ ok: true });

    await expect(authedRequest({ method: 'GET', path: '/societies' })).resolves.toEqual({
      ok: true,
    });

    expect(apiRequestMock).toHaveBeenCalledTimes(1);
    expect(apiRequestMock).toHaveBeenCalledWith({
      method: 'GET',
      path: '/societies',
      accessToken: 'token-a',
    });
    expect(refreshMock).not.toHaveBeenCalled();
  });

  it('rejects without calling the API when there is no access token', async () => {
    getStateMock.mockReturnValue({ accessToken: null, refreshSession: refreshMock });

    await expect(authedRequest({ method: 'GET', path: '/societies' })).rejects.toMatchObject({
      code: 'UNAUTHENTICATED',
      status: 401,
    });
    expect(apiRequestMock).not.toHaveBeenCalled();
  });

  it('refreshes once and retries a single 401 with the new token', async () => {
    apiRequestMock.mockRejectedValueOnce(unauthorized()).mockResolvedValueOnce({ ok: true });
    refreshMock.mockResolvedValue('token-b');

    await expect(authedRequest({ method: 'GET', path: '/societies' })).resolves.toEqual({
      ok: true,
    });

    expect(refreshMock).toHaveBeenCalledTimes(1);
    expect(apiRequestMock).toHaveBeenCalledTimes(2);
    expect(apiRequestMock).toHaveBeenNthCalledWith(1, {
      method: 'GET',
      path: '/societies',
      accessToken: 'token-a',
    });
    expect(apiRequestMock).toHaveBeenNthCalledWith(2, {
      method: 'GET',
      path: '/societies',
      accessToken: 'token-b',
    });
  });

  it('surfaces the original error when the refresh fails', async () => {
    apiRequestMock.mockRejectedValue(unauthorized());
    refreshMock.mockResolvedValue(null);

    await expect(authedRequest({ method: 'GET', path: '/societies' })).rejects.toMatchObject({
      status: 401,
    });
    expect(refreshMock).toHaveBeenCalledTimes(1);
    expect(apiRequestMock).toHaveBeenCalledTimes(1);
  });

  it('never retries more than once even when the retried request also returns 401', async () => {
    apiRequestMock.mockRejectedValue(unauthorized());
    refreshMock.mockResolvedValue('token-b');

    await expect(authedRequest({ method: 'GET', path: '/societies' })).rejects.toMatchObject({
      status: 401,
    });
    expect(refreshMock).toHaveBeenCalledTimes(1);
    expect(apiRequestMock).toHaveBeenCalledTimes(2);
  });

  it('does not refresh on a non-401 failure', async () => {
    apiRequestMock.mockRejectedValue(
      new ApiError({ message: 'Server error', code: 'REQUEST_FAILED', status: 500 }),
    );

    await expect(authedRequest({ method: 'GET', path: '/societies' })).rejects.toMatchObject({
      status: 500,
    });
    expect(refreshMock).not.toHaveBeenCalled();
    expect(apiRequestMock).toHaveBeenCalledTimes(1);
  });
});
