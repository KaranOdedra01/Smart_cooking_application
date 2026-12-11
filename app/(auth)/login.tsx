import { StyleSheet, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';

import { AppText, Button, Card, Input } from '@/components/ui';
import { AuthShell } from '@/features/auth/components/auth-shell';
import { FormBanner } from '@/features/auth/components/form-banner';
import { loginFormSchema, type LoginFormValues } from '@/features/auth/validation';
import { getPendingInvitation } from '@/features/society/pending-invitation';
import { useAuthStore } from '@/lib/auth/store';
import { colors, spacing } from '@/lib/theme';

export default function LoginScreen() {
  const router = useRouter();
  const login = useAuthStore((state) => state.login);
  const pending = useAuthStore((state) => state.pendingAction === 'login');
  const error = useAuthStore((state) => state.error);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await login(values);
      router.replace(getPendingInvitation() ? '/society/join' : '/(tabs)');
    } catch {
      // The store exposes a safe, user-facing error message.
    }
  });

  return (
    <AuthShell
      title="Welcome back."
      subtitle="Sign in with the email and password you registered with."
      footer={
        <View style={styles.footer}>
          <AppText variant="caption" tone="muted">
            New to the platform?
          </AppText>
          <Link href="/(auth)/register" asChild>
            <Button label="Create a resident account" variant="ghost" size="sm" fullWidth={false} />
          </Link>
          <AppText variant="caption" tone="muted">
            Cook and admin accounts are invitation only.
          </AppText>
        </View>
      }
    >
      <FormBanner message={error} />

      <Card>
        <Controller
          control={control}
          name="email"
          render={({ field }) => (
            <Input
              label="Email"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              placeholder="you@example.com"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.email?.message}
              editable={!pending}
            />
          )}
        />

        <Controller
          control={control}
          name="password"
          render={({ field }) => (
            <Input
              label="Password"
              secureTextEntry
              autoCapitalize="none"
              autoComplete="current-password"
              textContentType="password"
              placeholder="Your password"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.password?.message}
              editable={!pending}
            />
          )}
        />

        <Button label="Sign in" loading={pending} onPress={() => void onSubmit()} />

        <Link href="/(auth)/forgot-password" asChild>
          <Button label="Forgot password?" variant="ghost" size="sm" fullWidth={false} />
        </Link>
      </Card>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  footer: {
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceMuted,
    borderRadius: 16,
    padding: spacing.lg,
    alignSelf: 'stretch',
  },
});
