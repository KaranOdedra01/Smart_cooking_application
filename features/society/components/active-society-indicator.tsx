import { StyleSheet, View } from 'react-native';
import { Building2, MapPin } from 'lucide-react-native';

import { AppText, Badge, Card } from '@/components/ui';
import { colors, radii, spacing } from '@/lib/theme';

import { useActiveSociety } from '../queries';
import { membershipStatusTone, roleLabel, societyLocation } from '../selection';

/**
 * Compact Home summary of the active society. This is display-only: it never
 * grants access and all authority remains server-enforced.
 */
export function ActiveSocietyIndicator() {
  const query = useActiveSociety();

  if (query.isPending) {
    return (
      <Card tone="muted">
        <AppText variant="caption" tone="muted">
          Checking your active society…
        </AppText>
      </Card>
    );
  }

  if (query.isError) {
    return (
      <Card tone="muted">
        <View style={styles.row}>
          <View style={styles.icon}>
            <Building2 size={18} color={colors.inkSubtle} />
          </View>
          <View style={styles.copy}>
            <AppText variant="bodyStrong">Active society unavailable</AppText>
            <AppText variant="caption" tone="muted">
              Open the Society tab to retry.
            </AppText>
          </View>
        </View>
      </Card>
    );
  }

  const active = query.data?.activeSociety ?? null;

  if (!active) {
    return (
      <Card tone="muted">
        <View style={styles.row}>
          <View style={styles.icon}>
            <Building2 size={18} color={colors.inkSubtle} />
          </View>
          <View style={styles.copy}>
            <AppText variant="bodyStrong">No active society</AppText>
            <AppText variant="caption" tone="muted">
              Open the Society tab to choose one.
            </AppText>
          </View>
        </View>
      </Card>
    );
  }

  return (
    <Card>
      <View style={styles.row}>
        <View style={styles.icon}>
          <Building2 size={18} color={colors.primary} />
        </View>
        <View style={styles.copy}>
          <AppText variant="overline" tone="subtle">
            ACTIVE SOCIETY
          </AppText>
          <AppText variant="bodyStrong">{active.society.name}</AppText>
          <View style={styles.locationRow}>
            <MapPin size={12} color={colors.inkSubtle} />
            <AppText variant="caption" tone="muted">
              {societyLocation(active)}
            </AppText>
          </View>
        </View>
        <View style={styles.badges}>
          <Badge label={roleLabel(active.membership.role).toUpperCase()} tone="neutral" />
          <Badge
            label={active.membership.status.toUpperCase()}
            tone={membershipStatusTone(active.membership.status)}
          />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  icon: {
    width: 38,
    height: 38,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  badges: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
});
