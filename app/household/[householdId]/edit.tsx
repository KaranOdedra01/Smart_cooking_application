import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { AppText, Button, Card, ErrorState, Input, LoadingState } from '@/components/ui';
import { ApiError, errorMessage } from '@/lib/api/client';
import { colors, radii, spacing } from '@/lib/theme';
import { HouseholdTopBar } from '@/features/household/components/household-top-bar';
import { canManageHousehold, householdErrorMessage } from '@/features/household/permissions';
import { useHouseholdDetail, useUpdateHousehold } from '@/features/household/queries';
import { useActiveSociety } from '@/features/society/queries';

export default function EditHouseholdScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ householdId?: string }>();
  const householdId = typeof params.householdId === 'string' ? params.householdId : null;

  const activeQuery = useActiveSociety();
  const societyId = activeQuery.data?.activeSociety?.society.id ?? null;
  const detailQuery = useHouseholdDetail(societyId, householdId);
  const household = detailQuery.data?.household ?? null;

  const updateHousehold = useUpdateHousehold(societyId ?? '', householdId ?? '');

  const [name, setName] = useState('');
  const [unitLabel, setUnitLabel] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (household && !hydrated) {
      setName(household.name);
      setUnitLabel(household.unitLabel ?? '');
      setAddressLine(household.addressLine ?? '');
      setHydrated(true);
    }
  }, [household, hydrated]);

  const offline =
    updateHousehold.error instanceof ApiError && updateHousehold.error.code === 'NETWORK_ERROR';

  function handleSubmit() {
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setNameError('Enter a household name of at least 2 characters.');
      return;
    }
    setNameError(null);
    updateHousehold.mutate(
      {
        name: trimmed,
        unitLabel: unitLabel.trim() ? unitLabel.trim() : null,
        addressLine: addressLine.trim() ? addressLine.trim() : null,
      },
      { onSuccess: () => router.back() },
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <HouseholdTopBar title="Edit household" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {!householdId ? (
          <ErrorState
            title="Household not found"
            message="This household link is invalid."
            actionLabel="Go back"
            onRetry={() => router.back()}
          />
        ) : activeQuery.isPending || detailQuery.isPending ? (
          <LoadingState label="Loading household…" />
        ) : activeQuery.isError || detailQuery.isError ? (
          <ErrorState
            title="Household could not load"
            message={errorMessage(activeQuery.error ?? detailQuery.error)}
            actionLabel="Try again"
            onRetry={() => void detailQuery.refetch()}
          />
        ) : !societyId || !household ? (
          <ErrorState
            title="Household not available"
            message="Select an active society and try again."
            actionLabel="Go back"
            onRetry={() => router.back()}
          />
        ) : !canManageHousehold(household.viewerRole) ? (
          <ErrorState
            title="Not allowed"
            message="Only owners and society administrators can edit this household."
            actionLabel="Go back"
            onRetry={() => router.back()}
          />
        ) : (
          <>
            <Card title="Household details" subtitle="Update the name, unit or address.">
              <Input
                label="Household name"
                value={name}
                onChangeText={setName}
                error={nameError ?? undefined}
                editable={!updateHousehold.isPending}
                autoCapitalize="words"
                maxLength={120}
              />
              <Input
                label="Unit label"
                value={unitLabel}
                onChangeText={setUnitLabel}
                editable={!updateHousehold.isPending}
                autoCapitalize="characters"
                maxLength={60}
              />
              <Input
                label="Address line"
                value={addressLine}
                onChangeText={setAddressLine}
                editable={!updateHousehold.isPending}
                maxLength={240}
              />
            </Card>

            {updateHousehold.error ? (
              <View style={styles.errorBanner} accessibilityRole="alert">
                <AppText variant="caption" tone="danger">
                  {offline
                    ? 'You appear to be offline. The changes were not saved.'
                    : householdErrorMessage(
                        updateHousehold.error instanceof ApiError
                          ? updateHousehold.error.code
                          : undefined,
                      )}
                </AppText>
              </View>
            ) : null}

            <Button
              label="Save changes"
              loading={updateHousehold.isPending}
              onPress={handleSubmit}
            />
            <Button
              label="Cancel"
              variant="ghost"
              disabled={updateHousehold.isPending}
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
  errorBanner: {
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: '#F3D2CD',
  },
});
