import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import {
  ArrowLeft,
  CheckCircle2,
  LogIn,
  Mail,
  ShieldCheck,
  UserPlus,
  WifiOff,
} from 'lucide-react-native';

import { AppText, Badge, Button, Card, Input, LoadingState } from '@/components/ui';
import { ApiError } from '@/lib/api/client';
import { useAuthStore } from '@/lib/auth/store';
import { colors, radii, spacing } from '@/lib/theme';

import {
  maskToken,
  parseInviteLink,
  parseInviteParams,
  type InvitationLink,
} from '@/features/society/invite-link';
import { resolveInviteScheme } from '@/features/society/invite-scheme';
import { invitationErrorMessage } from '@/features/society/invitations';
import { usePendingInvitation } from '@/features/society/pending-invitation';
import { useAcceptInvitation } from '@/features/society/queries';

type JoinParams = { societyId?: string; invitationId?: string; token?: string };

export default function JoinSocietyScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<JoinParams>();
  const url = Linking.useURL();
  const scheme = resolveInviteScheme();

  const status = useAuthStore((state) => state.status);
  const pendingLink = usePendingInvitation((state) => state.link);
  const setPendingLink = usePendingInvitation((state) => state.setLink);
  const clearPendingLink = usePendingInvitation((state) => state.clear);

  const acceptInvitation = useAcceptInvitation();

  const [manualLink, setManualLink] = useState<InvitationLink | null>(null);
  const [manualInput, setManualInput] = useState('');
  const [manualError, setManualError] = useState<string | null>(null);
  const [joined, setJoined] = useState(false);

  const fromParams = useMemo(
    () =>
      parseInviteParams({
        societyId: typeof params.societyId === 'string' ? params.societyId : undefined,
        invitationId: typeof params.invitationId === 'string' ? params.invitationId : undefined,
        token: typeof params.token === 'string' ? params.token : undefined,
      }),
    [params.societyId, params.invitationId, params.token],
  );
  const fromUrl = useMemo(() => (url ? parseInviteLink(url, scheme) : null), [url, scheme]);

  const link = manualLink ?? fromParams ?? fromUrl ?? pendingLink;

  useEffect(() => {
    if (fromParams && status !== 'authenticated') {
      setPendingLink(fromParams);
    }
  }, [fromParams, status, setPendingLink]);

  function handleUseManual() {
    const parsed = parseInviteLink(manualInput, scheme);
    if (!parsed) {
      setManualError(
        'That is not a valid invitation link. Paste the full link you were given, including the token.',
      );
      return;
    }
    setManualError(null);
    setManualLink(parsed);
    if (status !== 'authenticated') {
      setPendingLink(parsed);
    }
  }

  function handleAccept() {
    if (!link) {
      return;
    }
    acceptInvitation.mutate(link, {
      onSuccess: () => {
        clearPendingLink();
        setManualLink(null);
        setManualInput('');
        setJoined(true);
      },
    });
  }

  function goToAuth(path: '/(auth)/login' | '/(auth)/register') {
    if (link) {
      setPendingLink(link);
    }
    router.push(path);
  }

  const error = acceptInvitation.error;
  const errorCode = error instanceof ApiError ? error.code : undefined;
  const offline = errorCode === 'NETWORK_ERROR';

  if (status === 'initializing') {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <LoadingState label="Loading…" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.topBar}>
        <Button
          label="Back"
          variant="ghost"
          size="sm"
          fullWidth={false}
          leftIcon={<ArrowLeft size={18} color={colors.ink} />}
          onPress={() => router.back()}
        />
        <AppText variant="bodyStrong">Join a society</AppText>
        <View style={styles.topBarSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {joined ? (
          <Card tone="accent">
            <View style={styles.successHeader}>
              <CheckCircle2 size={26} color={colors.success} />
              <AppText variant="title">You're in!</AppText>
            </View>
            <AppText variant="body" tone="muted">
              Your invitation was accepted and your membership is now active. Open the Society tab
              to view or switch between your societies.
            </AppText>
            <Button label="Go to my societies" onPress={() => router.replace('/(tabs)/society')} />
            <Button
              label="Back to home"
              variant="ghost"
              size="sm"
              onPress={() => router.replace('/(tabs)')}
            />
          </Card>
        ) : (
          <>
            <Card tone="muted">
              <View style={styles.introRow}>
                <View style={styles.introIcon}>
                  <Mail size={20} color={colors.primary} />
                </View>
                <View style={styles.introCopy}>
                  <AppText variant="heading">You've been invited</AppText>
                  <AppText variant="caption" tone="muted">
                    Accept the invitation to join a society on SmartCook.
                  </AppText>
                </View>
              </View>
              {link ? (
                <View style={styles.tokenRow}>
                  <Badge label="INVITATION FOUND" tone="success" />
                  <AppText variant="caption" tone="subtle" selectable>
                    Token {maskToken(link.token)}
                  </AppText>
                </View>
              ) : (
                <AppText variant="caption" tone="muted">
                  No invitation was detected. Paste your invitation link below, or open the link a
                  society admin shared with you.
                </AppText>
              )}
            </Card>

            {error ? (
              <View style={styles.errorBanner} accessibilityRole="alert">
                <WifiOff size={18} color={colors.danger} />
                <AppText variant="caption" tone="danger" style={styles.bannerText}>
                  {offline
                    ? 'You appear to be offline. Reconnect and try again.'
                    : invitationErrorMessage(errorCode)}
                </AppText>
              </View>
            ) : null}

            {status === 'authenticated' ? (
              <Card>
                <AppText variant="bodyStrong">Accept invitation</AppText>
                <AppText variant="caption" tone="muted">
                  This will add you to the society with the role chosen by the admin who invited
                  you.
                </AppText>
                <Button
                  label="Accept invitation"
                  loading={acceptInvitation.isPending}
                  disabled={!link}
                  onPress={handleAccept}
                />
              </Card>
            ) : (
              <Card>
                <View style={styles.authHeader}>
                  <ShieldCheck size={18} color={colors.primary} />
                  <AppText variant="bodyStrong">Sign in to accept</AppText>
                </View>
                <AppText variant="caption" tone="muted">
                  Invitations are tied to your email address, so you need to sign in (or create an
                  account with the invited email) before accepting.
                </AppText>
                <Button
                  label="Sign in"
                  leftIcon={<LogIn size={18} color={colors.white} />}
                  onPress={() => goToAuth('/(auth)/login')}
                />
                <Button
                  label="Create account"
                  variant="secondary"
                  leftIcon={<UserPlus size={18} color={colors.ink} />}
                  onPress={() => goToAuth('/(auth)/register')}
                />
              </Card>
            )}

            <Card>
              <AppText variant="bodyStrong">Manual entry</AppText>
              <AppText variant="caption" tone="muted">
                If the invitation link did not open the app, paste it here.
              </AppText>
              <Input
                label="Invitation link"
                autoCapitalize="none"
                autoCorrect={false}
                placeholder={`${scheme}://society/join?...`}
                value={manualInput}
                onChangeText={(value) => {
                  setManualInput(value);
                  setManualError(null);
                }}
                error={manualError ?? undefined}
              />
              <Button
                label="Use invitation link"
                variant="secondary"
                size="sm"
                onPress={handleUseManual}
              />
            </Card>

            <AppText variant="caption" tone="subtle" center style={styles.footer}>
              Invitation tokens are never stored on this device. They are held only long enough to
              accept the invitation.
            </AppText>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  topBarSpacer: {
    width: 56,
  },
  content: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
  introRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  introIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  introCopy: {
    flex: 1,
    gap: 2,
  },
  tokenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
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
  authHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  successHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  footer: {
    marginTop: spacing.sm,
  },
});
