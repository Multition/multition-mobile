import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge, colors, formatDate, formatHours, MoreResults } from '@/features/discovery/ui';
import { CvSharingInfo, EvidenceCards } from '@/features/profile/screens';
import { recruitmentError } from '@/features/recruitment/view-models';

import { withdrawConfirmation } from './activity-screens';
import type { Decision, Membership } from './api';
import {
  ApplicationCvPanel, Avatar, Body, Button, closedReasons, ConfirmSheet, type Confirmation, Failure, Heading, Label, LoadState, Notice,
  Page, PageItems, Panel, palette, Row, Status,
} from './ui';
import {
  useApplicantProfileViewModel, useApplicationViewModel, useManagedPostsViewModel,
  usePostApplicationsViewModel, useTeamViewModel,
} from './view-models';

type Back = { back: () => void };
type OpenApplication = { openApplication: (id: string) => void };
type OpenTeam = { openTeam: (id: string) => void };

const verificationHint = 'Trưởng đội xác nhận thành viên sau khi cuộc thi được xác minh. Bạn vẫn có thể từ chối đơn.';

export function PostApplicationsScreen({ postId, back, openApplication, processed, selectProcessed }: Back & OpenApplication & {
  postId?: string; processed: boolean; selectProcessed: (processed: boolean) => void;
}) {
  const vm = usePostApplicationsViewModel(postId);
  const post = vm.post.result.status === 'ready' ? vm.post.result.data : null;
  const pages = vm.applications;
  const items = pages.items.filter((item) => processed ? item.status !== 'PENDING' : item.status === 'PENDING');
  const ready = pages.result.status === 'ready';

  return <Page title={post ? `Ứng viên của ${post.team.name}` : 'Ứng viên'} back={back} white>
    {post?.competition.verificationStatus === 'PENDING_VERIFICATION' &&
      <Notice title="Cuộc thi chưa xác minh">{verificationHint}</Notice>}
    {ready && <View style={styles.segmented}>
      <Segment label="Chờ phản hồi" active={!processed} onPress={() => selectProcessed(false)} />
      <Segment label="Đã xử lý" active={processed} onPress={() => selectProcessed(true)} />
    </View>}
    {!ready && <LoadState query={pages} empty="Chưa có ứng viên." />}
    {ready && !items.length && <Panel>
      <Label>{processed ? 'Chưa có đơn đã xử lý' : 'Chưa có ứng viên chờ phản hồi'}</Label>
      <Body>{processed ? 'Kết quả xét đơn sẽ xuất hiện tại đây.' : 'Các đơn mới gửi vào bài tuyển sẽ xuất hiện tại đây.'}</Body>
    </Panel>}
    {items.map((application) => <Pressable key={application.id} accessibilityRole="button"
      onPress={() => openApplication(application.id)}>
      <Panel>
        <Identity person={application.applicant} caption={`${application.post.role} · ${formatDate(application.createdAt)}`} />
        {processed && <Status status={application.status} />}
        {application.closedReason && <Body>{closedReasons[application.closedReason]}</Body>}
      </Panel>
    </Pressable>)}
    <MoreResults {...pages} />
  </Page>;
}

function Segment({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={onPress}
    style={[styles.segment, active && styles.activeSegment]}><Text style={styles.segmentLabel}>{label}</Text></Pressable>;
}

function Identity({ person, caption }: { person: { displayName: string; avatarUrl: string | null }; caption?: string }) {
  return <View style={styles.identity}>
    <Avatar user={person} />
    <View style={styles.identityText}>
      <Label>{person.displayName}</Label>
      {caption && <Body>{caption}</Body>}
    </View>
  </View>;
}

export function ApplicationScreen({ id, back, openTeam, openProfile, openRecruitmentPost }: Back & OpenTeam & {
  id?: string; openProfile: (id: string) => void; openRecruitmentPost: (id: string) => void;
}) {
  const vm = useApplicationViewModel(id);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  if (vm.result.status !== 'ready') {
    return <Page title="Hồ sơ ứng tuyển" back={back} white><LoadState query={vm} empty="Không tìm thấy đơn." /></Page>;
  }

  const { application, own, team, canReview, post, me } = vm.result.data;
  const { applicant, status, closedReason, resolvedAt } = application;
  const { competition, team: teamRef, role } = application.post;
  const pending = status === 'PENDING';
  const verificationBlocked = (post?.competition ?? competition).verificationStatus !== 'VERIFIED';
  const capacityBlocked = !post || post.status !== 'OPEN' || post.slotsRemaining < 1 ||
    post.confirmedMemberCount >= post.targetTeamSize;
  const cvId = me.cv?.id;
  const profile = vm.profile.result.status === 'ready' ? vm.profile.result.data.data : null;

  function confirmDecision(decision: Decision) {
    const accept = decision === 'ACCEPT';
    const size = post ? ` Đội sẽ có ${post.confirmedMemberCount + 1}/${post.targetTeamSize} thành viên.` : '';
    setConfirmation({
      title: accept ? `Xác nhận ${applicant.displayName}?` : 'Từ chối ứng tuyển?',
      detail: accept ? `${applicant.displayName} sẽ trở thành thành viên của ${teamRef.name} và có quyền vào nhóm chat.${size}`
        : `${applicant.displayName} sẽ nhận được phản hồi. Đội có thể tiếp tục xem xét các ứng viên khác.`,
      label: accept ? 'Xác nhận thành viên' : 'Từ chối',
      run: async () => {
        await vm.decide(decision);
        setConfirmation(null);
      },
    });
  }

  const approve = pending && canReview && !vm.unconfirmedDecision
    ? verificationBlocked || capacityBlocked
      ? <Body>{verificationBlocked ? 'Chờ xác minh cuộc thi để chấp nhận ứng viên.' : 'Bài tuyển đã đóng hoặc đội đã đủ người.'}</Body>
      : <Button label={vm.pending ? 'Đang xử lý…' : 'Chấp nhận thành viên'} onPress={() => confirmDecision('ACCEPT')}
        disabled={vm.pending} />
    : undefined;

  return <Page title={own ? 'Chi tiết ứng tuyển' : 'Hồ sơ ứng tuyển'} back={back} white footer={approve}>
    {own ? <Panel>
      <Status status={status} />
      <Heading>{teamRef.name} · {role}</Heading>
      <Body>{competition.title}</Body>
      <Body>{`Đã gửi ${formatDate(application.createdAt)}`}</Body>
    </Panel> : <Pressable accessibilityRole="button" onPress={() => openProfile(application.id)}>
      <Panel>
        <Identity person={applicant} caption={[role, profile?.school].filter(Boolean).join(' · ')} />
        <View style={styles.chips}>
          {profile?.skills.slice(0, 3).map((skill) => <Badge key={skill}>{skill}</Badge>)}
          {profile?.availability && <Badge tone="neutral">{`${formatHours(profile.availability)}/tuần`}</Badge>}
        </View>
        {!pending && <Status status={status} />}
      </Panel>
    </Pressable>}
    {closedReason && <Notice>{closedReasons[closedReason]}</Notice>}
    {!pending && resolvedAt && <Body>{`Cập nhật ${formatDate(resolvedAt)}`}</Body>}
    <Label>Lời nhắn ứng tuyển</Label>
    <Body>{application.message || 'Không có lời nhắn.'}</Body>
    {!own && profile?.evidence.map((item, index) => <Panel key={`${item.url}-${index}`}>
      <Label>{item.label}</Label>
      {item.description && <Body>{item.description}</Body>}
    </Panel>)}
    <ApplicationCvPanel application={application} own={own} cvId={cvId} pending={vm.pending}
      demoCv={vm.demoCv} open={() => void vm.openCv()} share={(id) => void vm.setCvSharing(id)} />
    <Failure failure={vm.failure} />
    {own && pending && <Button label="Rút ứng tuyển" tone="secondary" disabled={vm.pending}
      onPress={() => setConfirmation(withdrawConfirmation(teamRef.name, () => {
        setConfirmation(null);
        void vm.withdraw();
      }))} />}
    {pending && canReview && <>
      {vm.unconfirmedDecision
        ? <Button label="Thử lại quyết định" disabled={vm.pending}
          onPress={() => { if (vm.unconfirmedDecision) void vm.decide(vm.unconfirmedDecision); }} />
        : <Button label="Từ chối ứng tuyển" tone="secondary" disabled={vm.pending} onPress={() => confirmDecision('REJECT')} />}
    </>}
    {own && status === 'WITHDRAWN' &&
      <Button label="Xem bài tuyển" onPress={() => openRecruitmentPost(application.post.id)} />}
    {status === 'ACCEPTED' && (application.membershipEndedAt
      ? <><Notice title="Tư cách thành viên đã kết thúc">Bạn có thể nộp đơn mới nếu bài tuyển vẫn đang nhận đơn.</Notice>
        {own && <Button label="Xem bài tuyển" tone="secondary" onPress={() => openRecruitmentPost(application.post.id)} />}</>
      : team
      ? <Button label="Xem đội hình" onPress={() => openTeam(team.team.id)} />
      : <Notice>Đơn đã được chấp nhận. Quyền xem đội hiện chỉ dành cho thành viên đang tham gia.</Notice>)}
    <ConfirmSheet action={confirmation} pending={vm.pending} cancel={() => setConfirmation(null)} />
  </Page>;
}

export function TeamScreen({ id, back, goToActivity, openPosts, openChat, openMember }: Back & {
  id?: string; goToActivity: () => void; openPosts: (id: string) => void; openChat: (id: string) => void; openMember: (id: string) => void;
}) {
  const vm = useTeamViewModel(id);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  if (vm.team.result.status !== 'ready') {
    return <Page title="Thành viên đội" back={back}>
      <Failure failure={vm.failure} />
      <LoadState query={vm.team} empty="Đội hình không còn khả dụng." />
    </Page>;
  }

  const { team, membership, members } = vm.team.result.data;
  const captain = membership.role === 'CAPTAIN';

  function confirmMember(member: Membership) {
    const leaving = member.id === membership.id;
    setConfirmation({
      title: leaving ? `Rời đội ${team.name}?` : 'Loại thành viên?',
      detail: leaving ? `Bạn sẽ mất quyền truy cập nhóm chat ${team.name}.`
        : `${member.user.displayName} sẽ mất quyền xem đội hình và mở chat nhóm.`,
      label: leaving ? 'Rời đội' : 'Loại thành viên', danger: true,
      run: async () => {
        setConfirmation(null);
        const response = await vm.remove(member.id);
        if (!response || !('data' in response)) return;
        if (leaving) goToActivity();
        else vm.team.retry();
      },
    });
  }

  return <Page title={`Thành viên ${team.name}`} back={back}>
    <Badge>{`${team.confirmedMemberCount}/${team.targetTeamSize} thành viên · Đã xác nhận`}</Badge>
    <Failure failure={vm.failure} />
    {members.map((member) => {
      const role = member.role === 'CAPTAIN' ? 'Trưởng đội' : member.recruitedRole ?? 'Thành viên';
      return <Panel key={member.id}>
        <Identity person={member.user} caption={member.id === membership.id ? `${role} · Bạn` : role} />
        {member.id !== membership.id && <Button label="Xem hồ sơ năng lực" tone="plain" onPress={() => openMember(member.user.id)} />}
        {captain && member.role === 'MEMBER' &&
          <Button label={`Loại ${member.user.displayName}`} tone="secondary"
            disabled={vm.pending} onPress={() => confirmMember(member)} />}
      </Panel>;
    })}
    <Button label={`Nhóm chat ${team.name}`} tone={captain ? 'secondary' : 'primary'} onPress={() => openChat(team.id)} />
    {captain
      ? <Button label="Xem ứng viên" onPress={() => openPosts(team.id)} />
      : <Button label="Rời đội" tone="secondary" disabled={vm.pending} onPress={() => confirmMember(membership)} />}
    <ConfirmSheet action={confirmation} pending={vm.pending} cancel={() => setConfirmation(null)} />
  </Page>;
}

export function ManagedPostsScreen({ teamId, back, openPost, openTeam, openChat, publish, edit }: Back & OpenTeam & {
  teamId?: string; openPost: (id: string) => void; openChat: (id: string) => void;
  publish: (teamId: string) => void; edit: (teamId: string, postId: string) => void;
}) {
  const vm = useManagedPostsViewModel(teamId);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const result = vm.team.result;
  const data = result.status === 'ready' ? result.data : null;
  if (!data) return <Page title="Quản lý bài tuyển" back={back}>
    <LoadState query={vm.team} empty="Đội không còn khả dụng." />
  </Page>;

  const { team, openReservedSeats, availableToPublish } = data;
  if (data.membership.role !== 'CAPTAIN') return <Page title="Quản lý bài tuyển" back={back}>
    <Notice error>Chỉ trưởng đội mới có quyền quản lý bài tuyển.</Notice>
  </Page>;
  const pendingVerification = team.competition.verificationStatus === 'PENDING_VERIFICATION';
  const isFull = team.confirmedMemberCount >= team.targetTeamSize;
  const canRecruit = pendingVerification || team.competition.verificationStatus === 'VERIFIED';
  const postStatuses = { OPEN: 'Đang tuyển', CLOSED: 'Đã đóng tuyển', EXPIRED: 'Hết hạn', FILLED: 'Đã đủ suất' } as const;

  return <Page title={pendingVerification ? 'Quản lý bài tuyển' : `Quản lý ${team.name}`} back={back}>
    <Panel tint={!pendingVerification}>
      {!pendingVerification && <Badge>{isFull ? 'Đã đủ thành viên' : openReservedSeats > 0 ? 'Đang tuyển'
        : vm.posts.items.some((post) => post.status === 'CLOSED') ? 'Đã đóng tuyển' : 'Đội của bạn'}</Badge>}
      <Heading>{team.name}</Heading>
      <Body>{team.competition.title}</Body>
      {pendingVerification && <Badge tone="warning">Chờ xác minh</Badge>}
    </Panel>
    {pendingVerification
      ? <Notice title="Cuộc thi chưa xác minh">{verificationHint}</Notice>
      : <View style={styles.metrics}>
        <Metric value={`${team.confirmedMemberCount}/${team.targetTeamSize}`} label="Thành viên" />
        <Metric value={String(openReservedSeats)} label="Vị trí mở" />
      </View>}
    <Label>Bài tuyển</Label>
    {vm.failure && <Notice error>{recruitmentError(vm.failure.cause)}</Notice>}
    <PageItems pages={vm.posts} empty="Đội chưa có bài tuyển.">
      {(post) => <Panel key={post.id}>
        <Badge tone={post.status === 'OPEN' ? 'accent' : 'neutral'}>{postStatuses[post.status]}</Badge>
        <Label>{post.role}</Label>
        <Row icon="document" title="Xem ứng viên" subtitle={`${post.pendingApplicationCount} hồ sơ chờ phản hồi`} menu
          onPress={() => openPost(post.id)} />
        {post.status === 'OPEN' && <>
          <Button label="Chỉnh sửa bài tuyển" tone="secondary" disabled={vm.pending} onPress={() => edit(team.id, post.id)} />
          <Button label="Đóng bài tuyển" tone="secondary" disabled={vm.pending} onPress={() => setConfirmation({
            title: 'Đóng bài tuyển?', detail: 'Bài sẽ dừng nhận ứng viên. Các đơn đang chờ sẽ được đóng và các suất chưa lấp được trả về đội.',
            label: 'Đóng tuyển', icon: 'document', danger: true,
            run: () => { setConfirmation(null); void vm.close(post.id); },
          })} />
        </>}
      </Panel>}
    </PageItems>
    {canRecruit && <>
      <Body>Còn {availableToPublish} suất có thể đăng.</Body>
      <Button label="Đăng bài tuyển mới" disabled={availableToPublish < 1} onPress={() => publish(team.id)} />
    </>}
    <Row menu icon="chat" title={`Nhóm chat ${team.name}`} subtitle="Trao đổi với thành viên đã xác nhận"
      onPress={() => openChat(team.id)} />
    <Row menu icon="people" title="Thành viên trong đội" subtitle="Quản lý đội hình hiện tại"
      onPress={() => openTeam(team.id)} />
    <ConfirmSheet action={confirmation} pending={vm.pending} cancel={() => setConfirmation(null)} />
  </Page>;
}

function Metric({ value, label }: { value: string; label: string }) {
  return <View style={styles.metric}><Label>{value}</Label><Body>{label}</Body></View>;
}

export function ApplicantProfileScreen({ applicationId, userId, back, requestChat }: Back & {
  applicationId?: string; userId?: string; requestChat: (userId: string) => void;
}) {
  const profile = useApplicantProfileViewModel(applicationId, userId);
  const result = profile.result;
  const data = result.status === 'ready' ? result.data.data : null;
  return <Page title="Hồ sơ năng lực" back={back}>
    {data && result.status === 'ready' ? <>
    <Panel>
      <Identity person={{ displayName: data.displayName, avatarUrl: result.data.avatarUrl }}
        caption={[data.school, data.desiredRole].filter(Boolean).join(' · ')} />
      {data.bio && <Body>{data.bio}</Body>}
      {data.goal && <Body>{data.goal}</Body>}
      {data.availability && <Body>{`${formatHours(data.availability)}/tuần`}</Body>}
      {!!data.skills.length && <View style={styles.chips}>{data.skills.map((skill) => <Badge key={skill}>{skill}</Badge>)}</View>}
      <Button label="Yêu cầu trò chuyện" tone="secondary" onPress={() => requestChat(result.data.userId)} />
    </Panel>
    <EvidenceCards evidence={data.evidence} />
    <CvSharingInfo />
    </> : <LoadState query={profile} empty="Không tìm thấy hồ sơ." />}
  </Page>;
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  identityText: { flex: 1, gap: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  metrics: { flexDirection: 'row', gap: 10 },
  metric: { flex: 1, padding: 10, borderRadius: 10, backgroundColor: colors.mint, gap: 2 },
  segmented: { flexDirection: 'row', borderRadius: 16, padding: 3, backgroundColor: palette.surface, gap: 3 },
  segment: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 13 },
  activeSegment: { backgroundColor: colors.paper, elevation: 1 },
  segmentLabel: { fontSize: 13, fontWeight: '600', color: palette.action },
});
