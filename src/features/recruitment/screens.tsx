import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useCallback, type PropsWithChildren } from 'react';
import { BackHandler, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { ManagedPost, Team } from '@/features/applications/api';
import { Body, Button, Heading, Label, LoadState, Notice, Page, PageItems, Panel, Row } from '@/features/applications/ui';
import { Badge, categoryLabels, colors, formatTeamSize, modes } from '@/features/discovery/ui';

import { deadlineLabel, type PostFields } from './form';
import { recruitmentError, useEditPostViewModel, useManagedPost, usePublishViewModel } from './view-models';

function Field({ label, value, onChange, hint, numeric, url, search, multiline, maxLength }: {
  label: string; value: string; onChange?: (value: string) => void; hint?: string;
  numeric?: boolean; url?: boolean; search?: boolean; multiline?: boolean; maxLength?: number;
}) {
  return <View style={styles.fieldGroup}>
    <Label>{label}</Label>
    {onChange ? <TextInput accessibilityLabel={label} value={value} onChangeText={onChange}
      keyboardType={numeric ? 'number-pad' : url ? 'url' : 'default'} multiline={multiline}
      placeholder={hint} placeholderTextColor={colors.muted} maxLength={maxLength}
      autoCapitalize={url || search ? 'none' : 'sentences'} autoCorrect={!url && !search}
      enterKeyHint={search ? 'search' : undefined}
      style={[styles.field, multiline && styles.multiline]} />
      : <View style={[styles.field, styles.readOnly]}><Body>{value}</Body></View>}
  </View>;
}

function Choices<T extends string>({ options, selected, select }: {
  options: Record<T, string>; selected: T; select: (value: T) => void;
}) {
  return <View accessibilityRole="radiogroup" style={styles.choices}>
    {(Object.keys(options) as T[]).map((option) => <Pressable key={option}
      accessibilityRole="radio" accessibilityState={{ checked: selected === option }}
      onPress={() => select(option)} style={[styles.choice, selected === option && styles.selected]}>
      <Text style={styles.choiceText}>{options[option]}</Text>
    </Pressable>)}
  </View>;
}

function PostInputs({ fields, change, locked }: {
  fields: PostFields; change: (fields: PostFields) => void; locked?: boolean;
}) {
  const field = <K extends keyof PostFields>(key: K) => (value: PostFields[K]) => change({ ...fields, [key]: value });
  return <>
    <Heading>Vị trí tuyển</Heading>
    <View style={styles.pair}>
      <View style={styles.grow}><Field label="Vai trò" value={fields.role} onChange={locked ? undefined : field('role')} maxLength={80} /></View>
      <View style={styles.short}><Field label="Số suất" value={fields.slots} onChange={locked ? undefined : field('slots')} numeric /></View>
    </View>
    {locked && <Body>Vai trò và số suất được khóa vì bài đã nhận đơn.</Body>}
    <Field label="Kỹ năng mong muốn" value={fields.skills} onChange={field('skills')} hint="Figma, nghiên cứu người dùng" />
    <Field label="Mô tả công việc" value={fields.description} onChange={field('description')} maxLength={3000} multiline />
    <Heading>Cam kết</Heading>
    <Label>Hình thức tham gia</Label>
    <Choices options={modes} selected={fields.mode} select={field('mode')} />
    <View style={styles.pair}>
      <View style={styles.grow}><Field label="Giờ/tuần tối thiểu" value={fields.minHours} onChange={field('minHours')} numeric maxLength={3} /></View>
      <View style={styles.grow}><Field label="Giờ/tuần tối đa" value={fields.maxHours} onChange={field('maxHours')} numeric maxLength={3} /></View>
    </View>
    <Field label="Mục tiêu của đội" value={fields.goal} onChange={field('goal')} maxLength={300} multiline hint="Không bắt buộc" />
    <Field label="Hạn nhận đơn" value={fields.deadline} onChange={field('deadline')} hint="DD/MM/YYYY · Giờ Việt Nam" maxLength={10} />
  </>;
}

function Feedback({ error, failure }: { error?: string; failure?: { cause: unknown } }) {
  if (!error && !failure) return null;
  return <Notice error>{error ?? recruitmentError(failure?.cause)}</Notice>;
}

function PendingVerification({ children }: PropsWithChildren) {
  return <Notice title="Cuộc thi đang chờ xác minh">{children}</Notice>;
}

type PublishProps = {
  teamId?: string;
  leave: () => void;
  home: () => void;
  manage: (teamId: string) => void;
  search: (post: ManagedPost) => void;
};

export function PublishScreen({ teamId, leave, home, manage, search }: PublishProps) {
  const vm = usePublishViewModel(teamId);
  const { reset, setStage } = vm;
  const back = useCallback(() => {
    if (vm.pending || vm.unconfirmed) return;
    if (vm.stage !== 'form' && !vm.saved) setStage('form');
    else {
      reset();
      leave();
    }
  }, [vm.pending, vm.unconfirmed, vm.stage, vm.saved, reset, setStage, leave]);

  useFocusEffect(useCallback(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      back();
      return true;
    });
    return () => listener.remove();
  }, [back]));

  const saved = vm.saved;
  if (saved) {
    const pending = saved.competition.verificationStatus === 'PENDING_VERIFICATION';
    return <Page title={pending ? 'Đăng bài thành công' : 'Bài tuyển của bạn'} back={back} white={!pending}>
      <Panel tint={!pending}>
        {!pending && <Image source={require('../../../assets/images/recruitment-success.svg')} style={styles.successIcon} />}
        <Heading>{pending ? 'Đã đăng bài tuyển' : 'Bài tuyển đã lên sóng.'}</Heading>
        <Body>{saved.team.name} đã xuất hiện ở mục Tìm kiếm → Đội.</Body>
        <Body>{saved.competition.title}</Body>
      </Panel>
      {pending && <PendingVerification>Bạn có thể nhận hồ sơ ứng viên. Việc xác nhận thành viên mở sau khi cuộc thi được xác minh.</PendingVerification>}
      <Button label={pending ? 'Quản lý bài tuyển' : `Quản lý đội ${saved.team.name}`} onPress={() => { vm.reset(); manage(saved.team.id); }} />
      <Button label={pending ? 'Xem trong Tìm kiếm → Đội' : 'Về trang chủ'} tone="secondary"
        onPress={() => { vm.reset(); if (pending) search(saved); else home(); }} />
    </Page>;
  }

  if (vm.stage === 'competition') {
    return <Page title="Chọn cuộc thi" back={back} keyboard keyboardShouldPersistTaps="always"
      footer={<Button label="Đề xuất cuộc thi" tone="secondary" onPress={() => {
        Keyboard.dismiss();
        vm.setProposing(true);
        vm.setStage('form');
      }} />}>
      <Field label="Từ khóa cuộc thi" value={vm.keyword} onChange={vm.setKeyword}
        hint="Tên cuộc thi hoặc ban tổ chức" maxLength={100} search />
      <Heading>Cuộc thi đã xác minh</Heading>
      <PageItems pages={vm.competitions} empty="Không tìm thấy cuộc thi phù hợp."
        emptyIcon={vm.keyword.trim() ? 'search' : 'trophy'}>
        {(item) => <Row key={item.id} title={item.title} subtitle={item.organizerName} onPress={() => {
          Keyboard.dismiss();
          vm.setCompetitionId(item.id);
          vm.setProposing(false);
          vm.setStage('form');
        }} />}
      </PageItems>
    </Page>;
  }

  if (vm.stage === 'preview' && vm.preview) {
    const { input, teamName, competition } = vm.preview;
    const proposal = 'newTeam' in input && 'competitionProposal' in input.newTeam ? input.newTeam.competitionProposal : undefined;
    const { post } = input;
    const { commitment } = post;
    const pending = proposal || competition?.verificationStatus === 'PENDING_VERIFICATION';
    const publishLabel = vm.pending ? 'Đang đăng bài…' : vm.unconfirmed ? 'Thử đăng lại'
      : proposal ? 'Gửi đề xuất và đăng tuyển' : 'Đăng bài tuyển';
    return <Page title="Xem trước" back={!vm.pending && !vm.unconfirmed ? back : undefined} white={!pending}
      footer={<Button label={publishLabel} disabled={vm.pending} onPress={vm.publish} />}>
      {pending ? <PendingVerification>Bài tuyển sẽ xuất hiện ở Tìm kiếm → Đội sau khi đăng.</PendingVerification> : <Badge>Bản xem trước</Badge>}
      {proposal && <Panel>
        <Heading>{proposal.title}</Heading>
        <Body>{proposal.organizerName} · {categoryLabels[proposal.category]}</Body>
        <Body>{proposal.officialUrl}</Body>
      </Panel>}
      <Panel>
        <View style={styles.pair}>
          {competition?.coverImageUrl && <Image source={competition.coverImageUrl} contentFit="cover" style={styles.thumbnail} />}
          <View style={styles.grow}>
            <Heading>{teamName} · {post.role}</Heading>
            {!proposal && <Body>{competition?.title}</Body>}
            <Body>{post.slotsTotal} suất{post.requiredSkills.length > 0 ? ` · ${post.requiredSkills.join(', ')}` : ''}</Body>
            <Body>{modes[commitment.mode]} · {commitment.minHoursPerWeek}–{commitment.maxHoursPerWeek} giờ/tuần</Body>
            <Body>Hạn nhận đơn {deadlineLabel(post.closesAt)}</Body>
          </View>
        </View>
      </Panel>
      {post.goal && <><Label>Mục tiêu</Label><Body>{post.goal}</Body></>}
      <Label>Bạn sẽ đóng góp</Label>
      <Body>{post.description}</Body>
      <Feedback error={vm.error} failure={vm.failure} />
      {vm.unconfirmed && <Body>Thử lại sẽ gửi cùng yêu cầu để tránh tạo bài trùng.</Body>}
      {!vm.unconfirmed && <Button label="Chỉnh sửa nội dung" tone="secondary" disabled={vm.pending} onPress={back} />}
    </Page>;
  }

  const { selectedTeam, selectedCompetition } = vm;
  const teamSizeHint = selectedCompetition && formatTeamSize({
    minTeamSize: Math.max(2, selectedCompetition.minTeamSize ?? 2),
    maxTeamSize: selectedCompetition.maxTeamSize,
  });
  return <Page title="Đăng bài tuyển" back={back} white keyboard footer={<View style={styles.formFooter}>
    <Feedback error={vm.error} failure={vm.failure} />
    <Button label="Xem trước bài tuyển" onPress={() => { Keyboard.dismiss(); vm.review(); }} />
  </View>}>
    <Heading>{vm.proposing && !vm.forExistingTeam ? 'Đề xuất cuộc thi' : 'Cuộc thi và đội'}</Heading>
    {vm.forExistingTeam ? <>
      {vm.teamId ? <>
        {selectedTeam ? <Panel>
          <Heading>{selectedTeam.team.name}</Heading>
          <Body>{selectedTeam.team.competition.title}</Body>
          {selectedTeam.team.competition.verificationStatus === 'PENDING_VERIFICATION' && <Badge tone="warning">Chờ xác minh</Badge>}
          <Body>{selectedTeam.team.confirmedMemberCount}/{selectedTeam.team.targetTeamSize} thành viên · Còn {selectedTeam.availableToPublish} suất có thể đăng</Body>
        </Panel> : <LoadState query={vm.team} empty="Đội không còn khả dụng." />}
        <Button label="Chọn đội khác" tone="secondary" onPress={() => vm.setTeamId(undefined)} />
      </> : <PageItems pages={vm.teams} empty="Bạn chưa có đội đang quản lý.">
        {(item) => <Row key={item.id} title={item.team.name} subtitle={item.team.competition.title} onPress={() => vm.setTeamId(item.id)} />}
      </PageItems>}
    </> : <>
      {vm.proposing ? <>
        <Field label="Tên cuộc thi" value={vm.proposal.title} maxLength={160} onChange={(title) => vm.setProposal({ ...vm.proposal, title })} />
        <Field label="Ban tổ chức" value={vm.proposal.organizerName} maxLength={160}
          onChange={(organizerName) => vm.setProposal({ ...vm.proposal, organizerName })} />
        <Label>Lĩnh vực</Label>
        <Choices options={categoryLabels} selected={vm.proposal.category} select={(category) => vm.setProposal({ ...vm.proposal, category })} />
        <Field label="Link nguồn cuộc thi" value={vm.proposal.officialUrl} url hint="https://…" maxLength={2048}
          onChange={(officialUrl) => vm.setProposal({ ...vm.proposal, officialUrl })} />
        <Button label="Chọn cuộc thi có sẵn" tone="secondary" onPress={() => vm.setStage('competition')} />
        <Heading>Thông tin đội</Heading>
      </> : <>
        <Label>Cuộc thi</Label>
        {vm.competitionId && !selectedCompetition && <LoadState query={vm.competition} empty="Cuộc thi không còn khả dụng." />}
        <Row title={selectedCompetition?.title ?? 'Tìm và chọn cuộc thi'}
          subtitle={teamSizeHint ? `Quy mô đội · ${teamSizeHint}` : undefined}
          icon="search" onPress={() => vm.setStage('competition')} />
      </>}
      <Field label="Tên đội" value={vm.teamName} onChange={vm.setTeamName} maxLength={100} />
      <Field label="Quy mô đội" value={vm.teamSize} onChange={vm.setTeamSize} numeric hint="Tính cả trưởng đội" />
    </>}
    <PostInputs fields={vm.fields} change={vm.setFields} />
  </Page>;
}

export function EditPostScreen({ teamId, postId, back }: { teamId?: string; postId?: string; back: () => void }) {
  const source = useManagedPost(teamId, postId);
  if (source.result.status === 'ready') {
    return <EditForm original={source.result.data} back={back} />;
  }
  return <Page title="Chỉnh sửa bài tuyển" back={back} white>
    <LoadState query={source} empty="Bài tuyển không còn khả dụng." />
  </Page>;
}

function EditForm({ original, back }: {
  original: { team: Team; post: ManagedPost };
  back: () => void;
}) {
  const source = useManagedPost(original.team.team.id, original.post.id);
  const current = source.result.status === 'ready' ? source.result.data : original;
  const vm = useEditPostViewModel(original.post, current.post, current.team, source.retry, back);
  const active = current.post.status === 'OPEN' && source.result.status === 'ready';
  return <Page title="Chỉnh sửa bài tuyển" back={vm.pending ? undefined : back} white keyboard footer={active &&
    <Button label={vm.pending ? 'Đang cập nhật…' : 'Cập nhật bài đăng'} disabled={vm.pending} onPress={() => { Keyboard.dismiss(); void vm.save(); }} />}>
    <Heading>Bài tuyển của {current.post.team.name}</Heading>
    {!active && (source.result.status === 'ready' ? <Notice>Bài tuyển đã dừng nhận đơn.</Notice>
      : <LoadState query={source} empty="Bài tuyển không còn khả dụng." />)}
    {active && <>
      <Field label="Cuộc thi" value={current.post.competition.title} />
      <Field label="Tên đội" value={current.post.team.name} />
      <Body>Đội có thể dành tối đa {vm.available} suất cho bài này.</Body>
      <PostInputs fields={vm.locked ? { ...vm.fields, role: current.post.role, slots: String(current.post.slotsTotal) } : vm.fields}
        change={vm.setFields} locked={vm.locked} />
    </>}
    <Feedback error={vm.error} failure={vm.failure} />
  </Page>;
}

const styles = StyleSheet.create({
  fieldGroup: { gap: 6 },
  formFooter: { gap: 8 },
  field: { minHeight: 52, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 10,
    fontSize: 15, color: colors.ink, borderWidth: 1, borderColor: colors.border, borderRadius: 12, backgroundColor: colors.paper },
  readOnly: { backgroundColor: colors.surface },
  multiline: { minHeight: 76, textAlignVertical: 'top' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { minHeight: 48, justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12 },
  selected: { borderColor: colors.teal, backgroundColor: colors.mint },
  choiceText: { fontWeight: '600', color: colors.ink },
  pair: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  grow: { flex: 1, gap: 4 },
  short: { flexBasis: 90 },
  thumbnail: { width: 64, height: 78, borderRadius: 12 },
  successIcon: { width: 38.5, height: 38.5 },
});
