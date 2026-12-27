import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState, type PropsWithChildren } from 'react';
import { BackHandler, Keyboard, Pressable, StyleSheet, Text, View, type LayoutChangeEvent, type ScrollView } from 'react-native';

import { DateField } from '@/components/date-field';
import { FieldError, fieldErrorColor, FormField } from '@/components/form-field';
import type { ManagedPost, Team } from '@/features/applications/api';
import { Body, Button, ConfirmSheet, Heading, Label, LoadState, Notice, Page, PageItems, Panel, Row } from '@/features/applications/ui';
import { Badge, categoryLabels, colors, formatTeamSize, modes } from '@/features/discovery/ui';
import { deadlineWithTime, registrationClosed } from '@/lib/vietnam-date';

import { integer, type FieldErrors, type PostFields } from './form';
import { recruitmentError, useEditPostViewModel, useManagedPost, usePublishViewModel } from './view-models';

function Field({ label, value, onChange, hint, error, numeric, url, search, multiline, maxLength, disabled }: {
  label: string; value: string; onChange?: (value: string) => void; hint?: string;
  error?: string; numeric?: boolean; url?: boolean; search?: boolean; multiline?: boolean; maxLength?: number;
  disabled?: boolean;
}) {
  if (onChange) return <FormField label={label} value={value} onChangeText={onChange}
    keyboardType={numeric ? 'number-pad' : url ? 'url' : 'default'} multiline={multiline}
    placeholder={hint} maxLength={maxLength} editable={!disabled} error={error}
    autoCapitalize={url || search ? 'none' : 'sentences'} autoCorrect={!url && !search}
    enterKeyHint={search ? 'search' : undefined} />;
  return <View style={styles.fieldGroup}>
    <Label>{label}</Label>
    <View style={styles.readOnly}><Body>{value}</Body></View>
  </View>;
}

function Choices<T extends string>({ options, selected, select, disabled }: {
  options: Record<T, string>; selected: T; select: (value: T) => void; disabled?: boolean;
}) {
  return <View accessibilityRole="radiogroup" style={styles.choices}>
    {(Object.keys(options) as T[]).map((option) => <Pressable key={option}
      accessibilityRole="radio" accessibilityState={{ checked: selected === option, disabled }} disabled={disabled}
      onPress={() => select(option)}
      style={({ pressed }) => [styles.choice, selected === option && styles.selected, pressed && styles.pressed,
        disabled && styles.disabled]}>
      <Text style={styles.choiceText}>{options[option]}</Text>
    </Pressable>)}
  </View>;
}

function Seats({ value, maximum, onChange, error, locked, disabled }: {
  value: string; maximum?: number; onChange: (value: string) => void; error?: string; locked?: boolean; disabled?: boolean;
}) {
  const count = integer(value) || 1;
  const limit = maximum ?? 0;
  const controlsDisabled = locked || disabled || limit < 1;
  const decreaseDisabled = !!controlsDisabled || count <= 1;
  const increaseDisabled = !!controlsDisabled || count >= limit;
  return <View style={styles.fieldGroup}>
    <View style={[styles.seats, error && styles.errorBorder]}>
      <View style={styles.grow}>
        <Label>Số suất</Label>
        {!locked && <Body>{maximum === undefined ? 'Chọn đội và quy mô trước' : `Tối đa ${maximum} suất`}</Body>}
      </View>
      {!locked && <Pressable accessibilityRole="button" accessibilityLabel="Giảm số suất" disabled={decreaseDisabled}
        accessibilityState={{ disabled: decreaseDisabled }} onPress={() => onChange(String(Math.min(limit, count - 1)))}
        style={({ pressed }) => [styles.seatButton, decreaseDisabled && styles.disabled, pressed && styles.pressed]}>
        <Text style={styles.seatAction}>−</Text>
      </Pressable>}
      <Text accessibilityLabel={`${count} suất`} accessibilityLiveRegion="polite" style={styles.seatCount}>{count}</Text>
      {!locked && <Pressable accessibilityRole="button" accessibilityLabel="Tăng số suất" disabled={increaseDisabled}
        accessibilityState={{ disabled: increaseDisabled }} onPress={() => onChange(String(count + 1))}
        style={({ pressed }) => [styles.seatButton, increaseDisabled && styles.disabled, pressed && styles.pressed]}>
        <Text style={styles.seatAction}>+</Text>
      </Pressable>}
    </View>
    <FieldError message={error} />
  </View>;
}

const formGroups = {
  team: ['team', 'competition', 'proposalTitle', 'organizerName', 'officialUrl', 'teamName', 'teamSize'],
  position: ['role', 'slots', 'skills', 'description'],
  deadline: ['deadline'],
  commitment: ['hours', 'goal'],
} as const satisfies Record<string, readonly (keyof FieldErrors)[]>;

type FormGroup = keyof typeof formGroups;

function useRecruitmentFormScroll() {
  const ref = useRef<ScrollView>(null);
  const offsets = useRef<Partial<Record<FormGroup, number>>>({});

  function measure(group: FormGroup) {
    return (event: LayoutChangeEvent) => { offsets.current[group] = event.nativeEvent.layout.y; };
  }

  function scrollToError(errors: FieldErrors | undefined) {
    if (!errors) return;
    const group = (Object.keys(formGroups) as FormGroup[]).find((key) => formGroups[key].some((field) => !!errors[field]));
    if (group) requestAnimationFrame(() => ref.current?.scrollTo({ y: Math.max(0, (offsets.current[group] ?? 0) - 8) }));
  }

  return { ref, measure, scrollToError };
}

function PostInputs({ registrationDeadline, fields, change, errors = {}, available, locked, saving, measure }: {
  registrationDeadline?: string | null;
  fields: PostFields; change: (fields: PostFields) => void; errors?: FieldErrors;
  available?: number; locked?: boolean; saving?: boolean;
  measure: ReturnType<typeof useRecruitmentFormScroll>['measure'];
}) {
  const field = <K extends keyof PostFields>(key: K) => (value: PostFields[K]) => change({ ...fields, [key]: value });
  return <>
    <View style={styles.formGroup} onLayout={measure('position')}>
      <Heading>Vị trí tuyển</Heading>
      <Field label="Vai trò" value={fields.role} onChange={locked ? undefined : field('role')}
        error={errors.role} disabled={saving} maxLength={80} />
      <Seats value={fields.slots} maximum={available} onChange={field('slots')} error={errors.slots}
        locked={locked} disabled={saving} />
      {locked && <Body>Vai trò và số suất được khóa vì bài đã nhận đơn.</Body>}
      <Field label="Kỹ năng mong muốn (tùy chọn)" value={fields.skills} onChange={field('skills')}
        hint="Figma, nghiên cứu người dùng" error={errors.skills} disabled={saving} />
      <Field label="Mô tả công việc" value={fields.description} onChange={field('description')} maxLength={3000}
        error={errors.description} disabled={saving} multiline />
    </View>
    <View onLayout={measure('deadline')}>
      <DateField label="Hạn nhận đơn" value={fields.deadline} onChange={field('deadline')} error={errors.deadline} fromToday
        latest={registrationDeadline} disabled={saving || registrationClosed(registrationDeadline)}
        hint={registrationClosed(registrationDeadline) ? 'Cuộc thi đã hết hạn đăng ký.'
          : registrationDeadline ? `Muộn nhất là ${deadlineWithTime(registrationDeadline)} (giờ Việt Nam).`
          : 'Hạn mới chốt lúc 23:59 theo giờ Việt Nam.'} />
    </View>
    <View style={styles.formGroup} onLayout={measure('commitment')}>
      <Heading>Cam kết tham gia</Heading>
      <Label>Hình thức</Label>
      <Choices options={modes} selected={fields.mode} select={field('mode')} disabled={saving} />
      <View style={styles.fieldGroup}>
        <Label>Số giờ mỗi tuần</Label>
        <View style={styles.pair}>
          <View style={styles.grow}><Field label="Tối thiểu" value={fields.minHours} onChange={field('minHours')}
            disabled={saving} numeric maxLength={3} /></View>
          <View style={styles.grow}><Field label="Tối đa" value={fields.maxHours} onChange={field('maxHours')}
            disabled={saving} numeric maxLength={3} /></View>
        </View>
        <FieldError message={errors.hours} />
      </View>
      <Field label="Mục tiêu của đội (tùy chọn)" value={fields.goal} onChange={field('goal')} maxLength={300}
        error={errors.goal} disabled={saving} multiline />
    </View>
  </>;
}

function DraftStatus({ failed, discard }: { failed: boolean; discard?: () => void }) {
  const [confirm, setConfirm] = useState(false);
  return <>
    {failed && <Notice error>Không thể lưu bản nháp trên thiết bị.</Notice>}
    {discard && <View style={styles.draftStatus}>
      {!failed && <Body>Bản nháp lưu trên thiết bị</Body>}
      <Button label="Xóa bản nháp" tone="plain" onPress={() => setConfirm(true)} />
    </View>}
    <ConfirmSheet action={confirm && discard ? {
      title: 'Xóa bản nháp?', detail: 'Nội dung trong bản nháp sẽ bị xóa khỏi thiết bị.', label: 'Xóa bản nháp', danger: true,
      run: () => { setConfirm(false); discard(); },
    } : null} cancel={() => setConfirm(false)} pending={false} />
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
  competitionId?: string;
  checkPosts: (teamId?: string) => void;
  leave: (systemBack: boolean) => boolean;
  home: () => void;
  manage: (teamId: string) => void;
  search: (post: ManagedPost) => void;
};

export function PublishScreen({ teamId, competitionId, checkPosts, leave, home, manage, search }: PublishProps) {
  const vm = usePublishViewModel(teamId, competitionId);
  const formScroll = useRecruitmentFormScroll();
  const { reset, setStage } = vm;
  const [confirmExit, setConfirmExit] = useState(false);
  const checkStatus = () => {
    setConfirmExit(false);
    checkPosts(vm.preview && 'teamId' in vm.preview.input ? vm.preview.input.teamId : undefined);
  };
  const goBack = useCallback((systemBack: boolean) => {
    if (vm.pending) return true;
    if (vm.unconfirmed && vm.storageFailed) {
      setConfirmExit(true);
      return true;
    }
    if (vm.stage !== 'form' && !vm.saved && !vm.unconfirmed) {
      setStage('form');
      return true;
    }
    if (vm.saved) reset();
    // When the last tab has been popped, Android must be allowed to exit.
    // Returning to Home here would recreate the very history entry it just popped.
    return leave(systemBack);
  }, [vm.pending, vm.unconfirmed, vm.storageFailed, vm.stage, vm.saved, reset, setStage, leave]);
  const back = () => goBack(false);

  useFocusEffect(useCallback(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => goBack(true));
    return () => listener.remove();
  }, [goBack]));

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
    return <Page key="competition-picker" title="Chọn cuộc thi" back={back} keyboard keyboardShouldPersistTaps="always"
      footer={<Button label="Đề xuất cuộc thi" tone="secondary" onPress={() => {
        Keyboard.dismiss();
        vm.change({ proposing: true, competitionId: undefined });
        vm.setStage('form');
      }} />}>
      <Field label="Từ khóa cuộc thi" value={vm.keyword} onChange={vm.setKeyword}
        hint="Tên cuộc thi hoặc ban tổ chức" maxLength={100} search />
      <Heading>Cuộc thi đã xác minh</Heading>
      <PageItems pages={vm.competitions} empty="Không tìm thấy cuộc thi phù hợp."
        emptyIcon={vm.keyword.trim() ? 'search' : 'trophy'}>
        {(item) => {
          const closed = registrationClosed(item.registrationDeadlineAt);
          return <Row key={item.id} title={item.title} subtitle={closed ? 'Đã hết hạn đăng ký' : item.organizerName}
            onPress={closed ? undefined : () => {
              Keyboard.dismiss();
              vm.change({ competitionId: item.id, proposing: false });
              vm.setStage('form');
            }} />;
        }}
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
    return <Page key="preview" title="Xem trước bài tuyển" back={vm.pending ? undefined : back} white={!pending}
      footer={vm.retryExpired ? <Button label="Kiểm tra bài đã đăng" onPress={checkStatus} />
        : <Button label={publishLabel} disabled={vm.pending} onPress={vm.publish} />}>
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
            <Body>Hạn nhận đơn {deadlineWithTime(post.closesAt)}</Body>
          </View>
        </View>
      </Panel>
      {post.goal && <><Label>Mục tiêu</Label><Body>{post.goal}</Body></>}
      <Label>Bạn sẽ đóng góp</Label>
      <Body>{post.description}</Body>
      <Feedback error={vm.error} failure={vm.failure} />
      {vm.storageFailed && <Notice error>Thiết bị chưa lưu được bản nháp. Hãy giữ màn hình này khi thử lại.</Notice>}
      {vm.retryExpired ? <><Notice title="Phiên thử lại đã hết hạn">Vào mục Cá nhân, kiểm tra các bài đã đăng trước khi xóa bản nháp.</Notice>
        <DraftStatus failed={false} discard={vm.reset} /></>
        : vm.unconfirmed && <Body>Thử lại sẽ gửi cùng yêu cầu để tránh tạo bài trùng.</Body>}
      {vm.unconfirmed && !vm.retryExpired && <Button label="Kiểm tra bài đã đăng" tone="secondary"
        disabled={vm.pending} onPress={() => vm.storageFailed ? setConfirmExit(true) : checkStatus()} />}
      <ConfirmSheet pending={vm.pending} cancel={() => setConfirmExit(false)} action={confirmExit ? {
        title: 'Kiểm tra bài đã đăng?',
        detail: 'Máy chưa lưu được nháp và chưa nhận được xác nhận. Nếu rời màn hình, bạn có thể mất bản nháp. Hãy kiểm tra đội của bạn trước khi đăng lại.',
        label: 'Xem đội và bài đăng', run: checkStatus,
      } : null} />
      {!vm.unconfirmed && <Button label="Chỉnh sửa nội dung" tone="secondary" disabled={vm.pending} onPress={back} />}
    </Page>;
  }

  const { selectedTeam, selectedCompetition, fieldErrors = {} } = vm;
  const teamSizeHint = selectedCompetition && formatTeamSize({
    minTeamSize: Math.max(2, selectedCompetition.minTeamSize ?? 2),
    maxTeamSize: selectedCompetition.maxTeamSize,
  });
  return <Page key="publish-form" title="Đăng bài tuyển" back={back} white keyboard scrollRef={formScroll.ref}
    footer={<View style={styles.formFooter}>
    <Feedback error={vm.error} failure={vm.failure} />
    {vm.fieldErrors && <FieldError message="Kiểm tra các ô được đánh dấu trong biểu mẫu." />}
    <Button label="Xem trước bài tuyển" onPress={() => { Keyboard.dismiss(); formScroll.scrollToError(vm.review()); }} />
  </View>}>
    <DraftStatus failed={vm.storageFailed} discard={vm.hasDraft ? vm.reset : undefined} />
    <View onLayout={formScroll.measure('team')}>
      <Heading>{vm.proposing && !vm.forExistingTeam ? 'Đề xuất cuộc thi' : 'Cuộc thi và đội'}</Heading>
    </View>
    {vm.forExistingTeam ? <>
      {vm.teamId ? <>
        {selectedTeam ? <Panel>
          <Heading>{selectedTeam.team.name}</Heading>
          <Body>{selectedTeam.team.competition.title}</Body>
          {selectedTeam.team.competition.verificationStatus === 'PENDING_VERIFICATION' && <Badge tone="warning">Chờ xác minh</Badge>}
          <Body>{selectedTeam.team.confirmedMemberCount}/{selectedTeam.team.targetTeamSize} thành viên · Còn {selectedTeam.availableToPublish} suất có thể đăng</Body>
        </Panel> : <LoadState query={vm.team} empty="Đội không còn khả dụng." />}
        <Button label="Chọn đội khác" tone="secondary" onPress={() => vm.change({ teamId: undefined })} />
      </> : <PageItems pages={vm.teams} empty="Bạn chưa có đội đang quản lý.">
        {(item) => <Row key={item.id} title={item.team.name} subtitle={item.team.competition.title} onPress={() => vm.change({ teamId: item.id })} />}
      </PageItems>}
      <FieldError message={fieldErrors.team} />
    </> : <>
      {vm.proposing ? <>
        <Field label="Tên cuộc thi" value={vm.proposal.title} maxLength={160} error={fieldErrors.proposalTitle}
          onChange={(title) => vm.change({ proposal: { ...vm.proposal, title } })} />
        <Field label="Ban tổ chức" value={vm.proposal.organizerName} maxLength={160} error={fieldErrors.organizerName}
          onChange={(organizerName) => vm.change({ proposal: { ...vm.proposal, organizerName } })} />
        <Label>Lĩnh vực</Label>
        <Choices options={categoryLabels} selected={vm.proposal.category}
          select={(category) => vm.change({ proposal: { ...vm.proposal, category } })} />
        <Field label="Link nguồn cuộc thi" value={vm.proposal.officialUrl} url hint="https://…" maxLength={2048}
          error={fieldErrors.officialUrl} onChange={(officialUrl) => vm.change({ proposal: { ...vm.proposal, officialUrl } })} />
        <Button label="Chọn cuộc thi có sẵn" tone="secondary" onPress={() => vm.setStage('competition')} />
        <Heading>Thông tin đội</Heading>
      </> : <>
        <Label>Cuộc thi</Label>
        {vm.competitionId && !selectedCompetition && <LoadState query={vm.competition} empty="Cuộc thi không còn khả dụng." />}
        <Row title={selectedCompetition?.title ?? 'Tìm và chọn cuộc thi'}
          subtitle={teamSizeHint ? `Quy mô đội · ${teamSizeHint}` : undefined}
          icon="search" onPress={() => vm.setStage('competition')} />
        <FieldError message={fieldErrors.competition} />
      </>}
      <Field label="Tên đội" value={vm.teamName} onChange={(teamName) => vm.change({ teamName })} error={fieldErrors.teamName} maxLength={100} />
      {vm.fixedSize !== undefined ? <Field label="Quy mô đội" value={`${vm.fixedSize} người (đã tính trưởng đội)`} />
        : <Field label="Quy mô đội" value={vm.teamSize} onChange={(teamSize) => vm.change({ teamSize })}
          error={fieldErrors.teamSize} numeric maxLength={5} hint="Tính cả trưởng đội" />}
    </>}
    <PostInputs registrationDeadline={vm.registrationDeadline} fields={vm.fields} change={(fields) => vm.change({ fields })} errors={fieldErrors} available={vm.available}
      measure={formScroll.measure} />
  </Page>;
}

export function EditPostScreen({ teamId, postId, back }: { teamId?: string; postId?: string; back: () => void }) {
  const source = useManagedPost(teamId, postId);
  if (source.result.status === 'ready') {
    return <EditForm current={source.result.data} source={source} back={back} />;
  }
  return <Page title="Chỉnh sửa bài tuyển" back={back} white>
    <LoadState query={source} empty="Bài tuyển không còn khả dụng." />
  </Page>;
}

function EditForm({ current, source, back }: {
  source: ReturnType<typeof useManagedPost>;
  current: { team: Team; post: ManagedPost; registrationDeadline: string | null };
  back: () => void;
}) {
  const vm = useEditPostViewModel(current.post, current.team, source.retry, back, current.registrationDeadline);
  const formScroll = useRecruitmentFormScroll();
  const active = current.post.status === 'OPEN';
  return <Page title="Chỉnh sửa bài tuyển" back={vm.pending ? undefined : back} white keyboard scrollRef={formScroll.ref} footer={active &&
    <View style={styles.formFooter}>
      {vm.fieldErrors && <FieldError message="Kiểm tra các ô được đánh dấu trong biểu mẫu." />}
      {source.refreshError ? <>
        <FieldError message="Chưa cập nhật được hạn đăng ký. Bản nháp vẫn còn trên màn hình." />
        <Button label="Tải lại thông tin" onPress={source.retry} />
      </> : <Button label={source.refreshing ? 'Đang kiểm tra lại…' : vm.pending ? 'Đang cập nhật…' : 'Cập nhật bài đăng'}
        disabled={vm.pending || source.refreshing}
        onPress={() => { Keyboard.dismiss(); void vm.save().then(formScroll.scrollToError); }} />}
    </View>}>
    <Heading>Bài tuyển của {current.post.team.name}</Heading>
    {!active && <Notice>Bài tuyển đã dừng nhận đơn.</Notice>}
    {vm.deadlineChanged && <Notice title="Hạn đăng ký đã thay đổi">
      {current.registrationDeadline ? `Hạn mới là ${deadlineWithTime(current.registrationDeadline)} (giờ Việt Nam). Kiểm tra lại hạn nhận đơn.`
        : 'Cuộc thi đã bỏ giới hạn ngày đăng ký.'}
    </Notice>}
    {active && <>
      <DraftStatus failed={vm.storageFailed} discard={vm.hasDraft && !vm.pending ? vm.reset : undefined} />
      <Field label="Cuộc thi" value={current.post.competition.title} />
      <Field label="Tên đội" value={current.post.team.name} />
      <PostInputs registrationDeadline={current.registrationDeadline} fields={vm.locked ? { ...vm.fields, role: current.post.role, slots: String(current.post.slotsTotal) } : vm.fields}
        change={vm.setFields} errors={vm.fieldErrors} available={vm.available} locked={vm.locked} saving={vm.pending}
        measure={formScroll.measure} />
    </>}
    <Feedback failure={vm.failure} />
  </Page>;
}

const styles = StyleSheet.create({
  fieldGroup: { gap: 6 },
  formGroup: { gap: 12 },
  formFooter: { gap: 8 },
  readOnly: { minHeight: 52, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 10,
    borderWidth: 1, borderColor: colors.border, borderRadius: 12, backgroundColor: colors.surface },
  seats: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 8, paddingLeft: 14,
    borderWidth: 1, borderColor: colors.border, borderRadius: 12 },
  seatButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 10,
    backgroundColor: colors.mint },
  seatAction: { fontSize: 23, fontWeight: '600', color: colors.teal },
  seatCount: { minWidth: 28, textAlign: 'center', color: colors.ink, fontSize: 16, fontWeight: '600' },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.7 },
  errorBorder: { borderColor: fieldErrorColor },
  draftStatus: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between', gap: 4 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { minHeight: 48, justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12 },
  selected: { borderColor: colors.teal, backgroundColor: colors.mint },
  choiceText: { fontWeight: '600', color: colors.ink },
  pair: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  grow: { flex: 1, gap: 4 },
  thumbnail: { width: 64, height: 78, borderRadius: 12 },
  successIcon: { width: 38.5, height: 38.5 },
});
