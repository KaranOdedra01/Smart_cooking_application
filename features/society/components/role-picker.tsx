import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { colors, radii, spacing } from '@/lib/theme';
import type { Role } from '@smartcook/contracts';

import { roleLabel } from '../selection';

const DEFAULT_ROLES: Role[] = ['resident', 'cook', 'admin'];

export interface RolePickerProps {
  value: Role;
  onChange: (role: Role) => void;
  disabled?: boolean;
  roles?: Role[];
}

export function RolePicker({
  value,
  onChange,
  disabled = false,
  roles = DEFAULT_ROLES,
}: RolePickerProps) {
  return (
    <View style={styles.row}>
      {roles.map((role) => {
        const selected = role === value;
        return (
          <Pressable
            key={role}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled }}
            disabled={disabled}
            onPress={() => onChange(role)}
            style={[
              styles.chip,
              selected ? styles.chipSelected : null,
              disabled ? styles.chipDisabled : null,
            ]}
          >
            <AppText
              variant="caption"
              tone={selected ? 'inverse' : 'default'}
              style={styles.chipLabel}
            >
              {roleLabel(role)}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipDisabled: {
    opacity: 0.5,
  },
  chipLabel: {
    fontWeight: '600',
  },
});
