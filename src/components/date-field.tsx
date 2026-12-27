import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useState } from 'react';
import { Keyboard, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Dialog, Label } from '@/features/applications/ui';
import { colors, Icon } from '@/features/discovery/ui';
import { formatCalendarDate, parseCalendarDate, vietnamCalendarDay } from '@/lib/vietnam-date';

import { FieldError, fieldErrorColor, FormField } from './form-field';

export function DateField({ label, value, onChange, hint, error, fromToday, latest, optional, disabled = false }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string;
  fromToday?: boolean;
  latest?: string | null;
  optional?: boolean;
  disabled?: boolean;
}) {
  const [picker, setPicker] = useState<{ day: Date; minimum?: Date; maximum?: Date }>();

  function openPicker() {
    Keyboard.dismiss();
    const today = vietnamCalendarDay(new Date());
    const selected = parseCalendarDate(value);
    const day = selected && (!fromToday || selected >= today) ? selected : today;
    const maximum = latest ? vietnamCalendarDay(new Date(latest)) : undefined;
    if (fromToday && maximum && maximum < today) return;
    setPicker({ day: maximum && day > maximum ? maximum : day, minimum: fromToday ? today : undefined, maximum });
  }

  function dismissPicker() {
    setPicker(undefined);
  }

  function confirmDay(day: Date) {
    const selected = new Date(day);
    selected.setUTCHours(0, 0, 0, 0);
    if (!disabled && (!picker?.minimum || selected >= picker.minimum) && (!picker?.maximum || selected <= picker.maximum)) {
      onChange(formatCalendarDate(selected));
    }
    dismissPicker();
  }

  const helper = hint && <Text style={styles.helper}>{hint}</Text>;
  if (Platform.OS === 'web') {
    return <View style={styles.group}>
      <FormField label={label} value={value} onChangeText={onChange} maxLength={10}
        editable={!disabled} placeholder="DD/MM/YYYY" error={error} />
      {helper}
    </View>;
  }

  return <View style={styles.group}>
    <Label>{label}</Label>
    <View style={[styles.field, error && styles.errorBorder, disabled && styles.disabled]}>
      <Pressable accessibilityRole="button" accessibilityState={{ disabled }}
        accessibilityLabel={`${label}, ${value || (optional ? 'chưa công bố' : 'chưa chọn ngày')}`}
        accessibilityHint={error ?? 'Mở lịch chọn ngày'} disabled={disabled} onPress={openPicker}
        style={({ pressed }) => [styles.select, pressed && styles.pressed]}>
        <Icon name="calendar" color={colors.teal} size={21} />
        <Text style={[styles.value, !value && styles.placeholder]}>
          {value || (optional ? 'Chưa công bố' : 'Chọn ngày')}
        </Text>
        {(!optional || !value) && <Icon name="chevron" color={colors.muted} size={16} />}
      </Pressable>
      {optional && !!value && <Pressable accessibilityRole="button" accessibilityLabel="Xóa ngày"
        accessibilityState={{ disabled }} disabled={disabled} onPress={() => onChange('')}
        style={({ pressed }) => [styles.clear, pressed && styles.pressed]}>
        <Icon name="clear" color={colors.muted} size={19} />
      </Pressable>}
    </View>
    <FieldError message={error} />
    {helper}
    {picker && !disabled && (Platform.OS === 'android'
      ? <DateTimePicker mode="date" presentation="dialog" value={picker.day}
          minimumDate={picker.minimum && androidCalendarBound(picker.minimum)}
          maximumDate={picker.maximum && androidCalendarBound(picker.maximum)} accentColor={colors.teal}
          positiveButton={{ label: 'Chọn ngày' }} negativeButton={{ label: 'Hủy' }}
          onDismiss={dismissPicker} onValueChange={(_event, day) => confirmDay(day)} />
      : <Modal visible transparent animationType="fade" onRequestClose={dismissPicker}>
          <Dialog title={label} icon="calendar">
            <DateTimePicker mode="date" display="spinner" value={picker.day} minimumDate={picker.minimum} maximumDate={picker.maximum}
              style={styles.iosPicker} locale="vi_VN" timeZoneName="UTC" themeVariant="light"
              accentColor={colors.teal} onValueChange={(_event, day) => setPicker({ ...picker, day })} />
            <Button label="Chọn ngày" onPress={() => confirmDay(picker.day)} />
            <Button label="Hủy" tone="plain" onPress={dismissPicker} />
          </Dialog>
        </Modal>)}
  </View>;
}

function androidCalendarBound(day: Date) {
  // Compose reads allowed bounds in the device's local zone and returns picked days in UTC.
  return new Date(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), 12);
}

const styles = StyleSheet.create({
  group: { gap: 6 },
  field: {
    flexDirection: 'row', alignItems: 'stretch', overflow: 'hidden',
    borderColor: colors.border, borderRadius: 12, borderWidth: 1, backgroundColor: colors.paper,
  },
  select: { flex: 1, minHeight: 50, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  value: { flex: 1, color: colors.ink, fontSize: 15 },
  placeholder: { color: colors.muted },
  helper: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  clear: { minWidth: 48, justifyContent: 'center', alignItems: 'center' },
  pressed: { backgroundColor: colors.mint },
  disabled: { opacity: 0.55 },
  errorBorder: { borderColor: fieldErrorColor },
  iosPicker: { width: '100%' },
});
