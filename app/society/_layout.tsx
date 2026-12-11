import { Redirect, Stack, useSegments } from 'expo-router';

import { AuthLoadingScreen } from '@/components/auth/auth-loading-screen';
import { useAuthStore } from '@/lib/auth/store';
import { colors } from '@/lib/theme';

export default function SocietyStackLayout() {
  const status = useAuthStore((state) => state.status);
  const segments = useSegments();
  const isJoinRoute = segments[segments.length - 1] === 'join';

  if (status === 'initializing') {
    return <AuthLoadingScreen />;
  }

  // The join screen must be reachable before sign-in so an invited user can
  // sign in and then accept. Every other society screen stays protected.
  if (status !== 'authenticated' && !isJoinRoute) {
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
