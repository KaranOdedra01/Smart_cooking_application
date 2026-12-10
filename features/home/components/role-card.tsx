import { StyleSheet, View } from 'react-native';
import { CookingPot, ShieldCheck, UserRoundCog, type LucideIcon } from 'lucide-react-native';

import { AppText } from '@/components/ui';
import { colors, radii, spacing } from '@/lib/theme';
import type { RoleKey, RoleSummary } from '../content';

const roleIcons: Record<RoleKey, LucideIcon> = {
  resident: CookingPot,
  cook: ShieldCheck,
  admin: UserRoundCog,
};

const roleTint: Record<RoleKey, { background: string; foreground: string }> = {
  resident: { background: colors.primarySoft, foreground: colors.primary },
  cook: { background: colors.accentSoft, foreground: colors.accent },
  admin: { background: colors.surfaceMuted, foreground: colors.inkMuted },
};

export interface RoleCardProps {
  role: RoleSummary;
}

export function RoleCard({ role }: RoleCardProps) {
  const Icon = roleIcons[role.key];
  const tint = roleTint[role.key];

  return (
    <View style={styles.card}>
      <View style={[styles.iconWrap, { backgroundColor: tint.background }]}>
        <Icon size={20} color={tint.foreground} />
      </View>
      <View style={styles.copy}>
        <AppText variant="bodyStrong">{role.title}</AppText>
        <AppText variant="caption" tone="muted">
          {role.description}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    gap: 2,
  },
});
