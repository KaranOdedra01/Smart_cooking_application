import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CookingPot } from 'lucide-react-native';

import { AppText, LoadingState } from '@/components/ui';
import { colors, radii, spacing } from '@/lib/theme';

export function AuthLoadingScreen() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.center}>
        <View style={styles.logo}>
          <CookingPot size={26} color={colors.white} />
        </View>
        <AppText variant="heading">Smart Shared Cook</AppText>
        <AppText variant="caption" tone="muted" center>
          Restoring your secure session…
        </AppText>
        <LoadingState label="" />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.xl,
  },
  logo: {
    width: 58,
    height: 58,
    borderRadius: radii.lg,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
});
