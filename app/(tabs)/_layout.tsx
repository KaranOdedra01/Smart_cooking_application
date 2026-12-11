import { Redirect, Tabs } from 'expo-router';
import { Building2, Home, Layers3 } from 'lucide-react-native';

import { AuthLoadingScreen } from '@/components/auth/auth-loading-screen';
import { useAuthStore } from '@/lib/auth/store';
import { colors } from '@/lib/theme';

export default function TabLayout() {
  const status = useAuthStore((state) => state.status);

  if (status === 'initializing') {
    return <AuthLoadingScreen />;
  }

  if (status !== 'authenticated') {
    return <Redirect href="/(auth)/welcome" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.inkSubtle,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => <Home color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="society"
        options={{
          title: 'Society',
          tabBarIcon: ({ color, size }) => <Building2 color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="platform"
        options={{
          title: 'Platform',
          tabBarIcon: ({ color, size }) => <Layers3 color={color} size={size} />,
        }}
      />
    </Tabs>
  );
}
