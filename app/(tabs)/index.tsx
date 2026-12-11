import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import {
  BadgeCheck,
  Building2,
  CookingPot,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react-native';

import {
  AppText,
  Badge,
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  LoadingState,
  SectionHeader,
} from '@/components/ui';
import * as authApi from '@/lib/api/auth-api';
import { ApiError, errorMessage } from '@/lib/api/client';
import { useAuthStore } from '@/lib/auth/store';
import { apiEnvironment } from '@/lib/config/env';
import { colors, radii, spacing } from '@/lib/theme';
import type { MembershipSummary } from '@/features/auth/types';
import { ActiveSocietyIndicator } from '@/features/society/components/active-society-indicator';

function roleLabel(role: MembershipSummary['role']): string {
  if (role === 'admin') return 'SOCIETY ADMIN';
  if (role === 'cook') return 'COOK';
  return 'RESIDENT';
}

function statusTone(status: MembershipSummary['status']) {
  if (status === 'active') return 'success' as const;
  if (status === 'pending') return 'warning' as const;
  return 'danger' as const;
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function HomeScreen() {
  const user = useAuthStore((state) => state.user);
  const memberships = useAuthStore((state) => state.memberships);
  const accessToken = useAuthStore((state) => state.accessToken);
  const logout = useAuthStore((state) => state.logout);
  const logoutAll = useAuthStore((state) => state.logoutAll);
  const refreshSession = useAuthStore((state) => state.refreshSession);
  const pendingAction = useAuthStore((state) => state.pendingAction);

  const meQuery = useQuery({
    queryKey: ['auth-me', accessToken],
    queryFn: async () => {
      if (!accessToken) {
        throw new ApiError({ message: 'Not signed in', code: 'UNAUTHORIZED', status: 401 });
      }
      try {
        return await authApi.me(accessToken);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          const nextToken = await refreshSession();
          if (nextToken) {
            return authApi.me(nextToken);
          }
        }
        throw error;
      }
    },
    enabled: Boolean(accessToken),
    retry: (failureCount, error) =>
      !(error instanceof ApiError && error.status === 401) && failureCount < 1,
  });

  const verifiedMemberships = meQuery.data?.memberships ?? memberships;
  const firstName = user?.fullName.split(' ')[0] ?? 'there';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.brandRow}>
          <View style={styles.brand}>
            <View style={styles.logo}>
              <CookingPot size={22} color={colors.white} />
            </View>
            <View>
              <AppText variant="bodyStrong">Smart Shared Cook</AppText>
              <AppText variant="caption" tone="subtle">
                Society cooking network
              </AppText>
            </View>
          </View>
          <Badge label="M1.1 SECURE AUTH" tone="success" />
        </View>

        <LinearGradient
          colors={[colors.primary, '#123D2B']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.heroBadge}>
            <Sparkles size={14} color={colors.white} />
            <AppText variant="overline" style={styles.heroBadgeText}>
              SIGNED IN SECURELY
            </AppText>
          </View>
          <AppText variant="display" tone="inverse">
            Welcome back, {firstName}.
          </AppText>
          <AppText variant="body" style={styles.heroBody}>
            {user?.email ?? 'Your account'} is signed in. Access tokens stay in memory and refresh
            tokens are kept in the device secure store.
          </AppText>
          <View style={styles.heroTiles}>
            <View style={styles.heroTile}>
              <AppText variant="overline" style={styles.heroTileLabel}>
                ACCOUNT
              </AppText>
              <AppText variant="bodyStrong" style={styles.heroTileValue}>
                {user?.status ? user.status.toUpperCase() : 'ACTIVE'}
              </AppText>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroTile}>
              <AppText variant="overline" style={styles.heroTileLabel}>
                MEMBERSHIPS
              </AppText>
              <AppText variant="bodyStrong" style={styles.heroTileValue}>
                {verifiedMemberships.length}
              </AppText>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroTile}>
              <AppText variant="overline" style={styles.heroTileLabel}>
                SESSION
              </AppText>
              <AppText variant="bodyStrong" style={styles.heroTileValue}>
                Rotating
              </AppText>
            </View>
          </View>
        </LinearGradient>

        <ActiveSocietyIndicator />

        <View style={styles.section}>
          <SectionHeader
            overline="YOUR ACCOUNT"
            title="Identity and access"
            description="Global identity stays separate from each society membership."
          />

          <Card>
            {meQuery.isPending ? (
              <LoadingState label="Verifying your session…" compact />
            ) : meQuery.isError ? (
              <ErrorState
                title="Session could not be verified"
                message={errorMessage(meQuery.error)}
                actionLabel="Check again"
                onRetry={() => void meQuery.refetch()}
              />
            ) : (
              <>
                <View style={styles.verifiedRow}>
                  <View style={styles.verifiedIcon}>
                    <BadgeCheck size={20} color={colors.success} />
                  </View>
                  <View style={styles.verifiedCopy}>
                    <AppText variant="bodyStrong">Server-verified session</AppText>
                    <AppText variant="caption" tone="muted">
                      The API confirmed your account and session on this device.
                    </AppText>
                  </View>
                </View>
                <Divider />
                <View style={styles.detailRow}>
                  <AppText variant="caption" tone="muted">
                    Full name
                  </AppText>
                  <AppText variant="bodyStrong">{user?.fullName ?? '—'}</AppText>
                </View>
                <View style={styles.detailRow}>
                  <AppText variant="caption" tone="muted">
                    Email
                  </AppText>
                  <AppText variant="bodyStrong">{user?.email ?? '—'}</AppText>
                </View>
                <View style={styles.detailRow}>
                  <AppText variant="caption" tone="muted">
                    Member since
                  </AppText>
                  <AppText variant="bodyStrong">
                    {user?.createdAt ? formatDate(user.createdAt) : '—'}
                  </AppText>
                </View>
              </>
            )}
          </Card>
        </View>

        <View style={styles.section}>
          <Card
            title="Society memberships"
            subtitle="A role is only valid inside the society that grants it."
          >
            {verifiedMemberships.length === 0 ? (
              <EmptyState
                title="No society membership yet"
                message="Your account exists. A society admin must grant an active membership before society-scoped features become available."
              />
            ) : (
              <View style={styles.membershipList}>
                {verifiedMemberships.map((membership) => (
                  <View key={membership.id} style={styles.membership}>
                    <View style={styles.membershipIcon}>
                      <Building2 size={18} color={colors.primary} />
                    </View>
                    <View style={styles.membershipCopy}>
                      <View style={styles.membershipTitleRow}>
                        <AppText variant="bodyStrong">{roleLabel(membership.role)}</AppText>
                        <Badge
                          label={membership.status.toUpperCase()}
                          tone={statusTone(membership.status)}
                        />
                      </View>
                      <AppText variant="caption" tone="muted">
                        Society {membership.societyId.slice(-8).toUpperCase()} · verified from your
                        membership record
                      </AppText>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </Card>
        </View>

        <View style={styles.section}>
          <SectionHeader
            overline="SESSION SECURITY"
            title="Control every session"
            description="Signing out revokes this device. Signing out everywhere revokes every device."
          />
          <Card>
            <View style={styles.securityRow}>
              <View style={styles.securityIcon}>
                <ShieldCheck size={18} color={colors.primary} />
              </View>
              <View style={styles.securityCopy}>
                <AppText variant="bodyStrong">Short-lived access tokens</AppText>
                <AppText variant="caption" tone="muted">
                  Access tokens are held in memory only and expire quickly.
                </AppText>
              </View>
            </View>
            <View style={styles.securityRow}>
              <View style={styles.securityIcon}>
                <RefreshCw size={18} color={colors.primary} />
              </View>
              <View style={styles.securityCopy}>
                <AppText variant="bodyStrong">Rotating refresh tokens</AppText>
                <AppText variant="caption" tone="muted">
                  Each refresh rotates the token. Reuse revokes the entire token family.
                </AppText>
              </View>
            </View>
            <View style={styles.securityRow}>
              <View style={styles.securityIcon}>
                <Smartphone size={18} color={colors.primary} />
              </View>
              <View style={styles.securityCopy}>
                <AppText variant="bodyStrong">Secure device storage</AppText>
                <AppText variant="caption" tone="muted">
                  The refresh token is stored with expo-secure-store, never AsyncStorage.
                </AppText>
              </View>
            </View>
            <Divider />
            <View style={styles.actions}>
              <Button
                label="Sign out"
                variant="secondary"
                leftIcon={<LogOut size={16} color={colors.ink} />}
                loading={pendingAction === 'logout'}
                onPress={() => void logout()}
              />
              <Button
                label="Sign out of all devices"
                variant="danger"
                loading={pendingAction === 'logoutAll'}
                onPress={() => void logoutAll()}
              />
            </View>
          </Card>
        </View>

        <View style={styles.section}>
          <Card tone="muted" title="API connection">
            <View style={styles.apiRow}>
              <AppText variant="caption" tone="muted" style={styles.apiText}>
                {apiEnvironment.isConfigured
                  ? 'The app is configured to reach the Smart Shared Cook API.'
                  : (apiEnvironment.error ?? 'The API address is not configured.')}
              </AppText>
              <Badge
                label={apiEnvironment.isConfigured ? 'CONFIGURED' : 'URL NEEDED'}
                tone={apiEnvironment.isConfigured ? 'success' : 'warning'}
              />
            </View>
          </Card>
        </View>

        <AppText variant="caption" tone="subtle" center style={styles.footer}>
          Authentication foundation · M1.1
        </AppText>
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
    gap: spacing.xl,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
    gap: spacing.sm,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexShrink: 1,
  },
  logo: {
    width: 42,
    height: 42,
    borderRadius: radii.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: {
    borderRadius: radii.xl,
    padding: spacing.xl,
    gap: spacing.md,
    overflow: 'hidden',
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  heroBadgeText: {
    color: colors.white,
    fontSize: 10,
  },
  heroBody: {
    color: 'rgba(255,255,255,0.84)',
  },
  heroTiles: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.18)',
  },
  heroTile: {
    flex: 1,
    gap: 2,
  },
  heroTileLabel: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 9,
  },
  heroTileValue: {
    color: colors.white,
  },
  heroDivider: {
    width: 1,
    height: 30,
    backgroundColor: 'rgba(255,255,255,0.18)',
    marginHorizontal: spacing.sm,
  },
  section: {
    gap: spacing.md,
  },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  verifiedIcon: {
    width: 42,
    height: 42,
    borderRadius: radii.pill,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedCopy: {
    flex: 1,
    gap: 2,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  membershipList: {
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  membership: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  membershipIcon: {
    width: 38,
    height: 38,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  membershipCopy: {
    flex: 1,
    gap: 2,
  },
  membershipTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  securityRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  securityIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  securityCopy: {
    flex: 1,
    gap: 2,
  },
  actions: {
    gap: spacing.sm,
  },
  apiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  apiText: {
    flex: 1,
  },
  footer: {
    marginTop: spacing.sm,
  },
});
