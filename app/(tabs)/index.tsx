import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { CheckCircle2, CookingPot, Sparkles } from 'lucide-react-native';

import { AppText, Badge, Card, Divider, SectionHeader, StatTile } from '@/components/ui';
import { CapabilityRow } from '@/features/home/components/capability-row';
import { RoleCard } from '@/features/home/components/role-card';
import { capabilitySummaries, foundationChecks, roleSummaries } from '@/features/home/content';
import { apiEnvironment } from '@/lib/config/env';
import { colors, radii, spacing } from '@/lib/theme';

export default function HomeScreen() {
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
          <Badge label="M0 FOUNDATION" tone="accent" />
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
              ONE HOUSEHOLD AT A TIME
            </AppText>
          </View>
          <AppText variant="display" tone="inverse">
            Good food starts in your own kitchen.
          </AppText>
          <AppText variant="body" style={styles.heroBody}>
            Residents book trusted cooks for their own home. Cooks bring the labour, households
            bring the groceries, kitchen and instructions. No common kitchen, no centralised
            distribution.
          </AppText>
          <View style={styles.heroTiles}>
            <View style={styles.heroTile}>
              <AppText variant="overline" style={styles.heroTileLabel}>
                PLATFORM
              </AppText>
              <AppText variant="bodyStrong" style={styles.heroTileValue}>
                Android-first
              </AppText>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroTile}>
              <AppText variant="overline" style={styles.heroTileLabel}>
                ACCESS
              </AppText>
              <AppText variant="bodyStrong" style={styles.heroTileValue}>
                3 roles
              </AppText>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroTile}>
              <AppText variant="overline" style={styles.heroTileLabel}>
                SCHEDULING
              </AppText>
              <AppText variant="bodyStrong" style={styles.heroTileValue}>
                Constraint-led
              </AppText>
            </View>
          </View>
        </LinearGradient>

        <View style={styles.section}>
          <SectionHeader
            overline="WHO IT SERVES"
            title="One platform, three clear roles"
            description="Every screen and permission will be shaped around the person using it."
          />
          <View style={styles.roleList}>
            {roleSummaries.map((role) => (
              <RoleCard key={role.key} role={role} />
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Card
            title="Designed around real constraints"
            subtitle="The scheduling engine treats these as first-class rules, not afterthoughts."
          >
            <View style={styles.capabilityList}>
              {capabilitySummaries.map((capability) => (
                <CapabilityRow key={capability.key} capability={capability} />
              ))}
            </View>
          </Card>
        </View>

        <View style={styles.section}>
          <Card
            title="Foundation status"
            subtitle="M0 establishes the shell, boundaries and verification rails. No booking features are live yet."
          >
            <View style={styles.checkList}>
              {foundationChecks.map((check) => (
                <View key={check.key} style={styles.checkRow}>
                  <CheckCircle2 size={18} color={colors.success} />
                  <View style={styles.checkCopy}>
                    <AppText variant="bodyStrong">{check.label}</AppText>
                    <AppText variant="caption" tone="muted">
                      {check.detail}
                    </AppText>
                  </View>
                </View>
              ))}
            </View>
            <Divider />
            <View style={styles.apiRow}>
              <View style={styles.checkCopy}>
                <AppText variant="bodyStrong">API connection</AppText>
                <AppText variant="caption" tone="muted">
                  Configured through EXPO_PUBLIC_API_URL. No URL is hardcoded in the app.
                </AppText>
              </View>
              <Badge
                label={apiEnvironment.isConfigured ? 'CONFIGURED' : 'URL NEEDED'}
                tone={apiEnvironment.isConfigured ? 'success' : 'warning'}
              />
            </View>
            {!apiEnvironment.isConfigured ? (
              <AppText variant="caption" tone="subtle">
                {apiEnvironment.error}
              </AppText>
            ) : null}
          </Card>
        </View>

        <View style={styles.section}>
          <Card tone="muted" title="What comes next">
            <AppText variant="body" tone="muted">
              M1 adds identity, society membership and role-based access. Authentication and booking
              flows are intentionally not part of this build.
            </AppText>
            <View style={styles.statRow}>
              <StatTile label="BUILD" value="M0" tone="neutral" />
              <StatTile label="NEXT" value="M1" tone="accent" />
              <StatTile label="BOOKING" value="Not live" tone="warning" />
            </View>
          </Card>
        </View>

        <AppText variant="caption" tone="subtle" center style={styles.footer}>
          Smart Shared Cook Management Platform · Foundation build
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
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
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
  roleList: {
    gap: spacing.sm,
  },
  capabilityList: {
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  checkList: {
    gap: spacing.md,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  checkCopy: {
    flex: 1,
    gap: 2,
  },
  apiRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  statRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  footer: {
    marginTop: spacing.sm,
  },
});
