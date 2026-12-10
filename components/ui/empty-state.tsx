import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';

import { AppText } from './app-text';
import { colors, radii, spacing } from '@/lib/theme';

export interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  message: string;
  action?: ReactNode;
  style?: ViewStyle;
}

export function EmptyState({ icon: Icon, title, message, action, style }: EmptyStateProps) {
  return (
    <View style={[styles.container, style]}>
      {Icon ? (
        <View style={styles.iconWrap}>
          <Icon size={24} color={colors.primary} />
        </View>
      ) : null}
      <AppText variant="heading" center>
        {title}
      </AppText>
      <AppText variant="body" tone="muted" center>
        {message}
      </AppText>
      {action ? <View style={styles.action}>{action}</View> : null}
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
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
    marginBottom: spacing.xs,
  },
  action: {
    marginTop: spacing.xs,
  },
});
