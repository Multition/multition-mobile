import { useState, type PropsWithChildren } from 'react';
import { Linking, StyleSheet, Switch, TextInput, View } from 'react-native';
import { Body, Button, Heading, Label, Notice, Page, PageItems, Panel } from '../applications/ui';
import { Badge, categoryLabels } from '../discovery/ui';
import { ApiError } from '../../lib/api';
import type { Review, ReviewInput } from './api';
import { adminError, useAdminAccess, useMergeTargets, useQueue, useReview } from './view-models';

export function AdminGate({ children, back }: PropsWithChildren<{ back: () => void }>) {
  const access = useAdminAccess();
  if (!access.allowed) return <Page title="Quản trị cuộc thi" back={back} safeBottom>
    <Notice>{access.result.status === 'loading' ? 'Đang kiểm tra quyền…' : access.result.status === 'error'
      ? adminError(access.result.error) : 'Tài khoản này không có quyền quản trị cuộc thi.'}</Notice>
    <Button label="Kiểm tra lại quyền" onPress={access.retry} />
  </Page>;
  return <>{children}</>;
}
export function QueueScreen({ back, open }: { back: () => void; open: (id: string) => void }) {
  const pages = useQueue();
  return <Page title="Đề xuất cuộc thi" back={back} safeBottom>
    <Heading>Đề xuất chờ duyệt</Heading>
    {pages.result.status === 'error' && <Notice error>{adminError(pages.result.error)}</Notice>}
    <PageItems pages={pages} empty="Không có đề xuất đang chờ xác minh.">
      {(item) => <Panel key={item.id}>
        <Label>{item.title}</Label>
        <Body>{item.latestRecruitmentPost ? `${item.latestRecruitmentPost.team.name} · Bài tuyển ${item.latestRecruitmentPost.role}` : item.organizerName}</Body>
        <Badge tone="warning">Chờ xác minh</Badge>
        <Button label={`Xem đề xuất ${item.title}`} tone="secondary" onPress={() => open(item.id)} />
      </Panel>}
    </PageItems>
    <Button label="Làm mới hàng chờ" tone="plain" onPress={pages.retry} />
  </Page>;
}
function Field({ label, value, change, disabled = false, multiline = false }: {
  label: string; value: string; change: (value: string) => void; disabled?: boolean; multiline?: boolean;
}) {
  return <View style={styles.field}><Label>{label}</Label><TextInput accessibilityLabel={label} value={value}
    onChangeText={change} editable={!disabled} multiline={multiline} autoCapitalize="none" style={styles.input} /></View>;
}
function CorrectionForm({ review, pending, submit }: { review: Review; pending: boolean; submit: (input: ReviewInput) => void }) {
  const [title, setTitle] = useState(review.title);
  const [organizerName, setOrganizer] = useState(review.organizerName);
  const [officialUrl, setUrl] = useState(review.officialUrl);
  const [deadline, setDeadline] = useState(review.registrationDeadlineAt ?? '');
  const [featured, setFeatured] = useState(review.featured);
  const valid = title.trim().length > 0 && title.trim().length <= 160 && organizerName.trim().length > 0 && organizerName.trim().length <= 160 && officialUrl.length <= 2048 &&
    /^https:\/\/[^\s]+$/i.test(officialUrl.trim()) && (!deadline || !Number.isNaN(Date.parse(deadline)));
  return <>
    <Heading>Thông tin chính thức</Heading>
    <Field label="Tên cuộc thi" value={title} change={setTitle} disabled={pending} />
    <Field label="Ban tổ chức" value={organizerName} change={setOrganizer} disabled={pending} />
    <Field label="URL chính thức (https://)" value={officialUrl} change={setUrl} disabled={pending} />
    <Field label="Hạn đăng ký (ISO 8601, để trống nếu chưa có)" value={deadline} change={setDeadline} disabled={pending} />
    <View style={styles.toggle}><Label>Hiển thị nổi bật trên Home</Label><Switch accessibilityLabel="Hiển thị nổi bật trên Home" value={featured} onValueChange={setFeatured} disabled={pending} /></View>
    <Body>Bài tuyển và đơn ứng tuyển sẽ dùng thông tin này. ID cuộc thi được giữ nguyên.</Body>
    {!valid && <Notice>Nhập tên, ban tổ chức, URL HTTPS và hạn đăng ký hợp lệ.</Notice>}
    <Button label={pending ? 'Đang lưu…' : review.verificationStatus === 'VERIFIED' ? 'Lưu chỉnh sửa' : 'Lưu và xác minh'} disabled={!valid || pending}
      onPress={() => submit({ action: review.verificationStatus === 'VERIFIED' ? 'UPDATE' : 'VERIFY', changes: {
        title: title.trim(), organizerName: organizerName.trim(), officialUrl: officialUrl.trim(), featured,
        registrationDeadlineAt: deadline ? new Date(deadline).toISOString() : null,
      } })} />
  </>;
}
function MergeForm({ pending, submit }: { pending: boolean; submit: (input: ReviewInput) => void }) {
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<{ id: string; title: string }>();
  const targets = useMergeTargets(q);
  return <>
    <Heading>Chọn cuộc thi đã có</Heading>
    <Field label="Tìm cuộc thi đã xác minh" value={q} disabled={pending} change={(value) => { setQ(value); setSelected(undefined); }} />
    <PageItems pages={targets} empty="Không có cuộc thi phù hợp.">
      {(item) => <Panel key={item.id} tint={selected?.id === item.id}>
        <Label>{item.title}</Label><Body>{item.organizerName}</Body><Badge>Đã xác minh</Badge>
        <Button label={selected?.id === item.id ? 'Đã chọn' : `Chọn ${item.title}`} tone="secondary" disabled={pending} onPress={() => setSelected(item)} />
      </Panel>}
    </PageItems>
    <Body>Bài tuyển và đơn của đội phù hợp được liên kết với cuộc thi đích, giữ nguyên ID và lịch sử.</Body>
    <Button label="Gộp và giữ bài tuyển" disabled={!selected || pending} onPress={() => selected && submit({ action: 'MERGE', canonicalCompetitionId: selected.id, closeConflictingTeams: false })} />
  </>;
}
export function ReviewScreen({ id, back, openPost, openCompetition, openReview }: {
  id: string; back: () => void; openPost: (id: string) => void; openCompetition: (id: string) => void; openReview: (id: string) => void;
}) {
  const vm = useReview(id);
  const [mode, setMode] = useState<'detail' | 'edit' | 'merge' | 'reject'>('detail');
  const [reason, setReason] = useState('');
  const [linkError, setLinkError] = useState(false);
  const change = (next: typeof mode) => { vm.clearError(); setMode(next); };
  const saved = vm.saved;
  if (saved) return <Page title="Kết quả xử lý" back={back} safeBottom>
    <Panel><Heading>{saved.verificationStatus === 'VERIFIED' ? 'Đã xác minh cuộc thi' : saved.verificationStatus === 'MERGED' ? 'Đã gộp đề xuất' : 'Đã từ chối đề xuất'}</Heading>
      <Body>Cuộc thi và bài tuyển đã được cập nhật.</Body>{saved.reviewReason && <Body>{saved.reviewReason}</Body>}</Panel>
    <Button label="Về danh sách đề xuất" tone="secondary" onPress={back} />
    {saved.latestRecruitmentPost && <Button label="Xem trạng thái bài tuyển" tone="secondary" onPress={() => openPost(saved.latestRecruitmentPost!.id)} />}
    {(saved.verificationStatus === 'VERIFIED' || saved.mergedIntoCompetitionId) && <Button label="Xem cuộc thi" tone="secondary" onPress={() => openCompetition(saved.mergedIntoCompetitionId ?? saved.id)} />}
  </Page>;
  if (vm.result.status !== 'ready') return <Page title="Xác minh cuộc thi" back={back} safeBottom>
    <Notice error={vm.result.status === 'error'}>{vm.result.status === 'loading' ? 'Đang tải đề xuất…' : adminError(vm.result.error)}</Notice>
    <Button label="Thử lại" onPress={vm.reload} />
  </Page>;
  const review = vm.result.data;
  const pending = review.verificationStatus === 'PENDING_VERIFICATION';
  const resolved = vm.error instanceof ApiError && vm.error.code === 'COMPETITION_REVIEW_RESOLVED';
  const disabled = vm.pending || vm.blocked || resolved;
  const duplicate = vm.error instanceof ApiError && vm.error.code === 'COMPETITION_ALREADY_EXISTS' ? vm.error.resource : undefined;
  return <Page title={vm.conflict ? 'Trùng đội' : mode === 'edit' ? 'Chỉnh thông tin' : mode === 'merge' ? 'Gộp đề xuất' : mode === 'reject' ? 'Từ chối đề xuất' : 'Xác minh cuộc thi'}
    back={() => { if (vm.pending) return; if (mode !== 'detail') change('detail'); else back(); }} white={mode === 'edit'} safeBottom>
    {vm.error !== undefined && <Notice error>{adminError(vm.error)}</Notice>}
    {(resolved || vm.blocked) && <Button label="Tải lại đề xuất" onPress={() => { setMode('detail'); vm.reload(); }} />}
    {duplicate?.kind === 'COMPETITION' && <Button label="Xem cuộc thi trùng" tone="secondary" onPress={() => openReview(duplicate.id)} />}
    {vm.conflict ? <>
      <Notice title="Xác nhận đóng tuyển của đội xung đột">Chỉ bài đang mở và đơn đang chờ của đội xung đột sẽ đóng. Đội, thành viên, chat và lịch sử được giữ.</Notice>
      <Button label="Đóng bài tuyển trùng và gộp" tone="danger" disabled={disabled}
        onPress={() => vm.conflict && void vm.submit({ ...vm.conflict, closeConflictingTeams: true })} />
      <Button label="Hủy, chọn lại cuộc thi" tone="secondary" disabled={vm.pending} onPress={vm.clearError} />
    </> : <>
      {mode === 'detail' && <>
        <Panel><Label>{review.title}</Label><Body>{review.latestRecruitmentPost ? `Đề xuất từ ${review.latestRecruitmentPost.team.name}` : 'Thông tin cuộc thi'}</Body><Badge>{review.verificationStatus}</Badge></Panel>
        <Panel><Label>{review.organizerName}</Label><Body>{review.officialUrl}</Body><Body>{categoryLabels[review.category]}</Body>
          <Button label="Mở nguồn chính thức" tone="plain" onPress={() => {
            if (!/^https:\/\//i.test(review.officialUrl)) { setLinkError(true); return; }
            void Linking.openURL(review.officialUrl).catch(() => setLinkError(true));
          }} /></Panel>
        {linkError && <Notice error>Không mở được nguồn chính thức.</Notice>}
        {review.reviewReason && <Notice>{review.reviewReason}</Notice>}
        {(pending || review.verificationStatus === 'VERIFIED') && <Button label={pending ? 'Chỉnh thông tin và xác minh' : 'Chỉnh thông tin'} disabled={disabled} onPress={() => change('edit')} />}
        {pending && <><Button label="Gộp vào cuộc thi đã có" tone="secondary" disabled={disabled} onPress={() => change('merge')} />
          <Button label="Từ chối đề xuất" tone="secondary" disabled={disabled} onPress={() => change('reject')} /></>}
      </>}
      {mode === 'edit' && <CorrectionForm key={JSON.stringify(review)} review={review} pending={disabled} submit={(input) => void vm.submit(input)} />}
      {mode === 'merge' && pending && <MergeForm pending={disabled} submit={(input) => void vm.submit(input)} />}
      {mode === 'reject' && pending && <>
        <Heading>Từ chối {review.title}</Heading><Field label="Lý do" value={reason} change={setReason} disabled={disabled} multiline />
        <Notice title="Bài tuyển và đơn đang chờ sẽ đóng">Trưởng đội và ứng viên nhận thông báo kèm lý do. Lịch sử vẫn xem được.</Notice>
        <Button label="Xác nhận từ chối" tone="danger" disabled={disabled || !reason.trim() || reason.length > 500} onPress={() => void vm.submit({ action: 'REJECT', reason: reason.trim() })} />
      </>}
    </>}
  </Page>;
}
const styles = StyleSheet.create({
  field: { gap: 6 }, input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#DCE3DD', borderRadius: 12, minHeight: 52, padding: 16, color: '#12263A', fontSize: 14 },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
});
