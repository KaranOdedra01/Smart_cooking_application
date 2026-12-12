import { Pressable, StyleSheet, View } from 'react-native';
import { ArrowLeft } from 'lucide-react-native';

import { AppText } from '@/components/ui';
import { colors, radii, spacing } from '@/lib/theme';

export interface HouseholdTopBarProps {
  title: string;
  onBack: () => void;
}

export function HouseholdTopBar({ title, onBack }: HouseholdTopBarProps) {
  return (
    <View style={styles.topBar}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Go back"
        onPress={onBack}
        style={styles.backButton}
      >
        <ArrowLeft size={20} color={colors.ink} />
      </Pressable>
      <AppText variant="bodyStrong">{title}</AppText>
      <View style={styles.backButton} />
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
