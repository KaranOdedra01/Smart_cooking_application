const API_URL_PATTERN = /^https?:\/\/[^\s]+$/i;

export interface ApiEnvironment {
  baseUrl: string | null;
  isConfigured: boolean;
  error: string | null;
}

export function normalizeApiBaseUrl(value: string | undefined): ApiEnvironment {
  const candidate = value?.trim();

  if (!candidate) {
    return {
      baseUrl: null,
      isConfigured: false,
      error: 'EXPO_PUBLIC_API_URL is not configured.',
    };
  }

  const withoutTrailingSlash = candidate.replace(/\/+$/, '');

  if (!API_URL_PATTERN.test(withoutTrailingSlash)) {
    return {
      baseUrl: null,
      isConfigured: false,
      error: 'EXPO_PUBLIC_API_URL must be an absolute http(s) URL.',
    };
  }

  return {
    baseUrl: withoutTrailingSlash,
    isConfigured: true,
    error: null,
  };
}

export const apiEnvironment = normalizeApiBaseUrl(process.env.EXPO_PUBLIC_API_URL);

export function requireApiBaseUrl(): string {
  if (!apiEnvironment.baseUrl) {
    throw new Error(
      apiEnvironment.error ?? 'The API base URL is unavailable. Configure EXPO_PUBLIC_API_URL.',
    );
  }

  return apiEnvironment.baseUrl;
}
