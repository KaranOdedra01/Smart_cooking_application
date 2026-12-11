import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { KeyRound, MailQuestion, ShieldCheck } from 'lucide-react-native';

import { AppText, Badge, Button, Card } from '@/components/ui';
import { AuthShell } from '@/features/auth/components/auth-shell';
import { colors, radii, spacing } from '@/lib/theme';

const steps = [
  {
    icon: MailQuestion,
    title: 'Not available yet',
    detail: 'Password reset by email will arrive in a later milestone with transactional email.',
  },
  {
    icon: KeyRound,
    title: 'Use a strong password',
    detail: 'Passwords need at least 10 characters, including one letter and one number.',
  },
  {
    icon: ShieldCheck,
    title: 'No phishing shortcuts',
    detail: 'This build never asks for your password outside the secure sign-in screen.',
  },
];

export default function ForgotPasswordScreen() {
  const router = useRouter();

  return (
    <AuthShell
      title="Password recovery is not live yet."
      subtitle="We are building secure email-based recovery. Until then, an administrator can help you regain access through a controlled process."
    >
      <Card>
        <View style={styles.badgeRow}>
          <Badge label="NOT IMPLEMENTED" tone="warning" />
        </View>
        <View style={styles.list}>
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <View key={step.title} style={styles.row}>
                <View style={styles.iconWrap}>
                  <Icon size={18} color={colors.primary} />
                </View>
                <View style={styles.copy}>
                  <AppText variant="bodyStrong">{step.title}</AppText>
                  <AppText variant="caption" tone="muted">
                    {step.detail}
                  </AppText>
                </View>
              </View>
            );
          })}
        </View>
      </Card>

      <Button
        label="Back to sign in"
        variant="secondary"
        onPress={() => router.replace('/(auth)/login')}
      />
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  badgeRow: {
    marginBottom: spacing.xs,
  },
  list: {
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    gap: 2,
  },
});
