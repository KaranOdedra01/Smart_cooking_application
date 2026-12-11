import { StyleSheet, View } from 'react-native';
import { Mail, XCircle } from 'lucide-react-native';
import type { Invitation } from '@smartcook/contracts';

import { AppText, Badge, Button, Card } from '@/components/ui';
import { colors, radii, spacing } from '@/lib/theme';

import { roleLabel } from '../selection';
import {
  canRevokeInvitation,
  formatExpiry,
  invitationStatusLabel,
  invitationStatusTone,
} from '../invitations';

export interface InvitationRowProps {
  invitation: Invitation;
  busy: boolean;
  onRevoke: (invitation: Invitation) => void;
  now?: number;
}

export function InvitationRow({ invitation, busy, onRevoke, now }: InvitationRowProps) {
  return (
    <Card>
      <View style={styles.headerRow}>
        <View style={styles.icon}>
          <Mail size={18} color={colors.primary} />
        </View>
        <View style={styles.copy}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {invitation.normalizedEmail}
          </AppText>
          <AppText variant="caption" tone="muted">
            {formatExpiry(invitation.expiresAt, now)}
          </AppText>
        </View>
      </View>

      <View style={styles.badges}>
        <Badge label={roleLabel(invitation.intendedRole).toUpperCase()} tone="neutral" />
        <Badge
          label={invitationStatusLabel(invitation.status).toUpperCase()}
          tone={invitationStatusTone(invitation.status)}
        />
      </View>

      {canRevokeInvitation(invitation) ? (
        <Button
          label="Revoke invitation"
          variant="danger"
          size="sm"
          loading={busy}
          leftIcon={<XCircle size={16} color={colors.danger} />}
          onPress={() => onRevoke(invitation)}
        />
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
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
});
