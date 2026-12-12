import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { HouseholdMemberRole, HouseholdUpdateInput } from '@smartcook/contracts';

import * as householdApi from '@/lib/api/household-api';
import { useAuthStore } from '@/lib/auth/store';

import { householdKeys } from './query-keys';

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

export function useHouseholds(societyId: string | null, enabled = true) {
  const userId = useUserId();
  return useQuery({
    queryKey: householdKeys.list(scope(userId), societyId ?? 'none'),
    queryFn: () => householdApi.listHouseholds(societyId as string),
    enabled: userId !== null && Boolean(societyId) && enabled,
  });
}

export function useHouseholdDetail(societyId: string | null, householdId: string | null) {
  const userId = useUserId();
  return useQuery({
    queryKey: householdKeys.detail(scope(userId), societyId ?? 'none', householdId ?? 'none'),
    queryFn: () => householdApi.getHousehold(societyId as string, householdId as string),
    enabled: userId !== null && Boolean(societyId) && Boolean(householdId),
  });
}

export function useHouseholdMembers(
  societyId: string | null,
  householdId: string | null,
  enabled = true,
) {
  const userId = useUserId();
  return useQuery({
    queryKey: householdKeys.members(scope(userId), societyId ?? 'none', householdId ?? 'none'),
    queryFn: () => householdApi.listHouseholdMembers(societyId as string, householdId as string),
    enabled: userId !== null && Boolean(societyId) && Boolean(householdId) && enabled,
  });
}

function invalidateList(
  queryClient: ReturnType<typeof useQueryClient>,
  userId: string,
  societyId: string,
): void {
  void queryClient.invalidateQueries({ queryKey: householdKeys.list(userId, societyId) });
}

function invalidateDetail(
  queryClient: ReturnType<typeof useQueryClient>,
  userId: string,
  societyId: string,
  householdId: string,
): void {
  void queryClient.invalidateQueries({
    queryKey: householdKeys.detail(userId, societyId, householdId),
  });
}

export function useCreateHousehold(societyId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; unitLabel?: string | null; addressLine?: string | null }) =>
      householdApi.createHousehold(societyId, input),
    onSuccess: () => {
      const userId = currentUserId();
      if (!userId) {
        return;
      }
      invalidateList(queryClient, userId, societyId);
    },
  });
}

export function useUpdateHousehold(societyId: string, householdId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: HouseholdUpdateInput) =>
      householdApi.updateHousehold(societyId, householdId, input),
    onSuccess: () => {
      const userId = currentUserId();
      if (!userId) {
        return;
      }
      invalidateDetail(queryClient, userId, societyId, householdId);
      invalidateList(queryClient, userId, societyId);
    },
  });
}

export function useArchiveHousehold(societyId: string, householdId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input?: { reason?: string }) =>
      householdApi.archiveHousehold(societyId, householdId, input),
    onSuccess: () => {
      const userId = currentUserId();
      if (!userId) {
        return;
      }
      queryClient.removeQueries({
        queryKey: householdKeys.detail(userId, societyId, householdId),
      });
      invalidateList(queryClient, userId, societyId);
    },
  });
}

export function useAddHouseholdMember(societyId: string, householdId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { email: string }) =>
      householdApi.addHouseholdMember(societyId, householdId, input),
    onSuccess: () => {
      const userId = currentUserId();
      if (!userId) {
        return;
      }
      void queryClient.invalidateQueries({
        queryKey: householdKeys.members(userId, societyId, householdId),
      });
      invalidateDetail(queryClient, userId, societyId, householdId);
      invalidateList(queryClient, userId, societyId);
    },
  });
}

export function useUpdateHouseholdMember(societyId: string, householdId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { membershipId: string; role: HouseholdMemberRole; reason?: string }) =>
      householdApi.updateHouseholdMember(societyId, householdId, input.membershipId, {
        role: input.role,
        reason: input.reason,
      }),
    onSuccess: () => {
      const userId = currentUserId();
      if (!userId) {
        return;
      }
      void queryClient.invalidateQueries({
        queryKey: householdKeys.members(userId, societyId, householdId),
      });
      invalidateDetail(queryClient, userId, societyId, householdId);
      invalidateList(queryClient, userId, societyId);
    },
  });
}

export function useRemoveHouseholdMember(societyId: string, householdId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { membershipId: string; reason?: string }) =>
      householdApi.removeHouseholdMember(societyId, householdId, input.membershipId, {
        reason: input.reason,
      }),
    onSuccess: () => {
      const userId = currentUserId();
      if (!userId) {
        return;
      }
      void queryClient.invalidateQueries({
        queryKey: householdKeys.members(userId, societyId, householdId),
      });
      invalidateDetail(queryClient, userId, societyId, householdId);
      invalidateList(queryClient, userId, societyId);
    },
  });
}
