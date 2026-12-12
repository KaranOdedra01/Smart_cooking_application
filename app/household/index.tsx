import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Building2, Home, Plus } from 'lucide-react-native';

import {
  AppText,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  SectionHeader,
} from '@/components/ui';
import { ApiError, errorMessage } from '@/lib/api/client';
import { colors, spacing } from '@/lib/theme';
import { HouseholdCard } from '@/features/household/components/household-card';
import { HouseholdTopBar } from '@/features/household/components/household-top-bar';
import { householdErrorMessage } from '@/features/household/permissions';
import { useHouseholds } from '@/features/household/queries';
import { useActiveSociety } from '@/features/society/queries';

export default function HouseholdListScreen() {
  const router = useRouter();
  const activeQuery = useActiveSociety();
  const active = activeQuery.data?.activeSociety ?? null;
  const societyId = active?.society.id ?? null;
  const role = active?.membership.role ?? null;
  const canCreate = role === 'resident' || role === 'admin';

  const householdsQuery = useHouseholds(societyId, Boolean(societyId));
  const households = householdsQuery.data?.households ?? [];

  const activeOffline =
    activeQuery.error instanceof ApiError && activeQuery.error.code === 'NETWORK_ERROR';
  const listOffline =
    householdsQuery.error instanceof ApiError && householdsQuery.error.code === 'NETWORK_ERROR';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <HouseholdTopBar title="Households" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.headerRow}>
          <View style={styles.headerCopy}>
            <AppText variant="overline" tone="primary">
              HOUSEHOLD
            </AppText>
            <AppText variant="title">Your home in this society</AppText>
            <AppText variant="body" tone="muted">
              Households group the people a cook will prepare meals for. Everything here is scoped
              to your active society.
            </AppText>
          </View>
          {households.length > 0 ? (
            <Badge label={`${households.length} TOTAL`} tone="neutral" />
          ) : null}
        </View>

        {activeQuery.isPending ? (
          <LoadingState label="Loading your society…" />
        ) : activeQuery.isError ? (
          <ErrorState
            title={activeOffline ? "You're offline" : 'Society could not load'}
            message={
              activeOffline
                ? 'Reconnect to the internet, then try again.'
                : errorMessage(activeQuery.error)
            }
            actionLabel="Try again"
            onRetry={() => void activeQuery.refetch()}
          />
        ) : !active || !societyId ? (
          <EmptyState
            icon={Building2}
            title="No active society"
            message="Select an active society before managing households."
            action={
              <Button
                label="Go to societies"
                variant="secondary"
                size="sm"
                fullWidth={false}
                onPress={() => router.push('/(tabs)/society')}
              />
            }
          />
        ) : !canCreate ? (
          <EmptyState
            icon={Home}
            title="Households are managed by residents"
            message="Cooks do not have household access. When you are assigned to a household, that access will appear through your cooking assignments."
          />
        ) : householdsQuery.isPending ? (
          <LoadingState label="Loading households…" />
        ) : householdsQuery.isError ? (
          <ErrorState
            title={listOffline ? "You're offline" : 'Households could not load'}
            message={
              listOffline
                ? 'Reconnect to the internet, then try again.'
                : householdErrorMessage(
                    householdsQuery.error instanceof ApiError
                      ? householdsQuery.error.code
                      : undefined,
                  )
            }
            actionLabel="Try again"
            onRetry={() => void householdsQuery.refetch()}
          />
        ) : households.length === 0 ? (
          <EmptyState
            icon={Home}
            title="No households yet"
            message="Create your household to record who lives with you. You will become its first owner."
            action={
              <Button
                label="Create household"
                size="sm"
                fullWidth={false}
                leftIcon={<Plus size={16} color={colors.white} />}
                onPress={() => router.push('/household/new')}
              />
            }
          />
        ) : (
          <View style={styles.section}>
            <SectionHeader
              overline="ACTIVE HOUSEHOLDS"
              title="Households"
              description="Open a household to view details, manage members or archive it."
            />
            <View style={styles.list}>
              {households.map((household) => (
                <HouseholdCard
                  key={household.id}
                  household={household}
                  onPress={() =>
                    router.push({
                      pathname: '/household/[householdId]',
                      params: { householdId: household.id },
                    })
                  }
                />
              ))}
            </View>
            <Button
              label="Create another household"
              variant="secondary"
              leftIcon={<Plus size={16} color={colors.ink} />}
              onPress={() => router.push('/household/new')}
            />
          </View>
        )}

        <Card tone="muted">
          <AppText variant="caption" tone="muted">
            Only active residents and society administrators can create households. Only active
            society residents can be added as household members. The server enforces these rules on
            every request.
          </AppText>
        </Card>
      </ScrollView>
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
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  headerCopy: {
    flex: 1,
    gap: spacing.xs,
  },
  section: {
    gap: spacing.md,
  },
  list: {
    gap: spacing.md,
  },
});
