import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CheckCircle2 } from 'lucide-react-native';
import type { Invitation, Role } from '@smartcook/contracts';

import { AppText, Button, Input } from '@/components/ui';
import { ApiError } from '@/lib/api/client';
import { colors, radii, spacing } from '@/lib/theme';

import { useCreateInvitation } from '../queries';
import { buildInviteLink } from '../invite-link';
import { resolveInviteScheme } from '../invite-scheme';
import {
  invitationErrorMessage,
  invitationRoleOptions,
  isProductionBuild,
  shouldShowDevelopmentToken,
} from '../invitations';
import { InviteShare } from './invite-share';
import { RolePicker } from './role-picker';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface InvitationFormProps {
  societyId: string;
  actorRole: Role | null;
}

export function InvitationForm({ societyId, actorRole }: InvitationFormProps) {
  const createInvitation = useCreateInvitation(societyId);
  const roleOptions = invitationRoleOptions(actorRole);

  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>(roleOptions[0] ?? 'resident');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [created, setCreated] = useState<Invitation | null>(null);

  const showDevelopmentToken = created
    ? shouldShowDevelopmentToken(created, { isProduction: isProductionBuild() })
    : false;
  const shareLink =
    created && showDevelopmentToken && created.developmentToken
      ? buildInviteLink(
          {
            societyId: created.societyId,
            invitationId: created.id,
            token: created.developmentToken,
          },
          resolveInviteScheme(),
        )
      : null;

  function handleSubmit() {
    const trimmed = email.trim();
    if (!EMAIL_PATTERN.test(trimmed)) {
      setEmailError('Enter a valid email address.');
      return;
    }
    setEmailError(null);
    createInvitation.mutate(
      { email: trimmed, intendedRole: role },
      {
        onSuccess: (result) => {
          setCreated(result.invitation);
          setEmail('');
          setRole(roleOptions[0] ?? 'resident');
        },
      },
    );
  }

  const error = createInvitation.error;

  return (
    <View style={styles.container}>
      <Input
        label="Invitee email"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        placeholder="neighbour@example.com"
        value={email}
        onChangeText={setEmail}
        error={emailError ?? undefined}
        editable={!createInvitation.isPending}
      />

      <View style={styles.roleGroup}>
        <AppText variant="caption" tone="muted">
          Intended role
        </AppText>
        <RolePicker
          value={role}
          onChange={setRole}
          roles={roleOptions}
          disabled={createInvitation.isPending}
        />
      </View>

      {error ? (
        <AppText variant="caption" tone="danger">
          {invitationErrorMessage(error instanceof ApiError ? error.code : undefined)}
        </AppText>
      ) : null}

      <Button
        label="Create invitation"
        size="sm"
        loading={createInvitation.isPending}
        onPress={handleSubmit}
      />

      {created && shareLink ? (
        <InviteShare
          link={shareLink}
          token={created.developmentToken ?? ''}
          email={created.normalizedEmail}
          onDismiss={() => setCreated(null)}
        />
      ) : created ? (
        <View style={styles.successRow} accessibilityRole="alert">
          <CheckCircle2 size={18} color={colors.success} />
          <AppText variant="caption" tone="primary" style={styles.successText}>
            Invitation created for {created.normalizedEmail}. Email delivery is not available yet,
            so no message was sent.
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  roleGroup: {
    gap: spacing.xs,
  },
  successRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: '#CDE7D8',
  },
  successText: {
    flex: 1,
  },
});
