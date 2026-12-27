import { openBrowserAsync } from 'expo-web-browser';
import { useRef, useState } from 'react';
import { Keyboard, Modal, type ScrollView, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { FieldError, FormField as Field } from '@/components/form-field';
import { Avatar, Body, Button, ConfirmSheet, Dialog, Heading, Label, LoadState, Notice, Page, Panel, Row, palette } from '@/features/applications/ui';
import { Badge, colors } from '@/features/discovery/ui';

import type { ProfileSchemas } from './api';
import { CvUpload } from './cv-upload';
import { profileError } from './errors';
import { evidenceLabels, interestChoices, isEvidenceUrl, participationLabels } from './form';
import { useCvViewModel, useEvidenceForm, useProfileForm } from './view-models';

type Interests = ProfileSchemas['Category'][];
type Evidence = ProfileSchemas['ProfileEvidence'];

export function InterestsScreen({ initial, onboarding, standalone, back, submit, error, disabled }: {
  initial: Interests; onboarding: boolean; standalone?: boolean; back?: () => void; submit: (interests: Interests) => void;
  error?: string | null; disabled?: boolean;
}) {
  const [chosen, setChosen] = useState(initial);
  const { width, fontScale } = useWindowDimensions();
  const singleColumn = width < 340 || fontScale >= 1.4;
  return <Page white standalone={standalone} title="Lĩnh vực quan tâm" back={disabled ? undefined : back}
    headerAction={<Button label={onboarding ? 'Bỏ qua' : 'Hủy'} tone="plain"
      disabled={disabled} onPress={onboarding ? () => submit([]) : back ?? (() => undefined)} />}
    footer={<Button label={onboarding ? 'Tiếp tục' : 'Lưu thay đổi'} disabled={disabled} onPress={() => submit(chosen)} />}>
    <Body>Chọn một hoặc nhiều lĩnh vực để ưu tiên các cuộc thi phù hợp trên Trang chủ.</Body>
    <View style={styles.grid}>{interestChoices.map(([category, label, icon]) => {
      const selected = chosen.includes(category);
      return <Pressable key={category} accessibilityRole="checkbox" accessibilityLabel={label}
        accessibilityState={{ checked: selected, disabled }} disabled={disabled}
        style={({ pressed }) => [styles.interest, singleColumn && styles.interestFull, selected && styles.selected,
          pressed && styles.interestPressed]}
        onPress={() => setChosen((list) => selected ? list.filter((item) => item !== category) : [...list, category])}>
        <Text aria-hidden style={styles.categoryIcon}>{icon}</Text>
        <Text style={[styles.categoryTitle, selected && styles.selectedLabel]}>{label}</Text>
        {selected && <Text aria-hidden style={styles.check}>✓</Text>}
      </Pressable>;
    })}</View>
    {error && <Notice error>{error}</Notice>}
  </Page>;
}

function Choices<T extends string>({ options, value, change, disabled }: {
  options: readonly [T, string][]; value: T; change: (value: T) => void; disabled?: boolean;
}) {
  return <View style={styles.grid}>{options.map(([item, title]) => <Pressable
    key={item} accessibilityRole="radio" accessibilityState={{ checked: value === item, disabled }} disabled={disabled}
    style={[styles.choice, value === item && styles.selected]} onPress={() => change(item)}>
    <Text style={styles.categoryTitle}>{title}</Text>
  </Pressable>)}</View>;
}

export function ProfileFormScreen({ vm, onboarding, avatarUrl, back, save, interests, evidence, cv }: {
  vm: ReturnType<typeof useProfileForm>; onboarding: boolean; avatarUrl: string | null;
  back: () => void; save: () => void; interests: () => void;
  evidence: (index?: number) => void; cv?: () => void;
}) {
  const scroll = useRef<ScrollView>(null);
  const position = useRef({ displayName: 0, skills: 0, hours: 0 });
  const { width, fontScale } = useWindowDimensions();
  const stacked = width < 360 || fontScale >= 1.3;
  function validateAndSave() {
    Keyboard.dismiss();
    const invalid = vm.errors.displayName ? 'displayName' : vm.errors.skills ? 'skills' : vm.errors.hours ? 'hours' : null;
    save();
    if (invalid) requestAnimationFrame(() => scroll.current?.scrollTo({ y: Math.max(0, position.current[invalid] - 12) }));
  }
  return <Page white keyboard scrollRef={scroll} standalone={onboarding} title={onboarding ? 'Thiết lập hồ sơ' : 'Chỉnh sửa hồ sơ'}
    back={vm.pending ? undefined : back}
    footer={<View style={styles.actions}>
      {!onboarding && vm.validation && <FieldError message="Kiểm tra các ô được đánh dấu trong biểu mẫu." />}
      {vm.failure && <Notice error>{profileError(vm.failure.cause)}</Notice>}
      <Button disabled={vm.pending} label={vm.pending ? 'Đang lưu…' : onboarding ? 'Lưu và vào ứng dụng' : 'Lưu thay đổi'}
        onPress={validateAndSave} />
    </View>}>
    {onboarding ? <Heading>Thông tin cơ bản</Heading>
      : <Avatar user={{ displayName: vm.data.displayName || 'Multition', avatarUrl }} />}
    <View onLayout={(event) => { position.current.displayName = event.nativeEvent.layout.y; }}>
      <Field label={onboarding ? 'Họ và tên' : 'Tên hiển thị'} value={vm.data.displayName}
      error={vm.validation?.displayName} onChangeText={(value) => vm.update('displayName', value)} maxLength={80} editable={!vm.pending} />
    </View>
    <Field label={onboarding ? 'Trường học (tùy chọn)' : 'Trường học'} value={vm.data.school ?? ''}
      onChangeText={(value) => vm.update('school', value)} maxLength={120} editable={!vm.pending} />
    {onboarding ? <Body>Bạn có thể bổ sung kỹ năng, kinh nghiệm và CV trong mục Cá nhân.</Body> : <>
      <Heading>Năng lực</Heading>
      <Field label="Vai trò mong muốn" value={vm.data.desiredRole ?? ''}
        onChangeText={(value) => vm.update('desiredRole', value)} maxLength={80} editable={!vm.pending} />
      <View onLayout={(event) => { position.current.skills = event.nativeEvent.layout.y; }}>
        <Field label="Kỹ năng" placeholder="Phân cách bằng dấu phẩy" value={vm.skillsText}
        error={vm.validation?.skills} maxLength={600} onChangeText={vm.setSkillsText} editable={!vm.pending} />
      </View>
      {vm.skills.length > 0 && <View style={styles.grid}>{vm.skills.slice(0, 12).map((skill) => <Badge key={skill}>{skill}</Badge>)}</View>}
      <Field label="Mục tiêu" value={vm.data.goal ?? ''} onChangeText={(value) => vm.update('goal', value)}
        maxLength={300} editable={!vm.pending} />
      <Label>Lịch rảnh</Label>
      <Choices options={Object.entries(participationLabels) as [typeof vm.mode, string][]}
        value={vm.mode} change={vm.setMode} disabled={vm.pending} />
      <View onLayout={(event) => { position.current.hours = event.nativeEvent.layout.y; }}
        style={[styles.hours, stacked && { flexDirection: 'column' }]}>
        <View style={!stacked && styles.half}><Field label="Giờ/tuần tối thiểu" value={vm.minHours} keyboardType="number-pad"
          onChangeText={vm.setMinHours} maxLength={3} editable={!vm.pending} /></View>
        <View style={!stacked && styles.half}><Field label="Giờ/tuần tối đa" value={vm.maxHours} keyboardType="number-pad"
          onChangeText={vm.setMaxHours} maxLength={3} editable={!vm.pending} /></View>
      </View>
      <FieldError message={vm.validation?.hours} />
      <Field label="Giới thiệu" value={vm.data.bio ?? ''} onChangeText={(value) => vm.update('bio', value)}
        maxLength={500} editable={!vm.pending} multiline />
      <Row icon="document" title="Lĩnh vực quan tâm" subtitle={interestChoices.filter(([id]) => vm.data.interests.includes(id))
        .map(([, label]) => label).join(', ') || 'Chưa chọn lĩnh vực'} onPress={vm.pending ? undefined : interests} />
      <Heading>Bằng chứng năng lực</Heading>
      {vm.data.evidence.map((item, index) => <Row key={index} title={item.label} subtitle={item.url}
        onPress={vm.pending ? undefined : () => evidence(index)} />)}
      <Button label="Thêm bằng chứng" tone="secondary" disabled={vm.pending || vm.data.evidence.length >= 8}
        onPress={() => evidence()} />
      {cv && <Row icon="document" title="CV của tôi" subtitle="Chia sẻ theo từng đơn ứng tuyển" onPress={vm.pending ? undefined : cv} />}
    </>}
  </Page>;
}

export function EvidenceFormScreen({ initial, back, save, remove, manageCv, standalone }: {
  initial?: Evidence; back: () => void; save: (evidence: Evidence) => void; remove?: () => void; manageCv?: () => void;
  standalone?: boolean;
}) {
  const vm = useEvidenceForm(initial);
  return <Page title={initial ? 'Chỉnh bằng chứng' : 'Thêm bằng chứng'} back={back} white keyboard standalone={standalone}
    footer={<Button label="Lưu bằng chứng" onPress={() => { const result = vm.submit(); if (result) save(result); }} />}>
    {manageCv ? <View style={styles.evidenceTabs}>
      <View accessibilityRole="tab" accessibilityState={{ selected: true }} style={[styles.evidenceTab, styles.activeTab]}>
        <Text style={styles.selectedLabel}>Liên kết</Text>
      </View>
      <Pressable accessibilityRole="tab" accessibilityState={{ selected: false }} style={styles.evidenceTab} onPress={manageCv}>
        <Text style={styles.categoryTitle}>Tài liệu</Text>
      </Pressable>
    </View> : <Label>Liên kết</Label>}
    <Choices options={Object.entries(evidenceLabels) as [Evidence['kind'], string][]}
      value={vm.draft.kind} change={(kind) => vm.update({ kind })} />
    <Field label="Tên dự án / thành tích" value={vm.draft.label}
      onChangeText={(label) => vm.update({ label })} maxLength={100} />
    <Field label="Liên kết HTTPS" value={vm.draft.url} placeholder="https://"
      onChangeText={(url) => vm.update({ url })} autoCapitalize="none" keyboardType="url" />
    <Field label="Vai trò & đóng góp" value={vm.draft.description ?? ''}
      onChangeText={(description) => vm.update({ description })} maxLength={500} multiline />
    {vm.invalid && <Notice error>Nhập tên và liên kết bắt đầu bằng https:// hợp lệ.</Notice>}
    {remove && <Button label="Gỡ bằng chứng" tone="secondary" onPress={remove} />}
  </Page>;
}

export function ProfileSaved({ close, view }: { close: () => void; view: () => void }) {
  return <Modal visible transparent animationType="fade" onRequestClose={close}>
    <Dialog title="Đã lưu hồ sơ" icon="success" detail="Thông tin hồ sơ của bạn đã được cập nhật.">
      <Button label="Xem hồ sơ" onPress={view} />
      <Button label="Đóng" tone="plain" onPress={close} />
    </Dialog>
  </Modal>;
}

export function CvSharingInfo({ title = 'CV & kinh nghiệm' }: { title?: string }) {
  const [show, setShow] = useState(false);
  return <>
    <Row title={title} subtitle="Chia sẻ theo từng đơn ứng tuyển" icon="document" onPress={() => setShow(true)} />
    <Modal visible={show} transparent animationType="fade" onRequestClose={() => setShow(false)}>
      <Dialog title="CV trong đơn ứng tuyển" icon="document"
        detail="Ứng viên chọn chia sẻ CV khi gửi đơn. Trưởng đội có thể xem CV khi đơn đang chờ và quyền chia sẻ còn hiệu lực.">
        <Button label="Đóng" tone="plain" onPress={() => setShow(false)} />
      </Dialog>
    </Modal>
  </>;
}

export function PrivacyScreen({ back }: { back: () => void }) {
  return <Page title="Quyền riêng tư" back={back}>
    <Heading>Bạn quyết định ai được xem.</Heading>
    <Panel><Label>Hồ sơ cơ bản</Label><Body>Thành viên có thể xem tên, trường và kỹ năng trong hồ sơ.</Body></Panel>
    <CvSharingInfo title="CV & tài liệu" />
    <Panel><Label>Liên kết portfolio</Label><Body>Liên kết đã lưu hiển thị trong hồ sơ năng lực.</Body></Panel>
  </Page>;
}

export function CvScreen({ back }: { back: () => void }) {
  const vm = useCvViewModel();
  const [removeId, setRemoveId] = useState<string>();
  const current = vm.me.result.status === 'ready' ? vm.me.result.data.cv : null;
  const attempt = vm.attempt;
  return <Page title="CV của tôi" back={vm.pending ? undefined : back}>
    <Body>CV ở chế độ riêng tư. Bạn có thể chọn chia sẻ với trưởng đội trong từng đơn ứng tuyển.</Body>
    {vm.me.result.status !== 'ready' && <LoadState query={vm.me} empty="Chưa có CV." />}
    {vm.me.result.status === 'ready' && <Panel>
      <Label>CV hiện tại</Label>
      <Body>{current ? `${current.fileName} · ${Math.ceil(current.sizeBytes / 1000)} KB` : 'Bạn chưa tải lên CV.'}</Body>
      {current && !vm.me.refreshError && !vm.me.refreshing && <>
        <Button label="Mở CV" tone="secondary" disabled={vm.pending} onPress={() => void vm.open()} />
        <Button label="Gỡ CV" tone="plain" disabled={vm.pending || !!attempt} onPress={() => setRemoveId(current.id)} />
      </>}
    </Panel>}
    {!!vm.me.refreshError && <Button label="Thử tải lại hồ sơ" tone="secondary" onPress={vm.me.retry} />}
    <CvUpload vm={vm} />
    <ConfirmSheet pending={vm.pending} cancel={() => setRemoveId(undefined)} action={removeId ? {
      title: 'Gỡ CV hiện tại?', detail: 'Các đơn đã chia sẻ CV này sẽ mất quyền truy cập.',
      label: 'Gỡ CV', danger: true, icon: 'document',
      run: () => { setRemoveId(undefined); void vm.remove(removeId); },
    } : null} />
  </Page>;
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  interest: { width: '47.5%', flexGrow: 0, flexDirection: 'row', alignItems: 'center', minHeight: 52,
    paddingHorizontal: 12, paddingVertical: 8, gap: 7, borderWidth: 1, borderColor: palette.outline, borderRadius: 11 },
  interestFull: { width: '100%' },
  interestPressed: { backgroundColor: colors.mint },
  selected: { backgroundColor: colors.mint, borderColor: palette.action },
  selectedLabel: { color: palette.action },
  check: { color: palette.action, marginLeft: 'auto', fontWeight: '700' },
  categoryIcon: { fontSize: 21, color: palette.action },
  categoryTitle: { color: palette.ink, fontSize: 13, fontWeight: '600', flexShrink: 1 },
  choice: { borderRadius: 11, borderColor: palette.outline, borderWidth: 1, paddingHorizontal: 10,
    minHeight: 48, justifyContent: 'center' },
  actions: { gap: 8 },
  evidenceTabs: { flexDirection: 'row', borderRadius: 14, backgroundColor: palette.surface, padding: 4 },
  evidenceTab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 48, borderRadius: 12 },
  activeTab: { backgroundColor: colors.paper },
  hours: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
});

export function EvidenceCards({ evidence }: { evidence: Evidence[] }) {
  const [selected, setSelected] = useState<Evidence>();
  const [failed, setFailed] = useState(false);
  const close = () => { setSelected(undefined); setFailed(false); };
  if (!evidence.length) return null;
  return <>
    <Heading>Bằng chứng năng lực</Heading>
    {evidence.map((item, index) => <Row key={`${item.url}-${index}`} icon="document"
      title={item.label} subtitle={evidenceLabels[item.kind]} onPress={() => setSelected(item)} />)}
    <Modal visible={Boolean(selected)} transparent animationType="fade" onRequestClose={close}>
      {selected && <Dialog title={selected.label} icon="document" detail={selected.description ?? undefined}>
        <Body>{evidenceLabels[selected.kind]}</Body>
        {failed && <Notice error>Không thể mở liên kết này.</Notice>}
        {isEvidenceUrl(selected.url) && <Button label="Mở liên kết" onPress={() =>
          void openBrowserAsync(selected.url).catch(() => setFailed(true))} />}
        <Button label="Đóng" tone="plain" onPress={close} />
      </Dialog>}
    </Modal>
  </>;
}
