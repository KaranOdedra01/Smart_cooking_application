import { useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Copy, Share2, TriangleAlert } from 'lucide-react-native';

import { AppText, Badge, Button } from '@/components/ui';
import { colors, radii, spacing } from '@/lib/theme';

export interface InviteShareProps {
  link: string;
  /** Development-only raw token returned once by the server. */
  token: string;
  email: string;
  onDismiss: () => void;
}

/**
 * Shows a freshly created invitation link (and, in development only, the raw
 * token). The parent clears the token as soon as the invitation is shared or
 * dismissed, so it is never retained beyond what the admin needs.
 */
export function InviteShare({ link, token, email, onDismiss }: InviteShareProps) {
  const [status, setStatus] = useState<string | null>(null);

  async function handleCopy() {
    try {
      await Clipboard.setStringAsync(link);
      setStatus('Invitation link copied.');
    } catch {
      setStatus('Could not copy the link. Select it and copy manually.');
    }
  }

  async function handleShare() {
    try {
      await Share.share({ message: link });
    } catch {
      setStatus('Could not open the share sheet.');
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Badge label="DEVELOPMENT ONLY" tone="warning" />
        <AppText variant="caption" tone="muted">
          Email delivery is not available yet. Share this link with {email} yourself.
        </AppText>
      </View>

      <View style={styles.tokenBox}>
        <AppText variant="overline" tone="subtle">
          INVITATION TOKEN
        </AppText>
        <AppText variant="caption" selectable style={styles.mono}>
          {token}
        </AppText>
        <AppText variant="caption" tone="subtle">
          This token is only returned once, in development, and is never shown in production.
        </AppText>
      </View>

      <View style={styles.linkBox}>
        <AppText variant="overline" tone="subtle">
          SHAREABLE LINK
        </AppText>
        <AppText variant="caption" selectable>
          {link}
        </AppText>
      </View>

      {status ? (
        <AppText variant="caption" tone="primary">
          {status}
        </AppText>
      ) : null}

      <View style={styles.actions}>
        <Button
          label="Copy link"
          variant="secondary"
          size="sm"
          leftIcon={<Copy size={16} color={colors.ink} />}
          onPress={() => void handleCopy()}
        />
        <Button
          label="Share link"
          variant="secondary"
          size="sm"
          leftIcon={<Share2 size={16} color={colors.ink} />}
          onPress={() => void handleShare()}
        />
      </View>

      <View style={styles.noticeRow}>
        <TriangleAlert size={14} color={colors.warning} />
        <AppText variant="caption" tone="muted" style={styles.noticeText}>
          Treat this link like a password. Anyone who has it can join as {email}.
        </AppText>
      </View>

      <Button label="Done" variant="ghost" size="sm" onPress={onDismiss} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: '#F3D3B4',
    backgroundColor: colors.accentSoft,
  },
  headerRow: {
    gap: spacing.xs,
  },
  tokenBox: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  linkBox: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  mono: {
    fontFamily: 'monospace',
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  noticeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  noticeText: {
    flex: 1,
  },
});
