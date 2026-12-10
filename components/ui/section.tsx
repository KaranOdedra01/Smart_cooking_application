import { StyleSheet, View } from 'react-native';

import { AppText } from './app-text';
import { colors, radii, spacing } from '@/lib/theme';
import type { BadgeTone } from './badge';

export interface SectionHeaderProps {
  overline?: string;
  title: string;
  description?: string;
}

export function SectionHeader({ overline, title, description }: SectionHeaderProps) {
  return (
    <View style={styles.container}>
      {overline ? (
        <AppText variant="overline" tone="primary">
          {overline}
        </AppText>
      ) : null}
      <AppText variant="title">{title}</AppText>
      {description ? (
        <AppText variant="body" tone="muted">
          {description}
        </AppText>
      ) : null}
    </View>
  );
}

export interface StatTileProps {
  label: string;
  value: string;
  tone?: BadgeTone;
}

const statTone: Record<BadgeTone, string> = {
  neutral: colors.ink,
  success: colors.success,
  warning: colors.warning,
  danger: colors.danger,
  accent: colors.accent,
};

export function StatTile({ label, value, tone = 'neutral' }: StatTileProps) {
  return (
    <View style={styles.stat}>
      <AppText variant="overline" tone="subtle">
        {label}
      </AppText>
      <AppText variant="heading" style={{ color: statTone[tone] }}>
        {value}
      </AppText>
    </View>
  );
}

export interface DividerProps {
  spacing?: number;
}

export function Divider({ spacing: gap = spacing.md }: DividerProps) {
  return <View style={{ height: 1, backgroundColor: colors.border, marginVertical: gap }} />;
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  stat: {
    gap: 2,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceMuted,
    minWidth: 96,
  },
});
