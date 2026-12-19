import { useState } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { colors } from '@/features/discovery/ui';

export const fieldErrorColor = '#A74540';

export function FieldError({ message }: { message?: string }) {
  return message ? <Text accessibilityLiveRegion="polite" style={styles.error}>{message}</Text> : null;
}

export function FormField({ label, multiline, error, helperText, onFocus, onBlur, ...props }: TextInputProps & {
  label: string; error?: string; helperText?: string;
}) {
  const [focused, setFocused] = useState(false);
  return <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <TextInput {...props} accessibilityLabel={props.accessibilityLabel ?? label}
      accessibilityHint={error ?? props.accessibilityHint ?? helperText}
      multiline={multiline} placeholderTextColor={colors.muted}
      onFocus={(event) => { setFocused(true); onFocus?.(event); }}
      onBlur={(event) => { setFocused(false); onBlur?.(event); }}
      style={[styles.input, multiline && styles.multiline, focused && styles.focused,
        props.editable === false && styles.readOnly, error && styles.errorBorder, props.style]} />
    <FieldError message={error} />
    {!!helperText && !error && <Text style={styles.help}>{helperText}</Text>}
  </View>;
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontSize: 14, fontWeight: '600', color: colors.ink },
  input: {
    minHeight: 52, borderRadius: 11, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14,
    paddingVertical: 10, fontSize: 15, color: colors.ink, backgroundColor: colors.paper,
  },
  multiline: { minHeight: 86, textAlignVertical: 'top' },
  focused: { borderColor: colors.teal },
  readOnly: { backgroundColor: colors.surface },
  help: { fontSize: 13, lineHeight: 18, color: colors.muted },
  error: { color: fieldErrorColor, fontSize: 13, lineHeight: 18 },
  errorBorder: { borderColor: fieldErrorColor },
});
