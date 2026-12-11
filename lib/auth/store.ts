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
let refreshInFlightEpoch = -1;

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

/**
 * Monotonic auth epoch. Every transition that establishes or tears down a
 * session (login, register, logout, logout-all, restore) bumps it. An async
 * operation captures the epoch when it starts and re-checks it before
 * mutating state, so a late response can never resurrect a session after a
 * logout or overwrite a newer login.
 */
let authEpoch = 0;

function beginAuthTransition(): number {
  authEpoch += 1;
  return authEpoch;
}

function isCurrentAuthEpoch(epoch: number): boolean {
  return authEpoch === epoch;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  ...initialAuthState,

  restore: async () => {
    if (restoreInFlight) {
      return restoreInFlight;
    }

    restoreInFlight = (async () => {
      const epoch = beginAuthTransition();
      set({ status: 'initializing', error: null, restoreError: null });

      let storedToken: string | null = null;
      try {
        storedToken = await refreshTokenStorage.get();
      } catch {
        storedToken = null;
      }

      if (!isCurrentAuthEpoch(epoch)) {
        return;
      }

      if (!storedToken) {
        set({ ...initialAuthState, status: 'unauthenticated' });
        return;
      }

      try {
        const payload = await authApi.refresh({ refreshToken: storedToken });
        if (!isCurrentAuthEpoch(epoch)) {
          return;
        }
        try {
          await refreshTokenStorage.set(payload.tokens.refreshToken);
        } catch {
          // The in-memory session still works for this launch.
        }
        if (!isCurrentAuthEpoch(epoch)) {
          return;
        }
        set({
          status: 'authenticated',
          user: payload.user,
          memberships: payload.memberships,
          accessToken: payload.tokens.accessToken,
          restoreError: null,
        });
      } catch (error) {
        if (!isCurrentAuthEpoch(epoch)) {
          return;
        }
        try {
          await refreshTokenStorage.clear();
        } catch {
          // Ignore storage cleanup failures and continue signed out.
        }
        if (!isCurrentAuthEpoch(epoch)) {
          return;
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
    if (refreshInFlight && refreshInFlightEpoch === authEpoch) {
      return refreshInFlight;
    }

    const epoch = authEpoch;
    refreshInFlightEpoch = epoch;

    refreshInFlight = (async () => {
      let storedToken: string | null = null;
      try {
        storedToken = await refreshTokenStorage.get();
      } catch {
        storedToken = null;
      }

      if (!isCurrentAuthEpoch(epoch)) {
        return null;
      }

      if (!storedToken) {
        set({ ...initialAuthState, status: 'unauthenticated' });
        return null;
      }

      try {
        const payload = await authApi.refresh({ refreshToken: storedToken });
        if (!isCurrentAuthEpoch(epoch)) {
          return null;
        }
        try {
          await refreshTokenStorage.set(payload.tokens.refreshToken);
        } catch {
          // The in-memory session still works for this launch.
        }
        if (!isCurrentAuthEpoch(epoch)) {
          return null;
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
        if (!isCurrentAuthEpoch(epoch)) {
          return null;
        }
        try {
          await refreshTokenStorage.clear();
        } catch {
          // Ignore storage cleanup failures and continue signed out.
        }
        if (!isCurrentAuthEpoch(epoch)) {
          return null;
        }
        set({ ...initialAuthState, status: 'unauthenticated' });
        return null;
      }
    })().finally(() => {
      if (refreshInFlightEpoch === epoch) {
        refreshInFlight = null;
        refreshInFlightEpoch = -1;
      }
    });

    return refreshInFlight;
  },

  login: async (input) => {
    const epoch = beginAuthTransition();
    set({ pendingAction: 'login', error: null });
    try {
      const payload = await authApi.login(input);
      if (!isCurrentAuthEpoch(epoch)) {
        return;
      }
      try {
        await refreshTokenStorage.set(payload.tokens.refreshToken);
      } catch {
        // Keep the user signed in for this launch even if persistence fails.
      }
      if (!isCurrentAuthEpoch(epoch)) {
        return;
      }
      set({
        status: 'authenticated',
        user: payload.user,
        memberships: payload.memberships,
        accessToken: payload.tokens.accessToken,
        restoreError: null,
      });
    } catch (error) {
      if (isCurrentAuthEpoch(epoch)) {
        set({ error: messageFor(error) });
      }
      throw error;
    } finally {
      if (isCurrentAuthEpoch(epoch)) {
        set({ pendingAction: null });
      }
    }
  },

  register: async (input) => {
    const epoch = beginAuthTransition();
    set({ pendingAction: 'register', error: null });
    try {
      const payload = await authApi.register(input);
      if (!isCurrentAuthEpoch(epoch)) {
        return;
      }
      try {
        await refreshTokenStorage.set(payload.tokens.refreshToken);
      } catch {
        // Keep the user signed in for this launch even if persistence fails.
      }
      if (!isCurrentAuthEpoch(epoch)) {
        return;
      }
      set({
        status: 'authenticated',
        user: payload.user,
        memberships: payload.memberships,
        accessToken: payload.tokens.accessToken,
        restoreError: null,
      });
    } catch (error) {
      if (isCurrentAuthEpoch(epoch)) {
        set({ error: messageFor(error) });
      }
      throw error;
    } finally {
      if (isCurrentAuthEpoch(epoch)) {
        set({ pendingAction: null });
      }
    }
  },

  logout: async () => {
    const epoch = beginAuthTransition();
    const token = get().accessToken;
    set({ pendingAction: 'logout', error: null });
    try {
      if (token) {
        await authApi.logout(token);
      }
    } catch {
      // Local sign-out must still succeed when the server is unreachable.
    } finally {
      if (isCurrentAuthEpoch(epoch)) {
        try {
          await refreshTokenStorage.clear();
        } catch {
          // Ignore storage cleanup failures.
        }
        if (isCurrentAuthEpoch(epoch)) {
          set({ ...initialAuthState, status: 'unauthenticated', pendingAction: null });
        }
      }
    }
  },

  logoutAll: async () => {
    const epoch = beginAuthTransition();
    const token = get().accessToken;
    set({ pendingAction: 'logoutAll', error: null });
    try {
      if (token) {
        await authApi.logoutAll(token);
      }
    } catch {
      // Local sign-out must still succeed when the server is unreachable.
    } finally {
      if (isCurrentAuthEpoch(epoch)) {
        try {
          await refreshTokenStorage.clear();
        } catch {
          // Ignore storage cleanup failures.
        }
        if (isCurrentAuthEpoch(epoch)) {
          set({ ...initialAuthState, status: 'unauthenticated', pendingAction: null });
        }
      }
    }
  },

  clearError: () => set({ error: null, restoreError: null }),
}));

export const authInitialState = initialAuthState;
