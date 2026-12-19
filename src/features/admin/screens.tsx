import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { FormChoice } from '@/components/form-choice';
import { FormField } from '@/components/form-field';

import { Body, Button, Heading, Label, LoadState, Notice, Page, PageItems, Panel, Row } from '../applications/ui';
import type { CompetitionSummary } from '../discovery/api';
import { Badge, categoryLabels, formatDate } from '../discovery/ui';
import { isEvidenceUrl } from '../profile/form';
import { ApiError } from '../../lib/api';
import type { Review, ReviewInput } from './api';
import { CompetitionEditor } from './editor';
import { adminError, useQueue, useReview, useVerifiedCompetitions } from './view-models';

const verificationLabels: Record<Review['verificationStatus'], string> = {
  PENDING_VERIFICATION: 'Chờ xác minh',
  VERIFIED: 'Đã xác minh',
  REJECTED: 'Đã từ chối',
  MERGED: 'Đã gộp',
};

function PendingList({ open }: { open: (id: string) => void }) {
  const pages = useQueue();
  return <>
    <PageItems pages={pages} empty="Không có đề xuất đang chờ xác minh." emptyIcon="trophy">
      {(item) => <Panel key={item.id}>
        <Label>{item.title}</Label>
        <Body>{item.latestRecruitmentPost
          ? `${item.latestRecruitmentPost.team.name} · ${item.latestRecruitmentPost.role}` : item.organizerName}</Body>
        <Button label={`Xem đề xuất ${item.title}`} tone="secondary" onPress={() => open(item.id)} />
      </Panel>}
    </PageItems>
    <Button label="Làm mới hàng chờ" tone="plain" onPress={pages.retry} />
  </>;
}

function VerifiedList({ select, pending, choosing, selected, onSearch }: {
  select: (item: CompetitionSummary) => void; pending?: boolean; choosing?: boolean;
  selected?: string; onSearch?: () => void;
}) {
  const [keyword, setKeyword] = useState('');
  const pages = useVerifiedCompetitions(keyword);
  return <>
    <FormField label="Tìm cuộc thi đã xác minh" maxLength={100} value={keyword} editable={!pending}
      onChangeText={(text) => { setKeyword(text); onSearch?.(); }} />
    <PageItems pages={pages} empty="Không có cuộc thi phù hợp." emptyIcon={keyword.trim() ? 'search' : 'trophy'}>
      {(item) => choosing
        ? <Panel key={item.id} tint={selected === item.id}>
          <Label>{item.title}</Label>
          <Body>{item.organizerName}</Body>
          <Button label={selected === item.id ? 'Đã chọn' : `Chọn ${item.title}`} tone="secondary" disabled={pending}
            onPress={() => select(item)} />
        </Panel>
        : <Row key={item.id} icon="trophy" title={item.title} subtitle={item.organizerName}
          onPress={() => select(item)} />}
    </PageItems>
  </>;
}

export function QueueScreen({ back, open }: { back: () => void; open: (id: string) => void }) {
  const [verified, setVerified] = useState(false);
  return <Page title="Duyệt cuộc thi" back={back} white keyboard={verified}>
    <View style={styles.choices}>
      <FormChoice label="Chờ xác minh" selected={!verified} onPress={() => setVerified(false)} />
      <FormChoice label="Đã xác minh" selected={verified} onPress={() => setVerified(true)} />
    </View>
    {verified ? <VerifiedList select={(item) => open(item.id)} /> : <PendingList open={open} />}
  </Page>;
}

function MergeForm({ pending, submit }: { pending: boolean; submit: (input: ReviewInput) => void }) {
  const [target, setTarget] = useState<string>();
  return <>
    <Heading>Chọn cuộc thi đã có</Heading>
    <VerifiedList choosing selected={target} pending={pending}
      select={(item) => setTarget(item.id)} onSearch={() => setTarget(undefined)} />
    <Button label="Gộp và giữ bài tuyển" disabled={!target || pending} onPress={() => {
      if (target) submit({ action: 'MERGE', canonicalCompetitionId: target, closeConflictingTeams: false });
    }} />
  </>;
}

export function ReviewScreen({ id, back, openPost, openCompetition, openReview }: {
  id: string; back: () => void; openPost: (id: string) => void; openCompetition: (id: string) => void;
  openReview: (id: string) => void;
}) {
  const vm = useReview(id);
  const [mode, setMode] = useState<'detail' | 'edit' | 'merge' | 'reject'>('detail');
  const [reason, setReason] = useState('');
  const [linkError, setLinkError] = useState(false);
  const change = (next: typeof mode) => { vm.clearError(); setMode(next); };

  if (vm.saved) {
    const { record, action } = vm.saved;
    const resultLabels = { VERIFY: 'Đã xác minh cuộc thi', UPDATE: 'Đã cập nhật cuộc thi',
      MERGE: 'Đã gộp đề xuất', REJECT: 'Đã từ chối đề xuất' };
    const postId = record.latestRecruitmentPost?.id;
    const competitionId = record.mergedIntoCompetitionId ?? (record.verificationStatus === 'VERIFIED' ? record.id : null);
    return <Page title="Kết quả xử lý" back={back} white>
      <Panel><Heading>{resultLabels[action]}</Heading><Body>{record.title}</Body>
        {record.reviewReason && <Body>{record.reviewReason}</Body>}
      </Panel>
      <Button label="Về danh sách duyệt" tone="secondary" onPress={back} />
      {postId && <Button label="Xem trạng thái bài tuyển" tone="secondary" onPress={() => openPost(postId)} />}
      {competitionId && <Button label="Xem cuộc thi" tone="secondary" onPress={() => openCompetition(competitionId)} />}
    </Page>;
  }
  if (vm.result.status !== 'ready') return <Page title="Chi tiết cuộc thi" back={back} white>
    <LoadState query={vm} empty="Không tìm thấy cuộc thi." />
  </Page>;

  const review = vm.result.data;
  const pending = review.verificationStatus === 'PENDING_VERIFICATION';
  const resolved = vm.error instanceof ApiError && vm.error.code === 'COMPETITION_REVIEW_RESOLVED';
  const duplicate = vm.error instanceof ApiError && vm.error.code === 'COMPETITION_ALREADY_EXISTS' &&
    vm.error.resource?.kind === 'COMPETITION' ? vm.error.resource.id : undefined;
  const reload = () => { setMode('detail'); vm.reload(); };
  const awaitingResult = vm.blocked || resolved || !!vm.retryInput;
  if (mode === 'edit' && !awaitingResult) {
    return <CompetitionEditor record={review} pending={vm.pending} back={() => change('detail')}
      failure={vm.error ? adminError(vm.error) : undefined}
      openDuplicate={duplicate ? () => openReview(duplicate) : undefined}
      submit={(input) => void vm.submit(input)} />;
  }

  async function openOfficial() {
    setLinkError(false);
    try {
      if (!isEvidenceUrl(review.officialUrl)) throw new Error('Invalid official URL');
      await Linking.openURL(review.officialUrl);
    } catch {
      setLinkError(true);
    }
  }

  const title = vm.conflict ? 'Gộp cuộc thi' : mode === 'merge' ? 'Gộp đề xuất'
    : mode === 'reject' ? 'Từ chối đề xuất' : 'Chi tiết cuộc thi';
  return <Page title={title} white keyboard={mode === 'merge' || mode === 'reject'}
    back={vm.pending ? undefined : mode === 'detail' ? back : () => change('detail')}>
    {vm.error !== undefined && <Notice error>{adminError(vm.error)}</Notice>}
    {awaitingResult ? <>
      {vm.retryInput && <Button label="Thử lại quyết định" disabled={vm.pending}
        onPress={() => { if (vm.retryInput) void vm.submit(vm.retryInput); }} />}
      <Button label="Tải lại đề xuất" tone="secondary" disabled={vm.pending} onPress={reload} />
    </> : vm.conflict ? <>
      <Notice title="Xác nhận đóng tuyển của đội xung đột">
        Các đội phù hợp chuyển sang cuộc thi đích. Bài đang mở và đơn đang chờ của đội xung đột sẽ đóng. Lịch sử được giữ lại.
      </Notice>
      <Button label="Đóng bài tuyển trùng và gộp" tone="danger" disabled={vm.pending}
        onPress={() => { if (vm.conflict) void vm.submit({ ...vm.conflict, closeConflictingTeams: true }); }} />
      <Button label="Hủy, chọn lại cuộc thi" tone="secondary" disabled={vm.pending} onPress={vm.clearError} />
    </> : <>
      {mode === 'detail' && <>
        <Panel>
          <View style={styles.choices}>
            <Badge tone={pending ? 'warning' : 'accent'}>{verificationLabels[review.verificationStatus]}</Badge>
            {review.featured && <Badge tone="neutral">Nổi bật</Badge>}
          </View>
          <Heading>{review.title}</Heading>
          <Body>{review.organizerName} · {categoryLabels[review.category]}</Body>
          {review.description && <Body>{review.description}</Body>}
          {review.registrationDeadlineAt && <Body>Hạn đăng ký · {formatDate(review.registrationDeadlineAt)}</Body>}
          <Button label="Mở nguồn chính thức" tone="secondary" onPress={() => void openOfficial()} />
          {linkError && <Notice error>Không mở được nguồn chính thức.</Notice>}
        </Panel>
        {review.latestRecruitmentPost && <Row icon="people" title={review.latestRecruitmentPost.team.name}
          subtitle={`Bài tuyển ${review.latestRecruitmentPost.role}`} onPress={() => {
            if (review.latestRecruitmentPost) openPost(review.latestRecruitmentPost.id);
          }} />}
        {review.reviewReason && <Notice title="Lý do từ chối">{review.reviewReason}</Notice>}
        {(pending || review.verificationStatus === 'VERIFIED') &&
          <Button label={pending ? 'Chỉnh sửa và xác minh' : 'Chỉnh sửa thông tin'} disabled={vm.pending}
            onPress={() => change('edit')} />}
        {pending && <>
          <Button label="Gộp vào cuộc thi đã có" tone="secondary" disabled={vm.pending} onPress={() => change('merge')} />
          <Button label="Từ chối đề xuất" tone="plain" disabled={vm.pending} onPress={() => change('reject')} />
        </>}
      </>}
      {mode === 'merge' && <MergeForm pending={vm.pending} submit={(input) => void vm.submit(input)} />}
      {mode === 'reject' && <>
        <FormField label="Lý do từ chối" maxLength={500} value={reason} onChangeText={setReason}
          editable={!vm.pending} multiline />
        <Notice title="Bài tuyển và đơn đang chờ sẽ đóng">Trưởng đội và ứng viên nhận thông báo kèm lý do.</Notice>
        <Button label="Xác nhận từ chối" tone="danger" disabled={vm.pending || !reason.trim()}
          onPress={() => void vm.submit({ action: 'REJECT', reason: reason.trim() })} />
      </>}
    </>}
  </Page>;
}

const styles = StyleSheet.create({ choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } });
