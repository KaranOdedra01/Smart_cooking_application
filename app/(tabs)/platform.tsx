import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  BellRing,
  CalendarCog,
  Database,
  ShieldCheck,
  Smartphone,
  Server,
  type LucideIcon,
} from 'lucide-react-native';

import { AppText, Badge, Card, SectionHeader } from '@/components/ui';
import { colors, radii, spacing } from '@/lib/theme';

interface Layer {
  icon: LucideIcon;
  title: string;
  detail: string;
  tag: string;
}

const layers: Layer[] = [
  {
    icon: Smartphone,
    title: 'Mobile application',
    detail: 'Expo Router with role-based route groups, shared theme tokens, and reusable UI.',
    tag: 'Android-first',
  },
  {
    icon: Server,
    title: 'Express API',
    detail:
      'Versioned REST API with validated configuration, structured logging, and health checks.',
    tag: '/api/v1',
  },
  {
    icon: CalendarCog,
    title: 'Scheduling engine',
    detail:
      'A pure package for hard constraints, travel-aware validation, and weighted candidate ranking.',
    tag: 'Independent',
  },
  {
    icon: Database,
    title: 'MongoDB Atlas',
    detail:
      'Global cook identity separated from society-scoped operational data. Guards protect concurrency.',
    tag: 'Source of truth',
  },
  {
    icon: BellRing,
    title: 'Notification worker',
    detail: 'Transactional outbox, reminders, and backup offers processed outside request paths.',
    tag: 'Async',
  },
];

const inScope = [
  'Identity, society membership and role-based access',
  'Verified cook profiles, skills and availability',
  'Travel-aware booking and candidate ranking',
  'Recurring series with bounded materialisation',
  'Cancellation with backup cook allocation',
  'Admin verification, schedule oversight and audit',
];

const outOfScope = [
  'Common kitchen or centralised distribution',
  'Grocery ordering or delivery',
  'Payments, wallets or commission settlement',
  'AI features or predictive menus',
  'Continuous GPS tracking or SMS OTP at MVP',
];

export default function PlatformScreen() {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Badge label="ARCHITECTURE V2" tone="success" />
          <SectionHeader
            overline="PLATFORM BLUEPRINT"
            title="Built for society-scale scheduling"
            description="The MVP stays small and complete while the boundaries leave room for multi-society growth."
          />
        </View>

        <View style={styles.layerList}>
          {layers.map((layer) => {
            const Icon = layer.icon;

            return (
              <View key={layer.title} style={styles.layer}>
                <View style={styles.layerIcon}>
                  <Icon size={19} color={colors.primary} />
                </View>
                <View style={styles.layerCopy}>
                  <View style={styles.layerTitleRow}>
                    <AppText variant="bodyStrong">{layer.title}</AppText>
                    <Badge label={layer.tag.toUpperCase()} tone="neutral" />
                  </View>
                  <AppText variant="caption" tone="muted">
                    {layer.detail}
                  </AppText>
                </View>
              </View>
            );
          })}
        </View>

        <Card
          title="MVP boundary"
          subtitle="One launch society, complete end-to-end workflow, no speculative features."
        >
          <View style={styles.list}>
            {inScope.map((item) => (
              <View key={item} style={styles.listRow}>
                <ShieldCheck size={16} color={colors.success} />
                <AppText variant="caption" style={styles.listText}>
                  {item}
                </AppText>
              </View>
            ))}
          </View>
        </Card>

        <Card tone="muted" title="Intentionally excluded">
          <View style={styles.list}>
            {outOfScope.map((item) => (
              <View key={item} style={styles.listRow}>
                <View style={styles.dot} />
                <AppText variant="caption" tone="muted" style={styles.listText}>
                  {item}
                </AppText>
              </View>
            ))}
          </View>
        </Card>

        <Card title="Scheduling guarantees">
          <View style={styles.guaranteeRow}>
            <AppText variant="bodyStrong">Hard constraints</AppText>
            <AppText variant="caption" tone="muted">
              Availability, breaks, skills, workload limits, travel feasibility, and non-overlap
              eliminate invalid assignments before scoring begins.
            </AppText>
          </View>
          <View style={styles.rule} />
          <View style={styles.guaranteeRow}>
            <AppText variant="bodyStrong">Concurrency</AppText>
            <AppText variant="caption" tone="muted">
              Per-cook day guards use compare-and-set inside MongoDB transactions. The final commit
              revalidates authoritative occurrences.
            </AppText>
          </View>
          <View style={styles.rule} />
          <View style={styles.guaranteeRow}>
            <AppText variant="bodyStrong">Occurrence authority</AppText>
            <AppText variant="caption" tone="muted">
              Each occurrence owns its assigned cook. A recurring series never assumes one cook for
              every visit.
            </AppText>
          </View>
        </Card>

        <AppText variant="caption" tone="subtle" center style={styles.footer}>
          Secure authentication is live. Booking, scheduling and cook availability arrive in later
          milestones.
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
  header: {
    gap: spacing.md,
    paddingTop: spacing.sm,
  },
  layerList: {
    gap: spacing.sm,
  },
  layer: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  layerIcon: {
    width: 38,
    height: 38,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  layerCopy: {
    flex: 1,
    gap: 4,
  },
  layerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  list: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  listText: {
    flex: 1,
  },
  dot: {
    width: 12,
    height: 2,
    borderRadius: radii.pill,
    backgroundColor: colors.inkSubtle,
    marginTop: 8,
    marginLeft: 2,
  },
  guaranteeRow: {
    gap: 2,
  },
  rule: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.sm,
  },
  footer: {
    marginTop: spacing.sm,
  },
});
