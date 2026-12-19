import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DateField } from '@/components/date-field';
import { FormChoice } from '@/components/form-choice';
import { FormField } from '@/components/form-field';
import { Body, Button, Heading, Label, Notice, Page } from '@/features/applications/ui';
import { categoryLabels, modes } from '@/features/discovery/ui';

import type { Review, ReviewInput } from './api';
import { competitionChanges, createReviewDraft, type ReviewDraft } from './draft';

export function CompetitionEditor({ record, pending, submit, back, failure, openDuplicate }: {
  record: Review;
  pending: boolean;
  submit: (input: ReviewInput) => void;
  back: () => void;
  failure?: string;
  openDuplicate?: () => void;
}) {
  const [draft, setDraft] = useState(() => createReviewDraft(record));
  const [error, setError] = useState<string>();
  const verifying = record.verificationStatus === 'PENDING_VERIFICATION';

  function change<K extends keyof ReviewDraft>(key: K, value: ReviewDraft[K]) {
    setDraft((previous) => ({ ...previous, [key]: value }));
    setError(undefined);
  }

  function save() {
    try {
      const changes = competitionChanges(draft, record);
      const changed = Object.keys(changes).length > 0;
      if (verifying) submit(changed ? { action: 'VERIFY', changes } : { action: 'VERIFY' });
      else if (changed) submit({ action: 'UPDATE', changes });
      else setError('Bạn chưa thay đổi thông tin.');
    } catch (cause) {
      if (cause instanceof Error) setError(cause.message);
    }
  }

  const footer = <View style={styles.actions}>
    {(error || failure) && <Notice error>{error || failure}</Notice>}
    {openDuplicate && <Button label="Xem cuộc thi trùng" tone="secondary" disabled={pending} onPress={openDuplicate} />}
    <Button label={pending ? 'Đang lưu...' : verifying ? 'Xác minh cuộc thi' : 'Lưu thông tin'}
      disabled={pending} onPress={save} />
  </View>;

  return <Page title={verifying ? 'Xác minh cuộc thi' : 'Chỉnh sửa cuộc thi'}
    back={pending ? undefined : back} footer={footer} keyboard white>
    <Heading>Thông tin cơ bản</Heading>
    <FormField label="Tên cuộc thi" value={draft.title} editable={!pending} maxLength={160}
      onChangeText={(value) => change('title', value)} />
    <FormField label="Đơn vị tổ chức" value={draft.organizerName} editable={!pending} maxLength={160}
      onChangeText={(value) => change('organizerName', value)} />
    <FormField label="Link nguồn chính thức" value={draft.officialUrl} editable={!pending} maxLength={2048} placeholder="https://…"
      inputMode="url" autoCapitalize="none" autoCorrect={false} onChangeText={(value) => change('officialUrl', value)} />
    <Label>Lĩnh vực</Label>
    <View style={styles.choices} accessibilityRole="radiogroup">
      {Object.entries(categoryLabels).map(([key, label]) => <FormChoice key={key} label={label} role="radio" disabled={pending}
        selected={draft.category === key} onPress={() => change('category', key as ReviewDraft['category'])} />)}
    </View>
    <FormField label="Mô tả cuộc thi" value={draft.description} editable={!pending} maxLength={3000} multiline
      onChangeText={(value) => change('description', value)} />
    <FormField label="Link ảnh bìa (tùy chọn)" value={draft.coverImageUrl} editable={!pending} maxLength={2048}
      inputMode="url" autoCapitalize="none" autoCorrect={false} onChangeText={(value) => change('coverImageUrl', value)} />
    <FormField label="Địa điểm" value={draft.locationLabel} editable={!pending} maxLength={120}
      onChangeText={(value) => change('locationLabel', value)} />
    <Heading>Điều kiện đăng ký</Heading>
    <Label>Hình thức</Label>
    <View style={styles.choices} accessibilityRole="radiogroup">
      {Object.entries(modes).map(([key, label]) => <FormChoice key={key} label={label} role="radio" disabled={pending}
        selected={draft.mode === key} onPress={() => change('mode', key as ReviewDraft['mode'])} />)}
      <FormChoice label="Chưa xác định" role="radio" disabled={pending} selected={draft.mode === null} onPress={() => change('mode', null)} />
    </View>
    <DateField label="Hạn đăng ký" value={draft.registrationDeadlineAt} disabled={pending} optional
      onChange={(value) => change('registrationDeadlineAt', value)} />
    <View style={styles.columns}>
      <View style={styles.column}>
        <FormField label="Quy mô tối thiểu" value={draft.minTeamSize} editable={!pending} inputMode="numeric"
          onChangeText={(value) => change('minTeamSize', value)} />
      </View>
      <View style={styles.column}>
        <FormField label="Quy mô tối đa" value={draft.maxTeamSize} editable={!pending} inputMode="numeric"
          onChangeText={(value) => change('maxTeamSize', value)} />
      </View>
    </View>
    <View style={styles.choices}>
      <FormChoice label="Cuộc thi nổi bật" disabled={pending} selected={draft.featured}
        onPress={() => change('featured', !draft.featured)} />
    </View>
    {verifying && <Body>Xác minh sẽ đưa cuộc thi vào danh mục và mở quyền chấp nhận ứng viên cho các đội liên quan.</Body>}
  </Page>;
}

const styles = StyleSheet.create({
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  columns: { flexDirection: 'row', gap: 12 },
  column: { flex: 1 },
  actions: { gap: 8 },
});
