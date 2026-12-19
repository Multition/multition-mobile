import { Modal, Pressable, StyleSheet, TextInput } from 'react-native';

import { colors } from '@/features/discovery/ui';

import type { Application } from './api';
import { Body, Button, Dialog, Failure, Label, LoadState, Notice, Page, Panel, palette } from './ui';
import { useApplyViewModel } from './view-models';

export function ApplyScreen({ postId, draft, back, home, myApplications, openApplication }: {
  postId?: string;
  draft: boolean;
  back: () => void;
  home: () => void;
  myApplications: (application: Application) => void;
  openApplication: (id: string) => void;
}) {
  const vm = useApplyViewModel(postId);
  const post = vm.post.result.status === 'ready' ? vm.post.result.data : null;
  const account = vm.me.result.status === 'ready' ? vm.me.result.data : null;
  const currentCv = account?.cv;
  const selectedCv = !!vm.cvId && currentCv?.id === vm.cvId;
  const existing = vm.existingId ?? post?.viewer.applicationId;
  const verificationPending = post?.competition.verificationStatus === 'PENDING_VERIFICATION';
  const showForm = draft || verificationPending;

  const saved = vm.saved;
  const success = saved ? <Dialog icon="success" title="Đã gửi ứng tuyển"
      detail={`${saved.post.team.name} đã nhận hồ sơ của bạn. Bạn có thể theo dõi phản hồi trong mục Ứng tuyển của tôi.`}>
      <Button label="Xem ứng tuyển của tôi" onPress={() => myApplications(saved)} />
      <Button label="Về Trang chủ" onPress={home} tone="plain" />
    </Dialog> : null;
  if (success && !showForm) return success;

  if (vm.retrying) {
    return <Dialog icon="document" title="Chờ xác nhận gửi đơn">
      <Failure failure={vm.failure} />
      <Button label={vm.pending ? 'Đang gửi…' : 'Thử gửi lại'} disabled={vm.pending} onPress={() => void vm.submit()} />
      <Button label="Hủy" tone="plain" disabled={vm.pending} onPress={back} />
    </Dialog>;
  }

  if (existing && !saved) {
    return <Dialog icon="document" title="Bạn đã gửi đơn cho bài này">
      <Button label="Xem đơn ứng tuyển" onPress={() => openApplication(existing)} />
      <Button label="Quay lại" tone="plain" onPress={back} />
    </Dialog>;
  }

  if (!post || !account) {
    if (success) return success;
    const state = <LoadState query={post ? vm.me : vm.post} empty={post ? 'Không tìm thấy hồ sơ.' : 'Không tìm thấy bài tuyển.'} />;
    return showForm ? <Page title="Ứng tuyển" back={back}>{state}</Page> : <Dialog>
      {state}
      <Button label="Hủy" tone="plain" onPress={back} />
    </Dialog>;
  }

  if (!saved && (post.viewer.applyBlockedReason || post.status !== 'OPEN' || !account.profile)) {
    const detail = !account.profile ? 'Hãy hoàn tất hồ sơ Multition trước khi gửi đơn.'
      : post.viewer.applyBlockedReason === 'ALREADY_IN_TEAM' ? 'Bạn đã có đội trong cuộc thi này.'
      : 'Bài tuyển đã dừng nhận đơn.';
    return <Dialog icon="document" title="Chưa thể gửi ứng tuyển" detail={detail}>
      <Failure failure={vm.failure} />
      <Button label="Quay lại" tone="plain" onPress={back} />
    </Dialog>;
  }

  const title = `Ứng tuyển vào ${post.team.name}`;
  const summary = `${post.role} · ${post.competition.title}`;
  const staleCv = !!vm.cvId && !selectedCv;
  const cvPanel = <Panel>
    <Label>CV đính kèm (tùy chọn)</Label>
    {currentCv ? <Pressable accessibilityRole="checkbox" accessibilityLabel="Chia sẻ CV cho đơn này"
      accessibilityState={{ checked: selectedCv, disabled: vm.pending }} disabled={vm.pending}
      style={styles.cvChoice} onPress={() => vm.setCvId(selectedCv ? null : currentCv.id)}>
      <Body>{selectedCv ? `☑ ${currentCv.fileName}` : '☐  Chọn chia sẻ CV cho đơn này'}</Body>
    </Pressable> : <Body>Bạn vẫn có thể gửi đơn khi chưa tải CV lên.</Body>}
    {staleCv && <Button label="Bỏ chọn CV đã thay đổi" tone="secondary" onPress={() => vm.setCvId(null)} />}
  </Panel>;
  if (!showForm) {
    return <Dialog title={title} detail={summary}>
      {cvPanel}
      <Failure failure={vm.failure} />
      <Button label={vm.pending ? 'Đang gửi…' : 'Gửi ứng tuyển'} disabled={staleCv || vm.pending}
        onPress={() => void vm.submit()} />
      <Button label="Hủy" tone="plain" disabled={vm.pending} onPress={back} />
    </Dialog>;
  }

  const length = [...vm.message].length;
  const invalidDraft = staleCv || length > 1000;
  return <><Page title="Ứng tuyển" back={back} keyboard
    footer={<Button label={vm.pending ? 'Đang gửi…' : 'Gửi đơn ứng tuyển'} onPress={() => void vm.submit()}
      disabled={invalidDraft || vm.pending || !!saved} />}>
    <Panel>
      <Label>{title}</Label>
      <Body>{`Vai trò ${post.role} · ${post.slotsRemaining} suất`}</Body>
    </Panel>
    {verificationPending && <Notice title="Cuộc thi chưa xác minh">
      Bạn có thể gửi đơn. Trưởng đội xác nhận thành viên sau khi cuộc thi được xác minh.
    </Notice>}
    <Label>Lời nhắn (tùy chọn)</Label>
    <TextInput accessibilityLabel="Lời nhắn cho trưởng đội" multiline value={vm.message}
      onChangeText={vm.setMessage} placeholder="Viết lời nhắn cho trưởng đội"
      placeholderTextColor={colors.muted} style={styles.input} editable={!vm.pending} />
    {length > 1000 && <Notice error>Lời nhắn chỉ được dài tối đa 1000 ký tự.</Notice>}
    {cvPanel}
    <Failure failure={vm.failure} />
  </Page>
  {success && <Modal visible transparent animationType="fade" onRequestClose={back}>{success}</Modal>}
  </>;
}

const styles = StyleSheet.create({
  cvChoice: { minHeight: 48, justifyContent: 'center' },
  input: {
    minHeight: 64, backgroundColor: colors.paper, borderWidth: 1, borderColor: palette.outline,
    borderRadius: 12, padding: 11, color: palette.ink, fontSize: 14, textAlignVertical: 'top', marginTop: -8,
  },
});
