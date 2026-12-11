import { StyleSheet, View } from 'react-native';
import { ShieldAlert, UserRound } from 'lucide-react-native';

import { AppText, Badge, Button, Card } from '@/components/ui';
import { colors, radii, spacing } from '@/lib/theme';
import type { Role, SocietyMembership } from '@smartcook/contracts';

import { memberActions, statusLabel } from '../membership';
import { membershipStatusTone, roleLabel } from '../selection';
import { RolePicker } from './role-picker';

export interface MembershipRowProps {
  member: SocietyMembership;
  actorUserId: string | null;
  actorRole: Role | null;
  busy: boolean;
  onChangeRole: (member: SocietyMembership, role: Role) => void;
  onSuspend: (member: SocietyMembership) => void;
  onReactivate: (member: SocietyMembership) => void;
  onRemove: (member: SocietyMembership) => void;
}

export function MembershipRow({
  member,
  actorUserId,
  actorRole,
  busy,
  onChangeRole,
  onSuspend,
  onReactivate,
  onRemove,
}: MembershipRowProps) {
  const actions = memberActions(member, actorUserId, actorRole);
  const isCurrentUser = actorUserId !== null && member.userId === actorUserId;
  const roleOptions = (['resident', 'cook', 'admin'] as const).filter(
    (role) => role !== member.role,
  );

  return (
    <Card>
      <View style={styles.headerRow}>
        <View style={styles.icon}>
          <UserRound size={18} color={colors.primary} />
        </View>
        <View style={styles.copy}>
          <AppText variant="bodyStrong">
            {member.fullName}
            {isCurrentUser ? ' (you)' : ''}
          </AppText>
          <AppText variant="caption" tone="muted">
            {member.email}
          </AppText>
        </View>
        <View style={styles.badges}>
          <Badge label={roleLabel(member.role).toUpperCase()} tone="neutral" />
          <Badge
            label={statusLabel(member.status).toUpperCase()}
            tone={membershipStatusTone(member.status)}
          />
        </View>
      </View>

      {isCurrentUser ? (
        <View style={styles.notice}>
          <ShieldAlert size={15} color={colors.inkSubtle} />
          <AppText variant="caption" tone="muted" style={styles.noticeText}>
            You cannot change your own role or status.
          </AppText>
        </View>
      ) : null}

      {actions.canChangeRole ? (
        <View style={styles.actionsBlock}>
          <AppText variant="caption" tone="muted">
            Change role
          </AppText>
          <RolePicker
            value={member.role}
            disabled={busy}
            onChange={(role) => {
              if (roleOptions.includes(role)) {
                onChangeRole(member, role);
              }
            }}
          />
        </View>
      ) : null}

      {actions.canSuspend || actions.canReactivate || actions.canRemove ? (
        <View style={styles.buttonRow}>
          {actions.canSuspend ? (
            <Button
              label="Suspend"
              variant="secondary"
              size="sm"
              fullWidth={false}
              disabled={busy}
              onPress={() => onSuspend(member)}
            />
          ) : null}
          {actions.canReactivate ? (
            <Button
              label="Reactivate"
              variant="primary"
              size="sm"
              fullWidth={false}
              disabled={busy}
              onPress={() => onReactivate(member)}
            />
          ) : null}
          {actions.canRemove ? (
            <Button
              label="Remove"
              variant="danger"
              size="sm"
              fullWidth={false}
              disabled={busy}
              onPress={() => onRemove(member)}
            />
          ) : null}
        </View>
      ) : null}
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
  badges: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  noticeText: {
    flex: 1,
  },
  actionsBlock: {
    gap: spacing.xs,
  },
  buttonRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
