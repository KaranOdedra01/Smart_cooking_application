import { useAuthStore } from '../auth/store';
import { ApiError, apiRequest, type ApiRequestParams } from './client';

export type AuthedRequestParams = Omit<ApiRequestParams, 'accessToken'>;

function unauthenticatedError(): ApiError {
  return new ApiError({
    message: 'You need to sign in to continue.',
    code: 'UNAUTHENTICATED',
    status: 401,
  });
}

/**
 * Centralised authenticated request. Attaches the current access token and, on
 * a single 401, delegates to the existing epoch-guarded `refreshSession` before
 * retrying exactly once. The retry is deliberately not wrapped in another
 * refresh attempt, so a persistently rejected token can never loop.
 */
export async function authedRequest<T>(params: AuthedRequestParams): Promise<T> {
  const token = useAuthStore.getState().accessToken;
  if (!token) {
    throw unauthenticatedError();
  }

  try {
    return await apiRequest<T>({ ...params, accessToken: token });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) {
      throw error;
    }

    const refreshedToken = await useAuthStore.getState().refreshSession();
    if (!refreshedToken) {
      throw error;
    }

    return apiRequest<T>({ ...params, accessToken: refreshedToken });
  }
}
