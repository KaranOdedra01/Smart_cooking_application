import axios, { isAxiosError } from 'axios';

import { requireApiBaseUrl } from '../config/env';

export class ApiError extends Error {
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

export interface ApiErrorEnvelope {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}

const http = axios.create({
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
});

function apiUrl(path: string): string {
  return `${requireApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`;
}

function toApiError(error: unknown): ApiError {
  if (isAxiosError<ApiErrorEnvelope>(error)) {
    const status = error.response?.status ?? 0;
    const envelope = error.response?.data?.error;
    if (envelope?.message) {
      return new ApiError({
        message: envelope.message,
        code: envelope.code ?? 'REQUEST_FAILED',
        status,
        details: envelope.details,
      });
    }

    if (!error.response) {
      return new ApiError({
        message: 'Cannot reach the server. Check your connection and the configured API address.',
        code: 'NETWORK_ERROR',
        status: 0,
      });
    }

    return new ApiError({
      message: `Request failed with status ${status}.`,
      code: 'REQUEST_FAILED',
      status,
    });
  }

  if (error instanceof ApiError) {
    return error;
  }

  return new ApiError({
    message: 'Something went wrong. Please try again.',
    code: 'UNKNOWN_ERROR',
    status: 0,
  });
}

export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';

export interface ApiRequestParams {
  method: HttpMethod;
  path: string;
  body?: unknown;
  accessToken?: string;
  headers?: Record<string, string>;
}

export async function apiRequest<T>(params: ApiRequestParams): Promise<T> {
  try {
    const response = await http.request<T>({
      method: params.method,
      url: apiUrl(params.path),
      data: params.body,
      headers: {
        ...params.headers,
        ...(params.accessToken ? { Authorization: `Bearer ${params.accessToken}` } : {}),
      },
    });
    return response.data;
  } catch (error) {
    throw toApiError(error);
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function errorMessage(error: unknown): string {
  if (isApiError(error)) {
    return error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'Something went wrong. Please try again.';
}
