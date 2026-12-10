import { StyleSheet, View } from 'react-native';
import {
  CalendarCheck2,
  CalendarClock,
  MapPinned,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react-native';

import { AppText } from '@/components/ui';
import { colors, radii, spacing } from '@/lib/theme';
import type { CapabilitySummary } from '../content';

const capabilityIcons: Record<string, LucideIcon> = {
  'verified-network': ShieldCheck,
  'travel-aware': MapPinned,
  recurring: CalendarClock,
  'backup-cover': CalendarCheck2,
};

export interface CapabilityRowProps {
  capability: CapabilitySummary;
}

export function CapabilityRow({ capability }: CapabilityRowProps) {
  const Icon = capabilityIcons[capability.key] ?? ShieldCheck;

  return (
    <View style={styles.row}>
      <View style={styles.iconWrap}>
        <Icon size={18} color={colors.primary} />
      </View>
      <View style={styles.copy}>
        <AppText variant="bodyStrong">{capability.title}</AppText>
        <AppText variant="caption" tone="muted">
          {capability.description}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'flex-start',
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  copy: {
    flex: 1,
    gap: 2,
    paddingTop: 1,
  },
});
