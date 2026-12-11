import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CheckCircle2, Mail, WifiOff } from 'lucide-react-native';
import type { Invitation, Role } from '@smartcook/contracts';

import { AppText, EmptyState, ErrorState, LoadingState, SectionHeader } from '@/components/ui';
import { ApiError, errorMessage } from '@/lib/api/client';
import { colors, radii, spacing } from '@/lib/theme';

import { useRevokeInvitation, useSocietyInvitations } from '../queries';
import { invitationErrorMessage } from '../invitations';
import { ConfirmDialog } from './confirm-dialog';
import { InvitationForm } from './invitation-form';
import { InvitationRow } from './invitation-row';

export interface InvitationSectionProps {
  societyId: string;
  actorRole: Role | null;
}

export function InvitationSection({ societyId, actorRole }: InvitationSectionProps) {
  const invitationsQuery = useSocietyInvitations(societyId);
  const revokeInvitation = useRevokeInvitation(societyId);

  const [pendingRevoke, setPendingRevoke] = useState<Invitation | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const invitations = useMemo(() => {
    const list = invitationsQuery.data?.invitations ?? [];
    return [...list].sort((a, b) => {
      const pendingRank = (invitation: Invitation) => (invitation.status === 'pending' ? 0 : 1);
      if (pendingRank(a) !== pendingRank(b)) {
        return pendingRank(a) - pendingRank(b);
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [invitationsQuery.data]);

  const revokeError = revokeInvitation.error;
  const revokeOffline = revokeError instanceof ApiError && revokeError.code === 'NETWORK_ERROR';

  function handleConfirmRevoke() {
    if (!pendingRevoke) {
      return;
    }
    const target = pendingRevoke;
    revokeInvitation.mutate(target.id, {
      onSuccess: () => {
        setPendingRevoke(null);
        setSuccess(`Invitation for ${target.normalizedEmail} was revoked.`);
      },
      onError: () => setPendingRevoke(null),
    });
  }

  return (
    <View style={styles.section}>
      <SectionHeader
        overline="ADMINISTRATION"
        title="Invitations"
        description="Invite residents and cooks to this society, track pending invitations and revoke them if needed."
      />

      <InvitationForm societyId={societyId} actorRole={actorRole} />

      {success ? (
        <View style={styles.successBanner} accessibilityRole="alert">
          <CheckCircle2 size={18} color={colors.success} />
          <AppText variant="caption" tone="primary" style={styles.bannerText}>
            {success}
          </AppText>
        </View>
      ) : null}

      {revokeError ? (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <WifiOff size={18} color={colors.danger} />
          <AppText variant="caption" tone="danger" style={styles.bannerText}>
            {revokeOffline
              ? 'You appear to be offline. The invitation was not revoked.'
              : invitationErrorMessage(
                  revokeError instanceof ApiError ? revokeError.code : undefined,
                )}
          </AppText>
        </View>
      ) : null}

      {invitationsQuery.isPending ? (
        <LoadingState label="Loading invitations…" compact />
      ) : invitationsQuery.isError ? (
        <ErrorState
          title="Invitations could not load"
          message={errorMessage(invitationsQuery.error)}
          actionLabel="Try again"
          onRetry={() => void invitationsQuery.refetch()}
        />
      ) : invitations.length === 0 ? (
        <EmptyState
          icon={Mail}
          title="No invitations yet"
          message="Create an invitation above. Pending invitations appear here until they are accepted, revoked or expire."
        />
      ) : (
        <View style={styles.list}>
          {invitations.map((invitation) => (
            <InvitationRow
              key={invitation.id}
              invitation={invitation}
              busy={revokeInvitation.isPending && revokeInvitation.variables === invitation.id}
              onRevoke={setPendingRevoke}
            />
          ))}
        </View>
      )}

      <ConfirmDialog
        visible={pendingRevoke !== null}
        title="Revoke invitation?"
        message={`The invitation for ${pendingRevoke?.normalizedEmail ?? 'this email'} will stop working immediately. You can create a new invitation later.`}
        confirmLabel="Revoke"
        destructive
        loading={revokeInvitation.isPending}
        onConfirm={handleConfirmRevoke}
        onCancel={() => setPendingRevoke(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: '#CDE7D8',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: '#F3D2CD',
  },
  bannerText: {
    flex: 1,
  },
  list: {
    gap: spacing.md,
  },
});
