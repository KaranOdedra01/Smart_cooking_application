import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { CalendarCheck2, ShieldCheck, Users } from 'lucide-react-native';

import { AppText, Badge, Button, Card, ErrorState } from '@/components/ui';
import { AuthShell } from '@/features/auth/components/auth-shell';
import { useAuthStore } from '@/lib/auth/store';
import { colors, radii, spacing } from '@/lib/theme';

const highlights = [
  {
    icon: ShieldCheck,
    title: 'Verified society network',
    detail: 'Every cook is reviewed by a society admin before receiving visits.',
  },
  {
    icon: CalendarCheck2,
    title: 'Your kitchen, your rules',
    detail: 'Residents book a cook for their own home and share their own instructions.',
  },
  {
    icon: Users,
    title: 'Built for three roles',
    detail: 'Residents, cooks and society admins each see only what they need.',
  },
];

export default function WelcomeScreen() {
  const router = useRouter();
  const restore = useAuthStore((state) => state.restore);
  const restoreError = useAuthStore((state) => state.restoreError);

  return (
    <AuthShell
      title="Good food starts in your own kitchen."
      subtitle="Book trusted cooks for your household. No common kitchen, no grocery delivery — just reliable help at home."
    >
      <LinearGradient
        colors={[colors.primary, '#123D2B']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <Badge label="SECURE SIGN IN" tone="accent" />
        <AppText variant="body" style={styles.heroText}>
          Sign in to manage your household bookings, or create a resident account to get started.
          Cook and admin accounts are created by invitation only.
        </AppText>
      </LinearGradient>

      <View style={styles.actions}>
        <Button label="Sign in" size="lg" onPress={() => router.push('/(auth)/login')} />
        <Button
          label="Create resident account"
          variant="secondary"
          size="lg"
          onPress={() => router.push('/(auth)/register')}
        />
      </View>

      {restoreError ? (
        <ErrorState
          title="Session not restored"
          message={restoreError}
          actionLabel="Try again"
          onRetry={() => void restore()}
        />
      ) : null}

      <Card title="What you can expect">
        <View style={styles.list}>
          {highlights.map((highlight) => {
            const Icon = highlight.icon;
            return (
              <View key={highlight.title} style={styles.row}>
                <View style={styles.iconWrap}>
                  <Icon size={18} color={colors.primary} />
                </View>
                <View style={styles.copy}>
                  <AppText variant="bodyStrong">{highlight.title}</AppText>
                  <AppText variant="caption" tone="muted">
                    {highlight.detail}
                  </AppText>
                </View>
              </View>
            );
          })}
        </View>
      </Card>

      <Card tone="muted">
        <AppText variant="caption" tone="muted">
          Public registration creates a resident account only. Cook and society admin accounts are
          provisioned through a controlled process so privileged roles can never be self-assigned.
        </AppText>
      </Card>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: radii.xl,
    padding: spacing.xl,
    gap: spacing.md,
  },
  heroText: {
    color: 'rgba(255,255,255,0.86)',
  },
  actions: {
    gap: spacing.sm,
  },
  list: {
    gap: spacing.md,
    marginTop: spacing.xs,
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
