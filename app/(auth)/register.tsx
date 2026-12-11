import { StyleSheet, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';

import { AppText, Button, Card, Input } from '@/components/ui';
import { AuthShell } from '@/features/auth/components/auth-shell';
import { FormBanner } from '@/features/auth/components/form-banner';
import {
  PASSWORD_MIN_LENGTH,
  registerFormSchema,
  type RegisterFormValues,
} from '@/features/auth/validation';
import { useAuthStore } from '@/lib/auth/store';
import { colors, spacing } from '@/lib/theme';

export default function RegisterScreen() {
  const router = useRouter();
  const register = useAuthStore((state) => state.register);
  const pending = useAuthStore((state) => state.pendingAction === 'register');
  const error = useAuthStore((state) => state.error);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      confirmPassword: '',
      societyId: '',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await register({
        fullName: values.fullName,
        email: values.email,
        password: values.password,
        ...(values.societyId ? { societyId: values.societyId } : {}),
      });
      router.replace('/(tabs)');
    } catch {
      // The store exposes a safe, user-facing error message.
    }
  });

  return (
    <AuthShell
      title="Create your resident account."
      subtitle="Register to book cooks for your own household. Cook and admin roles cannot be self-assigned."
      footer={
        <View style={styles.footer}>
          <AppText variant="caption" tone="muted">
            Already have an account?
          </AppText>
          <Link href="/(auth)/login" asChild>
            <Button label="Sign in instead" variant="ghost" size="sm" fullWidth={false} />
          </Link>
        </View>
      }
    >
      <FormBanner message={error} />

      <Card>
        <Controller
          control={control}
          name="fullName"
          render={({ field }) => (
            <Input
              label="Full name"
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              placeholder="Your full name"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.fullName?.message}
              editable={!pending}
            />
          )}
        />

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
              autoComplete="new-password"
              textContentType="newPassword"
              placeholder={`At least ${PASSWORD_MIN_LENGTH} characters`}
              hint="Use at least one letter and one number."
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.password?.message}
              editable={!pending}
            />
          )}
        />

        <Controller
          control={control}
          name="confirmPassword"
          render={({ field }) => (
            <Input
              label="Confirm password"
              secureTextEntry
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              placeholder="Repeat your password"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.confirmPassword?.message}
              editable={!pending}
            />
          )}
        />

        <Controller
          control={control}
          name="societyId"
          render={({ field }) => (
            <Input
              label="Society ID (optional)"
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="24 character society identifier"
              hint="Provided by your society admin. Leave blank if you do not have one yet."
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.societyId?.message}
              editable={!pending}
            />
          )}
        />

        <Button label="Create account" loading={pending} onPress={() => void onSubmit()} />

        <AppText variant="caption" tone="subtle">
          By creating an account you agree to follow your society&apos;s rules. Your password is
          hashed with Argon2id before it is stored.
        </AppText>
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
