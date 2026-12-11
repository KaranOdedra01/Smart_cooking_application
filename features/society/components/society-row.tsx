import { StyleSheet, View } from 'react-native';
import { Building2, MapPin } from 'lucide-react-native';

import { AppText, Badge, Button, Card } from '@/components/ui';
import { colors, radii, spacing } from '@/lib/theme';
import type { SocietyAccess } from '@smartcook/contracts';

import {
  isSelectableSociety,
  membershipStatusTone,
  roleLabel,
  societyLocation,
} from '../selection';

export interface SocietyRowProps {
  access: SocietyAccess;
  isActive: boolean;
  isSwitching: boolean;
  onSwitch: (societyId: string) => void;
  onOpen: (societyId: string) => void;
}

export function SocietyRow({ access, isActive, isSwitching, onSwitch, onOpen }: SocietyRowProps) {
  const selectable = isSelectableSociety(access);
  const membershipLabel = access.membership.status.toUpperCase();

  return (
    <Card tone={isActive ? 'accent' : 'default'}>
      <View style={styles.headerRow}>
        <View style={styles.icon}>
          <Building2 size={20} color={colors.primary} />
        </View>
        <View style={styles.copy}>
          <AppText variant="heading">{access.society.name}</AppText>
          <View style={styles.locationRow}>
            <MapPin size={13} color={colors.inkSubtle} />
            <AppText variant="caption" tone="muted">
              {societyLocation(access)}
            </AppText>
          </View>
        </View>
        {isActive ? <Badge label="ACTIVE" tone="success" /> : null}
      </View>

      <View style={styles.badges}>
        <Badge label={roleLabel(access.membership.role).toUpperCase()} tone="neutral" />
        <Badge label={membershipLabel} tone={membershipStatusTone(access.membership.status)} />
      </View>

      {!selectable ? (
        <AppText variant="caption" tone="muted">
          {access.society.status !== 'active'
            ? `This society is ${access.society.status} and cannot be activated.`
            : `Your membership is ${access.membership.status} and cannot be activated.`}
        </AppText>
      ) : isActive ? null : (
        <Button
          label="Switch to this society"
          variant="secondary"
          size="sm"
          loading={isSwitching}
          onPress={() => onSwitch(access.society.id)}
        />
      )}

      <Button
        label="View details"
        variant="ghost"
        size="sm"
        onPress={() => onOpen(access.society.id)}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  icon: {
    width: 42,
    height: 42,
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
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
});
