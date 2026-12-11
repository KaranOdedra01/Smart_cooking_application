import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  WifiOff,
} from 'lucide-react-native';
import type { Role, SocietyMembership } from '@smartcook/contracts';

import {
  AppText,
  Badge,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  SectionHeader,
} from '@/components/ui';
import { ApiError, errorMessage } from '@/lib/api/client';
import { useAuthStore } from '@/lib/auth/store';
import { colors, radii, spacing } from '@/lib/theme';
import { ConfirmDialog } from '@/features/society/components/confirm-dialog';
import { InvitationSection } from '@/features/society/components/invitation-section';
import { MembershipRow } from '@/features/society/components/membership-row';
import { canManageMemberships, membershipErrorMessage } from '@/features/society/membership';
import {
  useRemoveMembership,
  useSocietyDetail,
  useSocietyMemberships,
  useUpdateMembership,
} from '@/features/society/queries';
import { membershipStatusTone, roleLabel, societyLocation } from '@/features/society/selection';

interface PendingConfirm {
  kind: 'suspend' | 'remove';
  member: SocietyMembership;
}

export default function SocietyDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ societyId?: string }>();
  const societyId = typeof params.societyId === 'string' ? params.societyId : null;
  const currentUserId = useAuthStore((state) =>
    state.status === 'authenticated' ? (state.user?.id ?? null) : null,
  );

  const detailQuery = useSocietyDetail(societyId);
  const actorRole = detailQuery.data?.membership.role ?? null;
  const isAdmin = canManageMemberships(actorRole);

  const membershipsQuery = useSocietyMemberships(societyId, isAdmin);
  const updateMembership = useUpdateMembership(societyId ?? '');
  const removeMembership = useRemoveMembership(societyId ?? '');

  const [success, setSuccess] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingConfirm | null>(null);

  const offline =
    detailQuery.error instanceof ApiError && detailQuery.error.code === 'NETWORK_ERROR';
  const mutationError = updateMembership.error ?? removeMembership.error;
  const mutationOffline =
    mutationError instanceof ApiError && mutationError.code === 'NETWORK_ERROR';
  const mutationBusy = updateMembership.isPending || removeMembership.isPending;

  const members = useMemo(() => {
    const list = membershipsQuery.data?.memberships ?? [];
    return [...list].sort((a, b) => {
      const roleRank: Record<Role, number> = { admin: 0, cook: 1, resident: 2 };
      if (roleRank[a.role] !== roleRank[b.role]) {
        return roleRank[a.role] - roleRank[b.role];
      }
      return a.fullName.localeCompare(b.fullName);
    });
  }, [membershipsQuery.data]);

  function announce(message: string) {
    setSuccess(message);
  }

  function handleChangeRole(member: SocietyMembership, role: Role) {
    updateMembership.mutate(
      { membershipId: member.id, role },
      {
        onSuccess: () => announce(`${member.fullName} is now a ${roleLabel(role).toLowerCase()}.`),
      },
    );
  }

  function handleReactivate(member: SocietyMembership) {
    updateMembership.mutate(
      { membershipId: member.id, status: 'active' },
      { onSuccess: () => announce(`${member.fullName} was reactivated.`) },
    );
  }

  function handleConfirm() {
    if (!pending) {
      return;
    }
    const { kind, member } = pending;
    if (kind === 'suspend') {
      updateMembership.mutate(
        { membershipId: member.id, status: 'suspended' },
        {
          onSuccess: () => {
            setPending(null);
            announce(`${member.fullName} was suspended.`);
          },
          onError: () => setPending(null),
        },
      );
    } else {
      removeMembership.mutate(
        { membershipId: member.id },
        {
          onSuccess: () => {
            setPending(null);
            announce(`${member.fullName} was removed from the society.`);
          },
          onError: () => setPending(null),
        },
      );
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <ArrowLeft size={20} color={colors.ink} />
        </Pressable>
        <AppText variant="bodyStrong">Society details</AppText>
        <View style={styles.backButton} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {!societyId ? (
          <ErrorState
            title="Society not found"
            message="This society link is invalid."
            actionLabel="Go back"
            onRetry={() => router.back()}
          />
        ) : detailQuery.isPending ? (
          <LoadingState label="Loading society…" />
        ) : detailQuery.isError ? (
          <ErrorState
            title={offline ? "You're offline" : 'Society could not load'}
            message={
              offline
                ? 'Reconnect to the internet, then try again.'
                : membershipErrorMessage(
                    detailQuery.error instanceof ApiError ? detailQuery.error.code : undefined,
                  )
            }
            actionLabel="Try again"
            onRetry={() => void detailQuery.refetch()}
          />
        ) : detailQuery.data ? (
          <>
            <Card>
              <View style={styles.headerRow}>
                <View style={styles.icon}>
                  <Building2 size={20} color={colors.primary} />
                </View>
                <View style={styles.headerCopy}>
                  <AppText variant="title">{detailQuery.data.society.name}</AppText>
                  <View style={styles.locationRow}>
                    <MapPin size={13} color={colors.inkSubtle} />
                    <AppText variant="caption" tone="muted">
                      {societyLocation(detailQuery.data)}
                    </AppText>
                  </View>
                </View>
              </View>
              <View style={styles.badgeRow}>
                <Badge
                  label={roleLabel(detailQuery.data.membership.role).toUpperCase()}
                  tone="neutral"
                />
                <Badge
                  label={detailQuery.data.membership.status.toUpperCase()}
                  tone={membershipStatusTone(detailQuery.data.membership.status)}
                />
                <Badge
                  label={`SOCIETY ${detailQuery.data.society.status.toUpperCase()}`}
                  tone={detailQuery.data.society.status === 'active' ? 'success' : 'danger'}
                />
              </View>
              {detailQuery.data.society.address ? (
                <AppText variant="caption" tone="muted">
                  {detailQuery.data.society.address}
                </AppText>
              ) : null}
            </Card>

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
                    : membershipErrorMessage(
                        mutationError instanceof ApiError ? mutationError.code : undefined,
                      )}
                </AppText>
              </View>
            ) : null}

            {isAdmin ? (
              <>
                <View style={styles.section}>
                  <SectionHeader
                    overline="ADMINISTRATION"
                    title="Members"
                    description="Change roles, suspend, reactivate or remove members. A society must always keep at least one active administrator."
                  />
                  {membershipsQuery.isPending ? (
                    <LoadingState label="Loading members…" compact />
                  ) : membershipsQuery.isError ? (
                    <ErrorState
                      title="Members could not load"
                      message={errorMessage(membershipsQuery.error)}
                      actionLabel="Try again"
                      onRetry={() => void membershipsQuery.refetch()}
                    />
                  ) : members.length === 0 ? (
                    <EmptyState
                      icon={ShieldCheck}
                      title="No members yet"
                      message="This society has no memberships to manage."
                    />
                  ) : (
                    <View style={styles.list}>
                      {members.map((member) => (
                        <MembershipRow
                          key={member.id}
                          member={member}
                          actorUserId={currentUserId}
                          actorRole={actorRole}
                          busy={mutationBusy}
                          onChangeRole={handleChangeRole}
                          onSuspend={(target) => setPending({ kind: 'suspend', member: target })}
                          onReactivate={handleReactivate}
                          onRemove={(target) => setPending({ kind: 'remove', member: target })}
                        />
                      ))}
                    </View>
                  )}
                </View>
                <InvitationSection societyId={societyId} actorRole={actorRole} />
              </>
            ) : (
              <Card tone="muted">
                <View style={styles.readOnlyRow}>
                  <ShieldCheck size={18} color={colors.inkSubtle} />
                  <AppText variant="caption" tone="muted" style={styles.bannerText}>
                    You have read-only access to this society. Only administrators can manage
                    members and invitations.
                  </AppText>
                </View>
              </Card>
            )}
          </>
        ) : null}
      </ScrollView>

      <ConfirmDialog
        visible={pending !== null}
        title={pending?.kind === 'remove' ? 'Remove member?' : 'Suspend member?'}
        message={
          pending?.kind === 'remove'
            ? `${pending.member.fullName} will lose access to this society. This cannot be undone from the app.`
            : `${pending?.member.fullName ?? 'This member'} will be suspended and cannot access society features until reactivated.`
        }
        confirmLabel={pending?.kind === 'remove' ? 'Remove' : 'Suspend'}
        destructive
        loading={mutationBusy}
        onConfirm={handleConfirm}
        onCancel={() => setPending(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCopy: {
    flex: 1,
    gap: 2,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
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
  section: {
    gap: spacing.md,
  },
  list: {
    gap: spacing.md,
  },
  readOnlyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
