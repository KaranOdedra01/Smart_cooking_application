import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';

import { AppText } from './app-text';
import { colors, radii, shadows, spacing } from '@/lib/theme';

export interface CardProps extends ViewProps {
  title?: string;
  subtitle?: string;
  footer?: ReactNode;
  tone?: 'default' | 'muted' | 'accent';
  padded?: boolean;
}

export function Card({
  title,
  subtitle,
  footer,
  tone = 'default',
  padded = true,
  style,
  children,
  ...rest
}: CardProps) {
  return (
    <View
      style={[
        styles.card,
        padded ? styles.padded : null,
        tone === 'muted' ? styles.toneMuted : null,
        tone === 'accent' ? styles.toneAccent : null,
        style,
      ]}
      {...rest}
    >
      {title ? (
        <View style={styles.header}>
          <AppText variant="heading">{title}</AppText>
          {subtitle ? (
            <AppText variant="caption" tone="muted" style={styles.subtitle}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
      ) : null}
      {children}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  padded: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  toneMuted: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.surfaceMuted,
    shadowOpacity: 0,
    elevation: 0,
  },
  toneAccent: {
    backgroundColor: colors.accentSoft,
    borderColor: '#F3D3B4',
    shadowOpacity: 0,
    elevation: 0,
  },
  header: {
    gap: 2,
  },
  subtitle: {
    marginTop: 2,
  },
  footer: {
    marginTop: spacing.xs,
  },
});
