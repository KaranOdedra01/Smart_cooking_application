import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CheckCircle2, ShieldCheck, Users, WifiOff } from 'lucide-react-native';
import type { HouseholdMember } from '@smartcook/contracts';

import {
  AppText,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  SectionHeader,
} from '@/components/ui';
import { ApiError, errorMessage } from '@/lib/api/client';
import { colors, radii, spacing } from '@/lib/theme';
import { ConfirmDialog } from '@/features/society/components/confirm-dialog';
import { HouseholdMemberRow } from '@/features/household/components/household-member-row';
import { HouseholdTopBar } from '@/features/household/components/household-top-bar';
import {
  canManageHousehold,
  householdErrorMessage,
  householdRoleLabel,
} from '@/features/household/permissions';
import {
  useAddHouseholdMember,
  useHouseholdDetail,
  useHouseholdMembers,
  useRemoveHouseholdMember,
  useUpdateHouseholdMember,
} from '@/features/household/queries';
import { useActiveSociety } from '@/features/society/queries';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function HouseholdMembersScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ householdId?: string }>();
  const householdId = typeof params.householdId === 'string' ? params.householdId : null;

  const activeQuery = useActiveSociety();
  const societyId = activeQuery.data?.activeSociety?.society.id ?? null;

  const detailQuery = useHouseholdDetail(societyId, householdId);
  const household = detailQuery.data?.household ?? null;
  const manage = canManageHousehold(household?.viewerRole);

  const membersQuery = useHouseholdMembers(societyId, householdId, Boolean(household));
  const members = membersQuery.data?.members ?? [];

  const addMember = useAddHouseholdMember(societyId ?? '', householdId ?? '');
  const updateMember = useUpdateHouseholdMember(societyId ?? '', householdId ?? '');
  const removeMember = useRemoveHouseholdMember(societyId ?? '', householdId ?? '');

  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pendingRemove, setPendingRemove] = useState<HouseholdMember | null>(null);

  const detailOffline =
    detailQuery.error instanceof ApiError && detailQuery.error.code === 'NETWORK_ERROR';
  const listOffline =
    membersQuery.error instanceof ApiError && membersQuery.error.code === 'NETWORK_ERROR';
  const mutationError = addMember.error ?? updateMember.error ?? removeMember.error;
  const mutationOffline =
    mutationError instanceof ApiError && mutationError.code === 'NETWORK_ERROR';
  const mutationBusy = addMember.isPending || updateMember.isPending || removeMember.isPending;

  const ownerCount = household?.ownerCount ?? 0;

  function handleAdd() {
    const trimmed = email.trim();
    if (!EMAIL_PATTERN.test(trimmed)) {
      setEmailError('Enter a valid email address.');
      return;
    }
    setEmailError(null);
    addMember.mutate(
      { email: trimmed },
      {
        onSuccess: (payload) => {
          setEmail('');
          setSuccess(`${payload.member.fullName} was added to the household.`);
        },
      },
    );
  }

  function handleChangeRole(member: HouseholdMember, role: 'owner' | 'member') {
    updateMember.mutate(
      { membershipId: member.id, role },
      {
        onSuccess: () =>
          setSuccess(
            `${member.fullName} is now a household ${householdRoleLabel(role).toLowerCase()}.`,
          ),
      },
    );
  }

  function handleConfirmRemove() {
    if (!pendingRemove) {
      return;
    }
    const target = pendingRemove;
    removeMember.mutate(
      { membershipId: target.id },
      {
        onSuccess: () => {
          setPendingRemove(null);
          setSuccess(`${target.fullName} was removed from the household.`);
        },
        onError: () => setPendingRemove(null),
      },
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <HouseholdTopBar title="Household members" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {!householdId ? (
          <ErrorState
            title="Household not found"
            message="This household link is invalid."
            actionLabel="Go back"
            onRetry={() => router.back()}
          />
        ) : activeQuery.isPending ? (
          <LoadingState label="Loading your society…" />
        ) : activeQuery.isError ? (
          <ErrorState
            title="Society could not load"
            message={errorMessage(activeQuery.error)}
            actionLabel="Try again"
            onRetry={() => void activeQuery.refetch()}
          />
        ) : !societyId ? (
          <ErrorState
            title="No active society"
            message="Select an active society before managing household members."
            actionLabel="Go to societies"
            onRetry={() => router.push('/(tabs)/society')}
          />
        ) : detailQuery.isPending ? (
          <LoadingState label="Loading household…" />
        ) : detailQuery.isError ? (
          <ErrorState
            title={detailOffline ? "You're offline" : 'Household could not load'}
            message={
              detailOffline
                ? 'Reconnect to the internet, then try again.'
                : householdErrorMessage(
                    detailQuery.error instanceof ApiError ? detailQuery.error.code : undefined,
                  )
            }
            actionLabel="Try again"
            onRetry={() => void detailQuery.refetch()}
          />
        ) : household ? (
          <>
            <SectionHeader
              overline="HOUSEHOLD"
              title={household.name}
              description={`${ownerCount} ${ownerCount === 1 ? 'owner' : 'owners'} · ${
                household.memberCount
              } ${household.memberCount === 1 ? 'member' : 'members'}`}
            />

            {success ? (
              <View style={styles.successBanner} accessibilityRole="alert">
                <CheckCircle2 size={18} color={colors.success} />
                <AppText variant="caption" tone="primary" style={styles.bannerText}>
                  {success}
                </AppText>
              </View>
            ) : null}

            {mutationError ? (
              <View style={styles.errorBanner} accessibilityRole="alert">
                <WifiOff size={18} color={colors.danger} />
                <AppText variant="caption" tone="danger" style={styles.bannerText}>
                  {mutationOffline
                    ? 'You appear to be offline. The change was not applied.'
                    : householdErrorMessage(
                        mutationError instanceof ApiError ? mutationError.code : undefined,
                      )}
                </AppText>
              </View>
            ) : null}

            {manage ? (
              <Card
                title="Add a member"
                subtitle="The person must already be an active resident of this society."
              >
                <Input
                  label="Resident email"
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  placeholder="neighbour@example.com"
                  value={email}
                  onChangeText={setEmail}
                  error={emailError ?? undefined}
                  editable={!addMember.isPending}
                />
                <Button
                  label="Add member"
                  size="sm"
                  loading={addMember.isPending}
                  onPress={handleAdd}
                />
              </Card>
            ) : (
              <Card tone="muted">
                <View style={styles.readOnlyRow}>
                  <ShieldCheck size={18} color={colors.inkSubtle} />
                  <AppText variant="caption" tone="muted" style={styles.bannerText}>
                    You have read-only access. Only owners and society administrators can add,
                    promote or remove members.
                  </AppText>
                </View>
              </Card>
            )}

            {membersQuery.isPending ? (
              <LoadingState label="Loading members…" compact />
            ) : membersQuery.isError ? (
              <ErrorState
                title={listOffline ? "You're offline" : 'Members could not load'}
                message={
                  listOffline
                    ? 'Reconnect to the internet, then try again.'
                    : errorMessage(membersQuery.error)
                }
                actionLabel="Try again"
                onRetry={() => void membersQuery.refetch()}
              />
            ) : members.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No members yet"
                message="Add the residents who live in this household."
              />
            ) : (
              <View style={styles.list}>
                {members.map((member) => (
                  <HouseholdMemberRow
                    key={member.id}
                    member={member}
                    canManage={manage}
                    isLastOwner={member.role === 'owner' && ownerCount <= 1}
                    busy={mutationBusy}
                    onChangeRole={(role) => handleChangeRole(member, role)}
                    onRemove={() => setPendingRemove(member)}
                  />
                ))}
              </View>
            )}
          </>
        ) : null}
      </ScrollView>

      <ConfirmDialog
        visible={pendingRemove !== null}
        title="Remove member?"
        message={`${pendingRemove?.fullName ?? 'This member'} will lose access to this household immediately.`}
        confirmLabel="Remove"
        destructive
        loading={removeMember.isPending}
        onConfirm={handleConfirmRemove}
        onCancel={() => setPendingRemove(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
  list: {
    gap: spacing.md,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: '#CDE7D8',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: '#F3D2CD',
  },
  bannerText: {
    flex: 1,
  },
  readOnlyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
