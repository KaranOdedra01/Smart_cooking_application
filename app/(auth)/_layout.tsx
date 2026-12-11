import { Redirect, Stack } from 'expo-router';

import { AuthLoadingScreen } from '@/components/auth/auth-loading-screen';
import { useAuthStore } from '@/lib/auth/store';
import { colors } from '@/lib/theme';
import { usePendingInvitation } from '@/features/society/pending-invitation';

export default function AuthLayout() {
  const status = useAuthStore((state) => state.status);
  const pendingInvitation = usePendingInvitation((state) => state.link);

  if (status === 'initializing') {
    return <AuthLoadingScreen />;
  }

  if (status === 'authenticated') {
    return <Redirect href={pendingInvitation ? '/society/join' : '/(tabs)'} />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
