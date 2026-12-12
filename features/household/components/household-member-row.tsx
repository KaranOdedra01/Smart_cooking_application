import { StyleSheet, View } from 'react-native';
import { UserRound } from 'lucide-react-native';
import type { HouseholdMember } from '@smartcook/contracts';

import { AppText, Badge, Button, Card } from '@/components/ui';
import { colors, radii, spacing } from '@/lib/theme';

import { householdMemberStatusTone, householdRoleLabel } from '../permissions';

export interface HouseholdMemberRowProps {
  member: HouseholdMember;
  canManage: boolean;
  isLastOwner: boolean;
  busy: boolean;
  onChangeRole: (role: 'owner' | 'member') => void;
  onRemove: () => void;
}

export function HouseholdMemberRow({
  member,
  canManage,
  isLastOwner,
  busy,
  onChangeRole,
  onRemove,
}: HouseholdMemberRowProps) {
  const nextRole = member.role === 'owner' ? 'member' : 'owner';
  const roleLocked = member.role === 'owner' && isLastOwner;

  return (
    <Card>
      <View style={styles.headerRow}>
        <View style={styles.icon}>
          <UserRound size={18} color={colors.primary} />
        </View>
        <View style={styles.copy}>
          <AppText variant="bodyStrong">{member.fullName}</AppText>
          <AppText variant="caption" tone="muted">
            {member.email}
          </AppText>
        </View>
        <View style={styles.badges}>
          <Badge label={householdRoleLabel(member.role).toUpperCase()} tone="neutral" />
          <Badge
            label={member.status.toUpperCase()}
            tone={householdMemberStatusTone(member.status)}
          />
        </View>
      </View>

      {canManage ? (
        <View style={styles.actions}>
          <Button
            label={nextRole === 'owner' ? 'Make owner' : 'Make member'}
            variant="secondary"
            size="sm"
            fullWidth={false}
            disabled={busy || roleLocked}
            onPress={() => onChangeRole(nextRole)}
          />
          <Button
            label="Remove"
            variant="danger"
            size="sm"
            fullWidth={false}
            disabled={busy || roleLocked}
            onPress={onRemove}
          />
        </View>
      ) : null}

      {canManage && roleLocked ? (
        <AppText variant="caption" tone="subtle">
          This is the last owner. Add or promote another owner before changing this member.
        </AppText>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  badges: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
});
