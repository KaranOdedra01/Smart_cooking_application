import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InvitationStatus, MembershipStatus, Role } from '@smartcook/contracts';

import * as societyApi from '@/lib/api/society-api';
import { useAuthStore } from '@/lib/auth/store';

import { invalidateSocietyScoped, setActiveSociety } from './cache';
import { societyKeys } from './query-keys';

const ANONYMOUS_SCOPE = 'anonymous';

function useUserId(): string | null {
  return useAuthStore((state) =>
    state.status === 'authenticated' ? (state.user?.id ?? null) : null,
  );
}

function currentUserId(): string | null {
  const state = useAuthStore.getState();
  return state.status === 'authenticated' ? (state.user?.id ?? null) : null;
}

function scope(userId: string | null): string {
  return userId ?? ANONYMOUS_SCOPE;
}

export function useSocieties() {
  const userId = useUserId();
  return useQuery({
    queryKey: societyKeys.list(scope(userId)),
    queryFn: () => societyApi.listSocieties(),
    enabled: userId !== null,
  });
}

export function useActiveSociety() {
  const userId = useUserId();
  return useQuery({
    queryKey: societyKeys.active(scope(userId)),
    queryFn: () => societyApi.getActiveSociety(),
    enabled: userId !== null,
  });
}

export function useSocietyDetail(societyId: string | null) {
  const userId = useUserId();
  return useQuery({
    queryKey: societyKeys.detail(scope(userId), societyId ?? 'none'),
    queryFn: () => societyApi.getSociety(societyId as string),
    enabled: userId !== null && Boolean(societyId),
  });
}

export function useSocietyMemberships(societyId: string | null, enabled = true) {
  const userId = useUserId();
  return useQuery({
    queryKey: societyKeys.memberships(scope(userId), societyId ?? 'none'),
    queryFn: () => societyApi.listMemberships(societyId as string),
    enabled: userId !== null && Boolean(societyId) && enabled,
  });
}

export function useSocietyInvitations(
  societyId: string | null,
  status?: InvitationStatus,
  enabled = true,
) {
  const userId = useUserId();
  return useQuery({
    queryKey: societyKeys.invitations(scope(userId), societyId ?? 'none', status),
    queryFn: () => societyApi.listInvitations(societyId as string, status),
    enabled: userId !== null && Boolean(societyId) && enabled,
  });
}

export function useSelectActiveSociety() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (societyId: string) => societyApi.selectActiveSociety(societyId),
    onSuccess: (payload) => {
      const userId = currentUserId();
      if (!userId) {
        return;
      }
      setActiveSociety(queryClient, userId, payload);
      const activeId = payload.activeSociety?.society.id;
      if (activeId) {
        invalidateSocietyScoped(queryClient, userId, activeId);
      } else {
        void queryClient.invalidateQueries({ queryKey: societyKeys.all(userId) });
      }
    },
  });
}

export function useUpdateMembership(societyId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      membershipId: string;
      role?: Role;
      status?: MembershipStatus;
      reason?: string;
    }) =>
      societyApi.updateMembership(societyId, input.membershipId, {
        role: input.role,
        status: input.status,
        reason: input.reason,
      }),
    onSuccess: () => {
      const userId = currentUserId();
      if (!userId) {
        return;
      }
      invalidateSocietyScoped(queryClient, userId, societyId);
    },
  });
}

export function useRemoveMembership(societyId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { membershipId: string; reason?: string }) =>
      societyApi.removeMembership(societyId, input.membershipId, { reason: input.reason }),
    onSuccess: () => {
      const userId = currentUserId();
      if (!userId) {
        return;
      }
      invalidateSocietyScoped(queryClient, userId, societyId);
    },
  });
}

export function useCreateInvitation(societyId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { email: string; intendedRole: Role; reason?: string }) =>
      societyApi.createInvitation(societyId, input),
    onSuccess: () => {
      const userId = currentUserId();
      if (!userId) {
        return;
      }
      void queryClient.invalidateQueries({
        queryKey: societyKeys.detail(userId, societyId),
      });
    },
  });
}

export function useRevokeInvitation(societyId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (invitationId: string) => societyApi.revokeInvitation(societyId, invitationId),
    onSuccess: () => {
      const userId = currentUserId();
      if (!userId) {
        return;
      }
      void queryClient.invalidateQueries({
        queryKey: societyKeys.detail(userId, societyId),
      });
    },
  });
}

export function useAcceptInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { societyId: string; invitationId: string; token: string }) =>
      societyApi.acceptInvitation(input.societyId, input.invitationId, input.token),
    onSuccess: (payload, input) => {
      const userId = currentUserId();
      if (!userId) {
        return;
      }
      setActiveSociety(queryClient, userId, payload);
      void queryClient.invalidateQueries({ queryKey: societyKeys.list(userId) });
      void queryClient.invalidateQueries({
        queryKey: societyKeys.detail(userId, input.societyId),
      });
    },
  });
}
