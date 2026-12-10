import { describe, expect, it } from 'vitest';

import { colors, radii, spacing, theme } from './tokens';

describe('theme tokens', () => {
  it('exposes a coherent primary palette', () => {
    expect(colors.primary).toMatch(/^#[0-9A-F]{6}$/i);
    expect(colors.background).toMatch(/^#[0-9A-F]{6}$/i);
  });

  it('uses a consistent spacing scale', () => {
    expect(spacing.sm).toBeLessThan(spacing.md);
    expect(spacing.md).toBeLessThan(spacing.lg);
    expect(radii.pill).toBeGreaterThan(radii.lg);
  });

  it('bundles the full theme object', () => {
    expect(theme.colors).toBe(colors);
    expect(theme.spacing).toBe(spacing);
  });
});
