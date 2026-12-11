import { Platform } from 'react-native';

import type {
  AuthPayload,
  DeviceInfo,
  LoginInput,
  MePayload,
  RefreshInput,
  RegisterInput,
} from '../../features/auth/types';
import { apiRequest } from './client';

export function getDeviceInfo(): DeviceInfo {
  const platform =
    Platform.OS === 'android' || Platform.OS === 'ios' || Platform.OS === 'web'
      ? Platform.OS
      : 'unknown';

  return { platform };
}

export function login(input: LoginInput): Promise<AuthPayload> {
  return apiRequest<AuthPayload>({
    method: 'POST',
    path: '/auth/login',
    body: { ...input, deviceInfo: input.deviceInfo ?? getDeviceInfo() },
  });
}

export function register(input: RegisterInput): Promise<AuthPayload> {
  return apiRequest<AuthPayload>({
    method: 'POST',
    path: '/auth/register',
    body: { ...input, deviceInfo: input.deviceInfo ?? getDeviceInfo() },
  });
}

export function refresh(input: RefreshInput): Promise<AuthPayload> {
  return apiRequest<AuthPayload>({
    method: 'POST',
    path: '/auth/refresh',
    body: { ...input, deviceInfo: input.deviceInfo ?? getDeviceInfo() },
  });
}

export function me(accessToken: string): Promise<MePayload> {
  return apiRequest<MePayload>({
    method: 'GET',
    path: '/auth/me',
    accessToken,
  });
}

export function logout(accessToken: string): Promise<{ success: true }> {
  return apiRequest<{ success: true }>({
    method: 'POST',
    path: '/auth/logout',
    accessToken,
  });
}

export function logoutAll(accessToken: string): Promise<{ success: true; revokedCount: number }> {
  return apiRequest<{ success: true; revokedCount: number }>({
    method: 'POST',
    path: '/auth/logout-all',
    accessToken,
  });
}
