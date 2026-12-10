import { StyleSheet, View, type ViewStyle } from 'react-native';
import { TriangleAlert } from 'lucide-react-native';

import { AppText } from './app-text';
import { Button } from './button';
import { colors, radii, spacing } from '@/lib/theme';

export interface ErrorStateProps {
  title?: string;
  message: string;
  actionLabel?: string;
  onRetry?: () => void;
  style?: ViewStyle;
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  actionLabel = 'Try again',
  onRetry,
  style,
}: ErrorStateProps) {
  return (
    <View style={[styles.container, style]} accessibilityRole="alert">
      <View style={styles.iconWrap}>
        <TriangleAlert size={22} color={colors.danger} />
      </View>
      <AppText variant="heading" center>
        {title}
      </AppText>
      <AppText variant="body" tone="muted" center>
        {message}
      </AppText>
      {onRetry ? (
        <Button
          label={actionLabel}
          variant="secondary"
          size="sm"
          fullWidth={false}
          onPress={onRetry}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.xl,
    borderRadius: radii.lg,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: '#F3D2CD',
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
    marginBottom: spacing.xs,
  },
});
