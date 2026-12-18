import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { colors } from '@/features/discovery/ui';

export function FormField({ label, multiline, ...props }: TextInputProps & { label: string }) {
  return <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <TextInput {...props} accessibilityLabel={label} multiline={multiline} placeholderTextColor={colors.muted}
      style={[styles.input, multiline && styles.multiline, props.style]} />
  </View>;
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: '600', color: colors.ink },
  input: {
    minHeight: 52, borderRadius: 11, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14,
    paddingVertical: 10, fontSize: 15, color: colors.ink, backgroundColor: colors.paper,
  },
  multiline: { minHeight: 86, textAlignVertical: 'top' },
});
