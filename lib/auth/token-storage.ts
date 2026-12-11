import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const REFRESH_TOKEN_KEY = 'smartcook.refresh-token';

/**
 * Native refresh tokens live in the platform secure store. The web preview is
 * not a supported production target, so it keeps the token in memory only and
 * requires a fresh sign-in after a reload.
 */
let webFallbackToken: string | null = null;

export const refreshTokenStorage = {
  async get(): Promise<string | null> {
    if (Platform.OS === 'web') {
      return webFallbackToken;
    }
    try {
      return await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
    } catch {
      return null;
    }
  },

  async set(token: string): Promise<void> {
    if (Platform.OS === 'web') {
      webFallbackToken = token;
      return;
    }
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  },

  async clear(): Promise<void> {
    if (Platform.OS === 'web') {
      webFallbackToken = null;
      return;
    }
    try {
      await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
    } catch {
      webFallbackToken = null;
    }
  },
};
