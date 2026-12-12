import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Building2, CheckCircle2, Home, MapPin, WifiOff } from 'lucide-react-native';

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
import { colors, radii, spacing } from '@/lib/theme';
import { SocietyRow } from '@/features/society/components/society-row';
import { membershipStatusTone, roleLabel, societyLocation } from '@/features/society/selection';
import { useSocietySelection } from '@/features/society/use-society-selection';

export default function SocietyScreen() {
  const router = useRouter();
  const { societies, active, isLoading, isError, error, selectMutation, refetch, autoSelecting } =
    useSocietySelection();
  const [switchedName, setSwitchedName] = useState<string | null>(null);

  const offline = error instanceof ApiError && error.code === 'NETWORK_ERROR';
  const switchError = selectMutation.error;
  const switchOffline = switchError instanceof ApiError && switchError.code === 'NETWORK_ERROR';

  function handleSwitch(societyId: string, name: string) {
    setSwitchedName(null);
    selectMutation.mutate(societyId, {
      onSuccess: () => setSwitchedName(name),
    });
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.headerRow}>
          <View style={styles.headerCopy}>
            <AppText variant="overline" tone="primary">
              SOCIETY ACCESS
            </AppText>
            <AppText variant="title">Your societies</AppText>
            <AppText variant="body" tone="muted">
              Switch the society that society-scoped features operate in.
            </AppText>
          </View>
          <Badge label={`${societies.length} TOTAL`} tone="neutral" />
        </View>

        {isLoading ? (
          <LoadingState label="Loading your societies…" />
        ) : isError && societies.length === 0 ? (
          <ErrorState
            title={offline ? "You're offline" : 'Societies could not load'}
            message={offline ? 'Reconnect to the internet, then try again.' : errorMessage(error)}
            actionLabel="Try again"
            onRetry={() => void refetch()}
          />
        ) : (
          <>
            {switchedName ? (
              <View style={styles.successBanner} accessibilityRole="alert">
                <CheckCircle2 size={18} color={colors.success} />
                <AppText variant="caption" tone="primary" style={styles.bannerText}>
                  Now using {switchedName}.
                </AppText>
              </View>
            ) : null}

            {switchError ? (
              <View style={styles.errorBanner} accessibilityRole="alert">
                <WifiOff size={18} color={colors.danger} />
                <AppText variant="caption" tone="danger" style={styles.bannerText}>
                  {switchOffline
                    ? 'You appear to be offline. Your previous society is unchanged.'
                    : `Could not switch society. ${errorMessage(switchError)}`}
                </AppText>
              </View>
            ) : null}

            {autoSelecting ? (
              <Card tone="muted">
                <AppText variant="caption" tone="muted">
                  Setting your society…
                </AppText>
              </Card>
            ) : null}

            <Card
              title="Active society"
              subtitle="Society-scoped screens and requests use this society."
            >
              {active ? (
                <>
                  <View style={styles.activeRow}>
                    <View style={styles.activeIcon}>
                      <Building2 size={20} color={colors.primary} />
                    </View>
                    <View style={styles.activeCopy}>
                      <AppText variant="heading">{active.society.name}</AppText>
                      <View style={styles.locationRow}>
                        <MapPin size={13} color={colors.inkSubtle} />
                        <AppText variant="caption" tone="muted">
                          {societyLocation(active)}
                        </AppText>
                      </View>
                    </View>
                    <Badge label="ACTIVE" tone="success" />
                  </View>
                  <View style={styles.badgeRow}>
                    <Badge label={roleLabel(active.membership.role).toUpperCase()} tone="neutral" />
                    <Badge
                      label={active.membership.status.toUpperCase()}
                      tone={membershipStatusTone(active.membership.status)}
                    />
                  </View>
                </>
              ) : (
                <AppText variant="body" tone="muted">
                  No active society selected yet. Choose one of your societies below to continue.
                </AppText>
              )}
            </Card>

            {active ? (
              <Card
                title="Households"
                subtitle="Manage the household a cook will prepare meals for."
              >
                <View style={styles.householdRow}>
                  <View style={styles.activeIcon}>
                    <Home size={20} color={colors.primary} />
                  </View>
                  <AppText variant="body" tone="muted" style={styles.bannerText}>
                    Set up your household, add the people who live with you and keep your details up
                    to date.
                  </AppText>
                </View>
                <Button
                  label="Open households"
                  variant="secondary"
                  leftIcon={<Home size={16} color={colors.ink} />}
                  onPress={() => router.push('/household')}
                />
              </Card>
            ) : null}

            {societies.length === 0 ? (
              <EmptyState
                icon={Building2}
                title="No societies yet"
                message="Your account exists, but you are not a member of any society. A society admin must invite you and you must accept before society features become available."
              />
            ) : (
              <View style={styles.listSection}>
                <SectionHeader
                  overline="MEMBERSHIPS"
                  title="Available societies"
                  description="Only societies where your membership is active can be selected."
                />
                <View style={styles.list}>
                  {societies.map((access) => (
                    <SocietyRow
                      key={access.society.id}
                      access={access}
                      isActive={active?.society.id === access.society.id}
                      isSwitching={
                        selectMutation.isPending && selectMutation.variables === access.society.id
                      }
                      onSwitch={(societyId) => handleSwitch(societyId, access.society.name)}
                      onOpen={(societyId) =>
                        router.push({
                          pathname: '/society/[societyId]',
                          params: { societyId },
                        })
                      }
                    />
                  ))}
                </View>
              </View>
            )}

            <AppText variant="caption" tone="subtle" center style={styles.footer}>
              Roles and permissions are enforced by the server. This screen only offers switching to
              societies where you hold an active membership.
            </AppText>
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
    paddingTop: spacing.sm,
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
  activeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  activeIcon: {
    width: 42,
    height: 42,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeCopy: {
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
  householdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  listSection: {
    gap: spacing.md,
  },
  list: {
    gap: spacing.md,
  },
  footer: {
    marginTop: spacing.sm,
  },
});
