import type { ReactNode } from 'react';
import { Text, type TextProps, type TextStyle } from 'react-native';

import { colors, typography } from '@/lib/theme';

type TextVariant = keyof typeof typography;
type TextTone = 'default' | 'muted' | 'subtle' | 'inverse' | 'primary' | 'danger';

const toneColor: Record<TextTone, string> = {
  default: colors.ink,
  muted: colors.inkMuted,
  subtle: colors.inkSubtle,
  inverse: colors.white,
  primary: colors.primary,
  danger: colors.danger,
};

export interface AppTextProps extends TextProps {
  variant?: TextVariant;
  tone?: TextTone;
  center?: boolean;
  children?: ReactNode;
}

export function AppText({
  variant = 'body',
  tone = 'default',
  center = false,
  style,
  children,
  ...rest
}: AppTextProps) {
  const variantStyle = typography[variant] as TextStyle;

  return (
    <Text
      style={[
        variantStyle,
        { color: toneColor[tone] },
        center ? { textAlign: 'center' } : null,
        style,
      ]}
      {...rest}
    >
      {children}
    </Text>
  );
}
