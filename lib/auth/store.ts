import { create } from 'zustand';

import type {
  AuthUser,
  LoginInput,
  MembershipSummary,
  RegisterInput,
} from '../../features/auth/types';
import * as authApi from '../api/auth-api';
import { ApiError, errorMessage } from '../api/client';
import { refreshTokenStorage } from './token-storage';

export type AuthStatus = 'initializing' | 'authenticated' | 'unauthenticated';
export type PendingAction = 'login' | 'register' | 'logout' | 'logoutAll' | null;

interface AuthState {
  status: AuthStatus;
  user: AuthUser | null;
  memberships: MembershipSummary[];
  accessToken: string | null;
  pendingAction: PendingAction;
  error: string | null;
  restoreError: string | null;
  restore: () => Promise<void>;
  refreshSession: () => Promise<string | null>;
  login: (input: Omit<LoginInput, 'deviceInfo'>) => Promise<void>;
  register: (input: Omit<RegisterInput, 'deviceInfo'>) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  clearError: () => void;
}

let restoreInFlight: Promise<void> | null = null;
let refreshInFlight: Promise<string | null> | null = null;

const initialAuthState = {
  status: 'initializing' as AuthStatus,
  user: null,
  memberships: [],
  accessToken: null,
  pendingAction: null,
  error: null,
  restoreError: null,
};

function messageFor(error: unknown): string {
  return errorMessage(error);
}

export const useAuthStore = create<AuthState>((set, get) => ({
  ...initialAuthState,

  restore: async () => {
    if (restoreInFlight) {
      return restoreInFlight;
    }

    restoreInFlight = (async () => {
      set({ status: 'initializing', error: null, restoreError: null });

      let storedToken: string | null = null;
      try {
        storedToken = await refreshTokenStorage.get();
      } catch {
        storedToken = null;
      }

      if (!storedToken) {
        set({ ...initialAuthState, status: 'unauthenticated' });
        return;
      }

      try {
        const payload = await authApi.refresh({ refreshToken: storedToken });
        try {
          await refreshTokenStorage.set(payload.tokens.refreshToken);
        } catch {
          // The in-memory session still works for this launch.
        }
        set({
          status: 'authenticated',
          user: payload.user,
          memberships: payload.memberships,
          accessToken: payload.tokens.accessToken,
          restoreError: null,
        });
      } catch (error) {
        try {
          await refreshTokenStorage.clear();
        } catch {
          // Ignore storage cleanup failures and continue signed out.
        }
        const isNetworkFailure = error instanceof ApiError && error.code === 'NETWORK_ERROR';
        set({
          status: 'unauthenticated',
          user: null,
          memberships: [],
          accessToken: null,
          restoreError: isNetworkFailure ? messageFor(error) : null,
        });
      }
    })().finally(() => {
      restoreInFlight = null;
    });

    return restoreInFlight;
  },

  refreshSession: async () => {
    if (refreshInFlight) {
      return refreshInFlight;
    }

    refreshInFlight = (async () => {
      let storedToken: string | null = null;
      try {
        storedToken = await refreshTokenStorage.get();
      } catch {
        storedToken = null;
      }

      if (!storedToken) {
        set({ ...initialAuthState, status: 'unauthenticated' });
        return null;
      }

      try {
        const payload = await authApi.refresh({ refreshToken: storedToken });
        try {
          await refreshTokenStorage.set(payload.tokens.refreshToken);
        } catch {
          // The in-memory session still works for this launch.
        }
        set({
          status: 'authenticated',
          user: payload.user,
          memberships: payload.memberships,
          accessToken: payload.tokens.accessToken,
          restoreError: null,
        });
        return payload.tokens.accessToken;
      } catch {
        try {
          await refreshTokenStorage.clear();
        } catch {
          // Ignore storage cleanup failures and continue signed out.
        }
        set({ ...initialAuthState, status: 'unauthenticated' });
        return null;
      }
    })().finally(() => {
      refreshInFlight = null;
    });

    return refreshInFlight;
  },

  login: async (input) => {
    set({ pendingAction: 'login', error: null });
    try {
      const payload = await authApi.login(input);
      try {
        await refreshTokenStorage.set(payload.tokens.refreshToken);
      } catch {
        // Keep the user signed in for this launch even if persistence fails.
      }
      set({
        status: 'authenticated',
        user: payload.user,
        memberships: payload.memberships,
        accessToken: payload.tokens.accessToken,
        restoreError: null,
      });
    } catch (error) {
      set({ error: messageFor(error) });
      throw error;
    } finally {
      set({ pendingAction: null });
    }
  },

  register: async (input) => {
    set({ pendingAction: 'register', error: null });
    try {
      const payload = await authApi.register(input);
      try {
        await refreshTokenStorage.set(payload.tokens.refreshToken);
      } catch {
        // Keep the user signed in for this launch even if persistence fails.
      }
      set({
        status: 'authenticated',
        user: payload.user,
        memberships: payload.memberships,
        accessToken: payload.tokens.accessToken,
        restoreError: null,
      });
    } catch (error) {
      set({ error: messageFor(error) });
      throw error;
    } finally {
      set({ pendingAction: null });
    }
  },

  logout: async () => {
    const token = get().accessToken;
    set({ pendingAction: 'logout', error: null });
    try {
      if (token) {
        await authApi.logout(token);
      }
    } catch {
      // Local sign-out must still succeed when the server is unreachable.
    } finally {
      try {
        await refreshTokenStorage.clear();
      } catch {
        // Ignore storage cleanup failures.
      }
      set({ ...initialAuthState, status: 'unauthenticated', pendingAction: null });
    }
  },

  logoutAll: async () => {
    const token = get().accessToken;
    set({ pendingAction: 'logoutAll', error: null });
    try {
      if (token) {
        await authApi.logoutAll(token);
      }
    } catch {
      // Local sign-out must still succeed when the server is unreachable.
    } finally {
      try {
        await refreshTokenStorage.clear();
      } catch {
        // Ignore storage cleanup failures.
      }
      set({ ...initialAuthState, status: 'unauthenticated', pendingAction: null });
    }
  },

  clearError: () => set({ error: null, restoreError: null }),
}));

export const authInitialState = initialAuthState;
