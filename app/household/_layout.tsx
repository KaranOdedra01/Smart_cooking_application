import { Redirect, Stack } from 'expo-router';

import { AuthLoadingScreen } from '@/components/auth/auth-loading-screen';
import { useAuthStore } from '@/lib/auth/store';
import { colors } from '@/lib/theme';

export default function HouseholdStackLayout() {
  const status = useAuthStore((state) => state.status);

  if (status === 'initializing') {
    return <AuthLoadingScreen />;
  }

  if (status !== 'authenticated') {
    return <Redirect href="/(auth)/welcome" />;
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
