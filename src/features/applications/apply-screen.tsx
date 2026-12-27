import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { BackHandler, Modal, Pressable, StyleSheet, View } from 'react-native';

import { FormField } from '@/components/form-field';
import { colors, Icon } from '@/features/discovery/ui';

import { CvUpload } from '@/features/profile/cv-upload';
import { useCvActions } from '@/features/profile/view-models';

import type { Application } from './api';
import { Body, Button, Dialog, Failure, Heading, Label, LoadState, Notice, Page, Panel } from './ui';
import { useApplyViewModel } from './view-models';

export function ApplyScreen({ postId, back, home, myApplications, openApplication }: {
  postId?: string;
  back: () => void;
  home: () => void;
  myApplications: (application: Application) => void;
  openApplication: (id: string) => void;
}) {
  const vm = useApplyViewModel(postId);
  const cv = useCvActions(vm.me);
  const busy = vm.pending || cv.pending;
  useFocusEffect(useCallback(() => {
    if (!busy) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => listener.remove();
  }, [busy]));
  const post = vm.post.result.status === 'ready' ? vm.post.result.data : null;
  const account = vm.me.result.status === 'ready' ? vm.me.result.data : null;
  const currentCv = account?.cv;
  const selectedCv = !!vm.cvId && currentCv?.id === vm.cvId;
  const existing = vm.existingId ?? post?.viewer.applicationId;
  const verificationPending = post?.competition.verificationStatus === 'PENDING_VERIFICATION';

  const saved = vm.saved;
  const success = saved ? <Dialog icon="success" title="Đã gửi ứng tuyển"
      detail={`${saved.post.team.name} đã nhận đơn của bạn.`}>
      <Button label="Xem ứng tuyển của tôi" onPress={() => myApplications(saved)} />
      <Button label="Về Trang chủ" onPress={home} tone="plain" />
    </Dialog> : null;

  if (vm.retrying) {
    return <Dialog icon="document" title="Chờ xác nhận gửi đơn" back={vm.pending ? undefined : back}>
      <Failure failure={vm.failure} />
      <Button label={vm.pending ? 'Đang gửi…' : 'Thử gửi lại'} disabled={vm.pending} onPress={() => void vm.submit()} />
      <Button label="Hủy" tone="plain" disabled={vm.pending} onPress={back} />
    </Dialog>;
  }

  if (existing && !saved) {
    return <Dialog icon="document" title="Bạn đã gửi đơn cho bài này" back={back}>
      <Button label="Xem đơn ứng tuyển" onPress={() => openApplication(existing)} />
      <Button label="Quay lại" tone="plain" onPress={back} />
    </Dialog>;
  }

  if (!post || !account) {
    if (success) return success;
    return <Page title="Ứng tuyển" back={back} white>
      <LoadState query={post ? vm.me : vm.post} empty={post ? 'Không tìm thấy hồ sơ.' : 'Không tìm thấy bài tuyển.'} />
    </Page>;
  }

  if (!saved && (post.viewer.applyBlockedReason || post.status !== 'OPEN' || !account.profile)) {
    const detail = !account.profile ? 'Hãy hoàn tất hồ sơ Multition trước khi gửi đơn.'
      : post.viewer.applyBlockedReason === 'ALREADY_IN_TEAM' ? 'Bạn đã có đội trong cuộc thi này.'
      : 'Bài tuyển đã dừng nhận đơn.';
    return <Dialog icon="document" title="Chưa thể gửi ứng tuyển" detail={detail} back={back}>
      <Failure failure={vm.failure} />
      <Button label="Quay lại" tone="plain" onPress={back} />
    </Dialog>;
  }

  const staleCv = !!vm.cvId && !selectedCv;
  const cvPanel = <Panel>
    <Label>CV đính kèm (tùy chọn)</Label>
    {(!currentCv || cv.attempt) && <>
      <Body>Bạn có thể gửi đơn mà không cần CV. PDF tải lên được lưu trong hồ sơ và chỉ chia sẻ khi bạn tích chọn bên dưới.</Body>
      <CvUpload vm={cv} disabled={vm.pending} />
    </>}
    {currentCv && <Pressable accessibilityRole="checkbox" accessibilityLabel="Chia sẻ CV cho đơn này"
      accessibilityState={{ checked: selectedCv, disabled: vm.pending }} disabled={vm.pending}
      accessibilityHint={currentCv.fileName} onPress={() => vm.setCvId(selectedCv ? null : currentCv.id)}
      style={({ pressed }) => [styles.cvChoice, (pressed || selectedCv) && styles.cvSelected]}>
      <View aria-hidden style={[styles.checkbox, selectedCv && styles.checkboxSelected]}>
        {selectedCv && <Icon name="check" size={16} color={colors.paper} />}
      </View>
      <View style={styles.cvText}><Label>Chia sẻ CV cho đơn này</Label><Body>{currentCv.fileName}</Body></View>
    </Pressable>}
    {staleCv && <Button label="Bỏ chọn CV đã thay đổi" tone="secondary" onPress={() => vm.setCvId(null)} />}
  </Panel>;

  const length = [...vm.message].length;
  const refreshing = vm.me.refreshing || vm.post.refreshing;
  const needsRefresh = !!vm.me.refreshError || !!vm.post.refreshError;
  const invalidDraft = staleCv || length > 1000 || !!cv.attempt || refreshing || needsRefresh;
  return <><Page title="Ứng tuyển" back={busy ? undefined : back} keyboard white
    footer={needsRefresh ? <Button label="Tải lại hồ sơ và bài tuyển" disabled={busy || refreshing}
      onPress={() => { vm.me.retry(); vm.post.retry(); }} /> : <Button label={vm.pending ? 'Đang gửi…' : 'Gửi đơn ứng tuyển'} onPress={() => void vm.submit()}
      disabled={invalidDraft || busy || !!saved} />}>
    <Panel>
      <Heading>{post.team.name}</Heading>
      <Body>{post.competition.title}</Body>
      <Body>{`Vai trò ${post.role} · ${post.slotsRemaining} suất`}</Body>
    </Panel>
    {verificationPending && <Notice title="Cuộc thi chưa xác minh">
      Bạn có thể gửi đơn. Trưởng đội xác nhận thành viên sau khi cuộc thi được xác minh.
    </Notice>}
    <FormField label="Lời nhắn (tùy chọn)" accessibilityLabel="Lời nhắn cho trưởng đội" multiline value={vm.message}
      onChangeText={vm.setMessage} placeholder="Viết lời nhắn cho trưởng đội" editable={!vm.pending}
      helperText={length >= 900 ? `${length.toLocaleString('vi-VN')} / 1.000 ký tự` : undefined}
      error={length > 1000 ? 'Lời nhắn tối đa 1.000 ký tự.' : undefined} />
    {needsRefresh && <Notice error>Chưa kiểm tra được thông tin mới nhất. Hãy tải lại trước khi gửi đơn.</Notice>}
    {cvPanel}
    <Failure failure={vm.failure} />
  </Page>
  {success && <Modal visible transparent animationType="fade" onRequestClose={back}>{success}</Modal>}
  </>;
}

const styles = StyleSheet.create({
  cvChoice: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 10 },
  cvSelected: { backgroundColor: colors.mint },
  checkbox: { width: 22, height: 22, borderRadius: 5, borderWidth: 1, borderColor: colors.muted,
    alignItems: 'center', justifyContent: 'center' },
  checkboxSelected: { backgroundColor: colors.teal, borderColor: colors.teal },
  cvText: { flex: 1, gap: 2 },
});
