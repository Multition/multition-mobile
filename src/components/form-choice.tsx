import { Pressable, StyleSheet, Text } from 'react-native';

import { colors } from '@/features/discovery/ui';

export function FormChoice({ label, selected, onPress, emoji, disabled, role = 'checkbox' }: {
  label: string; selected: boolean; onPress: () => void; emoji?: string; disabled?: boolean; role?: 'checkbox' | 'radio';
}) {
  return <Pressable accessibilityRole={role} accessibilityLabel={label} accessibilityState={{ checked: selected, disabled }}
    onPress={onPress} disabled={disabled} style={({ pressed }) => [styles.choice, emoji && styles.gridChoice,
      selected && styles.selected, pressed && styles.pressed, disabled && styles.disabled]}>
    {emoji && <Text aria-hidden style={styles.emoji}>{emoji}</Text>}
    <Text style={[styles.label, selected && styles.selectedLabel]}>{label}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  choice: {
    flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 7, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 11,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.paper,
  },
  gridChoice: { width: '47.5%', minHeight: 52 },
  label: { color: colors.ink, fontWeight: '600', fontSize: 14, flexShrink: 1 },
  selected: { backgroundColor: colors.mint, borderColor: colors.teal },
  pressed: { backgroundColor: colors.mint },
  disabled: { opacity: 0.55 },
  selectedLabel: { color: colors.teal, fontWeight: '700' },
  emoji: { fontSize: 21 },
});
