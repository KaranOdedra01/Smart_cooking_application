import { StyleSheet, View } from 'react-native';
import { TriangleAlert } from 'lucide-react-native';

import { AppText } from '@/components/ui';
import { colors, radii, spacing } from '@/lib/theme';

export interface FormBannerProps {
  message: string | null;
}

export function FormBanner({ message }: FormBannerProps) {
  if (!message) {
    return null;
  }

  return (
    <View style={styles.banner} accessibilityRole="alert">
      <TriangleAlert size={18} color={colors.danger} />
      <AppText variant="caption" tone="danger" style={styles.text}>
        {message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: '#F3D2CD',
  },
  text: {
    flex: 1,
  },
});
