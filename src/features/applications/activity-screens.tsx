import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge, formatDate, formatHours } from '@/features/discovery/ui';
import { useAccount } from '@/features/profile/account';

import type { Application } from './api';
import { useApplicationsSource } from './source';
import {
  ApplicationCvPanel, Avatar, Body, Button, closedReasons, ConfirmSheet, type Confirmation, Failure, Heading, Label,
  LoadState, Notice, Page, PageItems, Panel, palette, Row, Status, statuses,
} from './ui';
import {
  useApplicationViewModel, useMyApplicationsViewModel, useMyTeamsViewModel, usePostApplicationViewModel,
} from './view-models';

const demoRoleLabels = { applicant: 'Ứng viên', captain: 'Trưởng đội', admin: 'Quản trị viên' };

export function PersonalScreen({
  myApplications, myTeams, editProfile, manageCv, privacy, signOut, signingOut, signOutError, admin,
}: {
  myApplications: () => void; myTeams: () => void; editProfile: () => void; manageCv: () => void;
  privacy: () => void; admin?: () => void; signOut?: () => void; signingOut: boolean; signOutError: string | null;
}) {
  const account = useAccount();
  const { demo } = useApplicationsSource();
  const [armed, setArmed] = useState(false);
  const profile = account.me?.profile;

  return <Page title="Cá nhân">
    {!profile && <LoadState query={account} empty="Chưa có hồ sơ." />}
    {profile && <Panel>
      <View style={styles.identity}>
        <Avatar user={{ displayName: profile.data.displayName, avatarUrl: profile.avatarUrl }} />
        <View style={styles.identityText}>
          <Heading>{profile.data.displayName}</Heading>
          {profile.data.school && <Body>{profile.data.school}</Body>}
        </View>
      </View>
      <View style={styles.chips}>
        {profile.data.desiredRole && <Badge tone="neutral">{profile.data.desiredRole}</Badge>}
        {profile.data.availability && <Badge tone="neutral">{`${formatHours(profile.data.availability)}/tuần`}</Badge>}
      </View>
      <Button label="Chỉnh sửa hồ sơ" tone="secondary" onPress={editProfile} />
    </Panel>}
    <View>
      <Row menu icon="people" title="Đội & bài đăng của tôi" subtitle="Quản lý tuyển thành viên" onPress={myTeams} />
      <Row menu icon="document" title="Ứng tuyển của tôi" subtitle="Theo dõi phản hồi từ các đội" onPress={myApplications} />
      <Row menu icon="document" title="CV của tôi" subtitle="Chia sẻ theo từng đơn ứng tuyển" onPress={manageCv} />
      {admin && <Row menu icon="success" title="Duyệt cuộc thi" onPress={admin} />}
      <Row menu icon="privacy" title="Quyền riêng tư" onPress={privacy} />
    </View>
    {signOut && <Button label="Đăng xuất" tone="secondary" disabled={signingOut} onPress={signOut} />}
    {signOut && signOutError && <Notice error>{signOutError}</Notice>}
    {demo && <Panel>
      <Body>{`Dữ liệu mẫu · ${demoRoleLabels[demo.role]}`}</Body>
      {demo.role !== 'applicant' && <Button label="Đổi sang ứng viên" tone="secondary"
        onPress={() => { demo.setRole('applicant'); setArmed(false); }} />}
      {demo.role !== 'captain' && <Button label="Đổi sang trưởng đội" tone="secondary"
        onPress={() => { demo.setRole('captain'); setArmed(false); }} />}
      {demo.role !== 'admin' && <Button label="Đổi sang admin mẫu" tone="secondary"
        onPress={() => { demo.setRole('admin'); setArmed(false); }} />}
      <Button label="Mô phỏng mất phản hồi thao tác ghi tiếp theo" tone="secondary"
        onPress={() => { demo.loseNextResponse(); setArmed(true); }} />
      {armed && <Body>Đã yêu cầu mô phỏng cho một lần ghi dữ liệu.</Body>}
    </Panel>}
  </Page>;
}

export function withdrawConfirmation(teamName: string, run: () => void): Confirmation {
  return {
    title: `Rút ứng tuyển ${teamName}?`,
    detail: 'Đơn cũ sẽ được lưu trong lịch sử. Bạn có thể nộp đơn mới nếu bài còn nhận đơn và bạn chưa có đội trong cuộc thi.',
    label: 'Rút ứng tuyển',
    icon: 'document',
    danger: true,
    run,
  };
}

function ApplicationSummary({ application }: { application: Application }) {
  if (application.membershipEndedAt) return <Body>Tư cách thành viên đã kết thúc.</Body>;
  if (application.closedReason) return <Body>{closedReasons[application.closedReason]}</Body>;
  if (application.status === 'PENDING') return <Body>Hồ sơ đã gửi · Trưởng đội chưa phản hồi</Body>;
  return <Body>{application.resolvedAt ? `Cập nhật ${formatDate(application.resolvedAt)}` : `Đã gửi ${formatDate(application.createdAt)}`}</Body>;
}

export function MyApplicationsScreen({ back, openApplication, openTracked, openTeam, openPost }: {
  back: () => void;
  openApplication: (id: string) => void; openTracked: (id: string) => void;
  openTeam: (id: string) => void; openPost: (postId: string) => void;
}) {
  const vm = useMyApplicationsViewModel();
  const [withdraw, setWithdraw] = useState<Application | null>(null);
  return <Page title="Ứng tuyển của tôi" back={back} white>
    <Failure failure={vm.failure} />
    <PageItems pages={vm.applications} empty="Bạn chưa gửi đơn ứng tuyển.">
      {(application) => {
        const { team, role, competition } = application.post;
        const isTeamMember = application.status === 'ACCEPTED' && !application.membershipEndedAt;
        return <Panel key={application.id}>
          <Status status={application.status} />
          <Pressable accessibilityRole="button" onPress={() => {
            const open = competition.verificationStatus === 'PENDING_VERIFICATION' ? openTracked : openApplication;
            open(application.id);
          }}>
            <Label>{`${team.name} · ${role}`}</Label>
          </Pressable>
          <Body>{competition.title}</Body>
          <ApplicationSummary application={application} />
          <Button label={isTeamMember ? `Xem đội ${team.name}` : 'Xem bài tuyển'} tone="secondary" onPress={() => {
            if (isTeamMember) openTeam(team.id);
            else openPost(application.post.id);
          }} />
          {application.status === 'PENDING' &&
            <Button label="Rút ứng tuyển" tone="secondary" disabled={vm.pending} onPress={() => setWithdraw(application)} />}
        </Panel>;
      }}
    </PageItems>
    <ConfirmSheet action={withdraw ? withdrawConfirmation(withdraw.post.team.name, () => {
      setWithdraw(null);
      void vm.withdraw(withdraw.id);
    }) : null} pending={vm.pending} cancel={() => setWithdraw(null)} />
  </Page>;
}

export function TrackedApplicationScreen({ id, back, home, openTeam, openPost }: {
  openPost: (postId: string) => void;
  id?: string; back: () => void; home: () => void; openTeam: (id: string) => void;
}) {
  const vm = useApplicationViewModel(id);
  const [confirm, setConfirm] = useState(false);
  if (vm.result.status !== 'ready') return <Page title="Ứng tuyển của tôi" back={back}>
    <LoadState query={vm} empty="Không tìm thấy đơn." />
  </Page>;

  const { application, me, own } = vm.result.data;
  const { team, competition, role } = application.post;
  const { cv } = me;
  return <Page title="Ứng tuyển của tôi" back={back}>
    <Panel>
      <Heading>{team.name} · {role}</Heading>
      <Body>{competition.title}</Body>
      <Text style={styles.trackingStatus}>{statuses[application.status]}</Text>
    </Panel>
    {application.closedReason && <Notice>{closedReasons[application.closedReason]}</Notice>}
    <ApplicationCvPanel application={application} own={own} cvId={cv?.id} pending={vm.pending}
      demoCv={vm.demoCv} open={() => void vm.openCv()} share={(id) => void vm.setCvSharing(id)} />
    <Failure failure={vm.failure} />
    {own && application.status === 'PENDING' && <Button label="Rút đơn ứng tuyển" tone="secondary"
      disabled={vm.pending} onPress={() => setConfirm(true)} />}
    {own && application.status === 'WITHDRAWN' &&
      <Button label="Xem bài tuyển" onPress={() => openPost(application.post.id)} />}
    {application.membershipEndedAt && <Notice>Tư cách thành viên đã kết thúc.</Notice>}
    {application.status === 'ACCEPTED' && !application.membershipEndedAt && <Button label="Xem đội hình" onPress={() => openTeam(team.id)} />}
    <Button label="Về trang chủ" tone="secondary" onPress={home} />
    <ConfirmSheet action={confirm ? withdrawConfirmation(team.name, () => {
      setConfirm(false);
      void vm.withdraw();
    }) : null} pending={vm.pending} cancel={() => setConfirm(false)} />
  </Page>;
}

export function MyTeamsScreen({ back, openTeam, openManagement }: {
  back: () => void; openTeam: (id: string) => void; openManagement: (id: string) => void;
}) {
  const teams = useMyTeamsViewModel();
  return <Page title="Đội & bài đăng của tôi" back={back}>
    <PageItems pages={teams} empty="Bạn chưa tham gia đội nào.">
      {(item) => {
        const captain = item.membership.role === 'CAPTAIN';
        return <Row key={item.id} icon="people" title={item.team.name} subtitle={item.team.competition.title}
          onPress={() => (captain ? openManagement : openTeam)(item.team.id)}>
          <Badge>{captain ? 'Trưởng đội' : 'Thành viên'}</Badge>
        </Row>;
      }}
    </PageItems>
  </Page>;
}

export function PostApplicationActions({ applicationId, openApplication, refreshPost }: {
  refreshPost: () => void;
  applicationId: string; openApplication: (id: string) => void;
}) {
  const vm = usePostApplicationViewModel(applicationId, refreshPost);
  const [confirm, setConfirm] = useState(false);
  const application = vm.application.result.status === 'ready' ? vm.application.result.data : null;
  return <>
    <Failure failure={vm.failure} />
    <Button label="Xem đơn ứng tuyển" onPress={() => openApplication(applicationId)} />
    {application?.status === 'WITHDRAWN' && <Body>Đã rút ứng tuyển.</Body>}
    {application?.status === 'PENDING' && <Button label="Rút ứng tuyển" tone="secondary"
      disabled={vm.pending} onPress={() => setConfirm(true)} />}
    <ConfirmSheet action={confirm && application ? withdrawConfirmation(application.post.team.name, () => {
      setConfirm(false);
      void vm.withdraw();
    }) : null} pending={vm.pending} cancel={() => setConfirm(false)} />
  </>;
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  identityText: { flex: 1, gap: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  trackingStatus: { fontSize: 14, fontWeight: '600', color: palette.action },
});
