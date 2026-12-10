import { StyleSheet, View, type ViewStyle } from 'react-native';

import { AppText } from './app-text';
import { colors, radii, spacing } from '@/lib/theme';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'accent';

const toneStyles: Record<BadgeTone, { background: string; text: string }> = {
  neutral: { background: colors.surfaceMuted, text: colors.inkMuted },
  success: { background: colors.successSoft, text: colors.success },
  warning: { background: colors.warningSoft, text: colors.warning },
  danger: { background: colors.dangerSoft, text: colors.danger },
  accent: { background: colors.accentSoft, text: colors.accent },
};

export interface BadgeProps {
  label: string;
  tone?: BadgeTone;
  style?: ViewStyle;
}

export function Badge({ label, tone = 'neutral', style }: BadgeProps) {
  const palette = toneStyles[tone];

  return (
    <View style={[styles.badge, { backgroundColor: palette.background }, style]}>
      <AppText variant="overline" style={{ color: palette.text }}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
});
