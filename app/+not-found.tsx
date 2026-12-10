import { Link, Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Compass } from 'lucide-react-native';

import { AppText, Button } from '@/components/ui';
import { colors, radii, spacing } from '@/lib/theme';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Not found' }} />
      <View style={styles.container}>
        <View style={styles.iconWrap}>
          <Compass size={26} color={colors.primary} />
        </View>
        <AppText variant="title" center>
          This screen does not exist
        </AppText>
        <AppText variant="body" tone="muted" center>
          The route may have moved or is not part of the M0 foundation.
        </AppText>
        <Link href="/" asChild>
          <Button label="Back to home" variant="secondary" fullWidth={false} />
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    backgroundColor: colors.background,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
    marginBottom: spacing.xs,
  },
});
