import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Building2 } from 'lucide-react-native';

import { AppText, Button, Card, ErrorState, Input, LoadingState } from '@/components/ui';
import { ApiError, errorMessage } from '@/lib/api/client';
import { colors, radii, spacing } from '@/lib/theme';
import { HouseholdTopBar } from '@/features/household/components/household-top-bar';
import { householdErrorMessage } from '@/features/household/permissions';
import { useCreateHousehold } from '@/features/household/queries';
import { useActiveSociety } from '@/features/society/queries';

export default function NewHouseholdScreen() {
  const router = useRouter();
  const activeQuery = useActiveSociety();
  const active = activeQuery.data?.activeSociety ?? null;
  const societyId = active?.society.id ?? null;
  const role = active?.membership.role ?? null;
  const canCreate = role === 'resident' || role === 'admin';

  const createHousehold = useCreateHousehold(societyId ?? '');

  const [name, setName] = useState('');
  const [unitLabel, setUnitLabel] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);

  const offline =
    createHousehold.error instanceof ApiError && createHousehold.error.code === 'NETWORK_ERROR';

  function handleSubmit() {
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setNameError('Enter a household name of at least 2 characters.');
      return;
    }
    setNameError(null);
    createHousehold.mutate(
      {
        name: trimmed,
        unitLabel: unitLabel.trim() ? unitLabel.trim() : null,
        addressLine: addressLine.trim() ? addressLine.trim() : null,
      },
      {
        onSuccess: (payload) => {
          router.replace({
            pathname: '/household/[householdId]',
            params: { householdId: payload.household.id },
          });
        },
      },
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <HouseholdTopBar title="New household" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {activeQuery.isPending ? (
          <LoadingState label="Loading your society…" />
        ) : activeQuery.isError ? (
          <ErrorState
            title="Society could not load"
            message={errorMessage(activeQuery.error)}
            actionLabel="Try again"
            onRetry={() => void activeQuery.refetch()}
          />
        ) : !active || !societyId ? (
          <ErrorState
            title="No active society"
            message="Select an active society before creating a household."
            actionLabel="Go to societies"
            onRetry={() => router.push('/(tabs)/society')}
          />
        ) : !canCreate ? (
          <ErrorState
            title="Not available for cooks"
            message="Households are created by residents and society administrators."
          />
        ) : (
          <>
            <Card>
              <View style={styles.heroRow}>
                <View style={styles.icon}>
                  <Building2 size={20} color={colors.primary} />
                </View>
                <View style={styles.heroCopy}>
                  <AppText variant="heading">Set up your household</AppText>
                  <AppText variant="caption" tone="muted">
                    You will become the first owner of {active.society.name} household.
                  </AppText>
                </View>
              </View>
            </Card>

            <Card title="Household details" subtitle="All fields except the name are optional.">
              <Input
                label="Household name"
                placeholder="e.g. Sharma family"
                value={name}
                onChangeText={setName}
                error={nameError ?? undefined}
                editable={!createHousehold.isPending}
                autoCapitalize="words"
                maxLength={120}
              />
              <Input
                label="Unit label"
                placeholder="e.g. B-402"
                value={unitLabel}
                onChangeText={setUnitLabel}
                editable={!createHousehold.isPending}
                autoCapitalize="characters"
                maxLength={60}
              />
              <Input
                label="Address line"
                placeholder="Optional address within the society"
                value={addressLine}
                onChangeText={setAddressLine}
                editable={!createHousehold.isPending}
                maxLength={240}
              />
            </Card>

            {createHousehold.error ? (
              <View style={styles.errorBanner} accessibilityRole="alert">
                <AppText variant="caption" tone="danger">
                  {offline
                    ? 'You appear to be offline. The household was not created.'
                    : householdErrorMessage(
                        createHousehold.error instanceof ApiError
                          ? createHousehold.error.code
                          : undefined,
                      )}
                </AppText>
              </View>
            ) : null}

            <Button
              label="Create household"
              loading={createHousehold.isPending}
              onPress={handleSubmit}
            />
            <Button
              label="Cancel"
              variant="ghost"
              disabled={createHousehold.isPending}
              onPress={() => router.back()}
            />
          </>
        )}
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
  heroRow: {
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
  heroCopy: {
    flex: 1,
    gap: 2,
  },
  errorBanner: {
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: '#F3D2CD',
  },
});
