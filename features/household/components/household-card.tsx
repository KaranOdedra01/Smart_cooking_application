import { Pressable, StyleSheet, View } from 'react-native';
import { ChevronRight, Home, MapPin, Users } from 'lucide-react-native';
import type { Household } from '@smartcook/contracts';

import { AppText, Badge, Card } from '@/components/ui';
import { colors, radii, spacing } from '@/lib/theme';

import { householdViewerRoleLabel } from '../permissions';

export interface HouseholdCardProps {
  household: Household;
  onPress: () => void;
}

export function HouseholdCard({ household, onPress }: HouseholdCardProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${household.name}`}
      onPress={onPress}
    >
      <Card>
        <View style={styles.row}>
          <View style={styles.icon}>
            <Home size={20} color={colors.primary} />
          </View>
          <View style={styles.copy}>
            <AppText variant="bodyStrong">{household.name}</AppText>
            <View style={styles.metaRow}>
              <MapPin size={13} color={colors.inkSubtle} />
              <AppText variant="caption" tone="muted">
                {household.unitLabel ? `Unit ${household.unitLabel}` : 'Unit not set'}
              </AppText>
            </View>
            <View style={styles.metaRow}>
              <Users size={13} color={colors.inkSubtle} />
              <AppText variant="caption" tone="muted">
                {household.memberCount} {household.memberCount === 1 ? 'member' : 'members'} ·{' '}
                {household.ownerCount} {household.ownerCount === 1 ? 'owner' : 'owners'}
              </AppText>
            </View>
          </View>
          <ChevronRight size={18} color={colors.inkSubtle} />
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
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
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
  copy: {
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
});
