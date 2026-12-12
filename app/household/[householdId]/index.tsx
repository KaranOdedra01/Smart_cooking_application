import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Archive, Home, MapPin, Pencil, ShieldCheck, Users } from 'lucide-react-native';

import { AppText, Badge, Button, Card, ErrorState, LoadingState, StatTile } from '@/components/ui';
import { ApiError, errorMessage } from '@/lib/api/client';
import { colors, radii, spacing } from '@/lib/theme';
import { ConfirmDialog } from '@/features/society/components/confirm-dialog';
import { HouseholdTopBar } from '@/features/household/components/household-top-bar';
import {
  householdActions,
  householdErrorMessage,
  householdViewerRoleLabel,
} from '@/features/household/permissions';
import { useArchiveHousehold, useHouseholdDetail } from '@/features/household/queries';
import { useActiveSociety } from '@/features/society/queries';

export default function HouseholdOverviewScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ householdId?: string }>();
  const householdId = typeof params.householdId === 'string' ? params.householdId : null;

  const activeQuery = useActiveSociety();
  const societyId = activeQuery.data?.activeSociety?.society.id ?? null;

  const detailQuery = useHouseholdDetail(societyId, householdId);
  const household = detailQuery.data?.household ?? null;
  const actions = householdActions(household?.viewerRole);

  const archiveMutation = useArchiveHousehold(societyId ?? '', householdId ?? '');
  const [confirmingArchive, setConfirmingArchive] = useState(false);

  const offline =
    detailQuery.error instanceof ApiError && detailQuery.error.code === 'NETWORK_ERROR';
  const archiveError = archiveMutation.error;
  const archiveOffline = archiveError instanceof ApiError && archiveError.code === 'NETWORK_ERROR';

  function handleArchive() {
    archiveMutation.mutate(
      {},
      {
        onSuccess: () => {
          setConfirmingArchive(false);
          router.replace('/household');
        },
        onError: () => setConfirmingArchive(false),
      },
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <HouseholdTopBar title="Household" onBack={() => router.back()} />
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
            message="Select an active society before opening a household."
            actionLabel="Go to societies"
            onRetry={() => router.push('/(tabs)/society')}
          />
        ) : detailQuery.isPending ? (
          <LoadingState label="Loading household…" />
        ) : detailQuery.isError ? (
          <ErrorState
            title={offline ? "You're offline" : 'Household could not load'}
            message={
              offline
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
            <Card>
              <View style={styles.headerRow}>
                <View style={styles.icon}>
                  <Home size={20} color={colors.primary} />
                </View>
                <View style={styles.headerCopy}>
                  <AppText variant="title">{household.name}</AppText>
                  <View style={styles.metaRow}>
                    <MapPin size={13} color={colors.inkSubtle} />
                    <AppText variant="caption" tone="muted">
                      {household.unitLabel ? `Unit ${household.unitLabel}` : 'Unit not set'}
                    </AppText>
                  </View>
                  {household.addressLine ? (
                    <AppText variant="caption" tone="muted">
                      {household.addressLine}
                    </AppText>
                  ) : null}
                </View>
              </View>
              <View style={styles.badgeRow}>
                <Badge
                  label={householdViewerRoleLabel(household.viewerRole).toUpperCase()}
                  tone="neutral"
                />
                <Badge
                  label={household.status.toUpperCase()}
                  tone={household.status === 'active' ? 'success' : 'neutral'}
                />
              </View>
            </Card>

            {archiveError ? (
              <View style={styles.errorBanner} accessibilityRole="alert">
                <AppText variant="caption" tone="danger">
                  {archiveOffline
                    ? 'You appear to be offline. The household was not archived.'
                    : householdErrorMessage(
                        archiveError instanceof ApiError ? archiveError.code : undefined,
                      )}
                </AppText>
              </View>
            ) : null}

            <View style={styles.statsRow}>
              <StatTile label="MEMBERS" value={String(household.memberCount)} />
              <StatTile label="OWNERS" value={String(household.ownerCount)} tone="success" />
            </View>

            <Card title="Manage household" subtitle="Members, details and lifecycle.">
              <Button
                label="View members"
                variant="secondary"
                leftIcon={<Users size={16} color={colors.ink} />}
                onPress={() =>
                  router.push({
                    pathname: '/household/[householdId]/members',
                    params: { householdId: household.id },
                  })
                }
              />
              {actions.canEdit ? (
                <Button
                  label="Edit details"
                  variant="secondary"
                  leftIcon={<Pencil size={16} color={colors.ink} />}
                  onPress={() =>
                    router.push({
                      pathname: '/household/[householdId]/edit',
                      params: { householdId: household.id },
                    })
                  }
                />
              ) : null}
              {actions.canArchive ? (
                <Button
                  label="Archive household"
                  variant="danger"
                  leftIcon={<Archive size={16} color={colors.danger} />}
                  disabled={archiveMutation.isPending}
                  onPress={() => setConfirmingArchive(true)}
                />
              ) : null}
            </Card>

            {!actions.canEdit ? (
              <Card tone="muted">
                <View style={styles.readOnlyRow}>
                  <ShieldCheck size={18} color={colors.inkSubtle} />
                  <AppText variant="caption" tone="muted" style={styles.bannerText}>
                    You have read-only access to this household. Only owners and society
                    administrators can edit details or manage members.
                  </AppText>
                </View>
              </Card>
            ) : null}
          </>
        ) : null}
      </ScrollView>

      <ConfirmDialog
        visible={confirmingArchive}
        title="Archive household?"
        message={`${household?.name ?? 'This household'} will be hidden from ordinary household screens. This is a soft archive and cannot be undone from the app.`}
        confirmLabel="Archive"
        destructive
        loading={archiveMutation.isPending}
        onConfirm={handleArchive}
        onCancel={() => setConfirmingArchive(false)}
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
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  readOnlyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  bannerText: {
    flex: 1,
  },
  errorBanner: {
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: '#F3D2CD',
  },
});
