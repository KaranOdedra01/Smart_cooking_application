export const colors = {
  background: '#F7F7F2',
  surface: '#FFFFFF',
  surfaceMuted: '#EFEFE6',
  ink: '#17211B',
  inkMuted: '#5B665F',
  inkSubtle: '#7C8880',
  border: '#DDE2D9',
  primary: '#1F6B4A',
  primaryPressed: '#18553B',
  primarySoft: '#E3F0E8',
  accent: '#D9772B',
  accentSoft: '#FBEBDD',
  success: '#2F7D53',
  successSoft: '#E3F3E9',
  warning: '#A76516',
  warningSoft: '#FBEFD9',
  danger: '#B23A2F',
  dangerSoft: '#FBE7E4',
  white: '#FFFFFF',
  overlay: 'rgba(23, 33, 27, 0.08)',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

export const typography = {
  display: {
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '700' as const,
    letterSpacing: -0.8,
  },
  title: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700' as const,
    letterSpacing: -0.4,
  },
  heading: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '600' as const,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400' as const,
  },
  bodyStrong: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '600' as const,
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500' as const,
  },
  overline: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700' as const,
    letterSpacing: 1.1,
  },
} as const;

export const shadows = {
  card: {
    shadowColor: '#17211B',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 2,
  },
  raised: {
    shadowColor: '#17211B',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 5,
  },
} as const;

export const layout = {
  screenPadding: spacing.xl,
  contentMaxWidth: 720,
} as const;

export const theme = {
  colors,
  spacing,
  radii,
  typography,
  shadows,
  layout,
} as const;

export type AppTheme = typeof theme;
