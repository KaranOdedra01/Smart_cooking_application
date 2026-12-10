import { ActivityIndicator, StyleSheet, View, type ViewStyle } from 'react-native';

import { AppText } from './app-text';
import { colors, spacing } from '@/lib/theme';

export interface LoadingStateProps {
  label?: string;
  style?: ViewStyle;
  compact?: boolean;
}

export function LoadingState({ label = 'Loading…', style, compact = false }: LoadingStateProps) {
  return (
    <View
      style={[styles.container, compact ? styles.compact : null, style]}
      accessibilityRole="progressbar"
      accessibilityLabel={label}
    >
      <ActivityIndicator size={compact ? 'small' : 'large'} color={colors.primary} />
      {label ? (
        <AppText variant="caption" tone="muted">
          {label}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
  },
  compact: {
    flex: 0,
    paddingVertical: spacing.lg,
  },
});
