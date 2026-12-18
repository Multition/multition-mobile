import { Stack, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { uuid } from 'expo-modules-core';

import { useAuth } from '@/features/auth/auth-provider';
import { usesMockDiscovery } from '@/features/discovery/source';
import { useAccount } from '@/features/profile/account';

import { MyApplicationsScreen, MyTeamsScreen, PersonalScreen, TrackedApplicationScreen } from './activity-screens';
import { ApplyScreen } from './apply-screen';
import {
  ApplicantProfileScreen, ApplicationScreen, ManagedPostsScreen,
  PostApplicationsScreen, TeamScreen,
} from './screens';
import { useApplicationsSource } from './source';

function single(value: string | string[] | undefined) {
  return typeof value === 'string' ? value : undefined;
}

function useActivityNavigation() {
  const router = useRouter();
  const stack = useNavigation();
  return {
    back: () => {
      if ((stack.getState()?.index ?? 0) > 0) stack.goBack();
      else router.replace('/activity');
    },
    goToActivity: () => router.dismissTo('/activity/my-teams'),
    openApplication: (id: string) => router.push({ pathname: '/activity/application', params: { id } }),
    openTracked: (id: string) => router.push({ pathname: '/activity/tracked-application', params: { id } }),
    openTeam: (id: string) => router.push({ pathname: '/activity/team', params: { id } }),
    openProfile: (applicationId: string) => router.push({ pathname: '/activity/profile', params: { applicationId } }),
    openPosts: (teamId: string) => router.push({ pathname: '/activity/managed-posts', params: { teamId } }),
    openPost: (postId: string) => router.push({ pathname: '/activity/post-applications', params: { postId } }),
    openChat: (teamId: string) => router.push({ pathname: '/messaging/conversation', params: { teamId } }),
  };
}

export function ActivityStack() {
  const { me } = useAccount();
  return <Stack screenOptions={{ headerShown: false }}>
    <Stack.Screen name="index" />
    <Stack.Protected guard={me?.canModerateCompetitions === true}>
      <Stack.Screen name="admin" />
      <Stack.Screen name="admin-review" />
    </Stack.Protected>
  </Stack>;
}

export function ApplyRoute({ tab }: { tab: 'home' | 'search' }) {
  const router = useRouter();
  const { postId, draft } = useLocalSearchParams();
  const { demo } = useApplicationsSource();
  const id = single(postId);
  const dismiss = () => {
    if (id) router.dismissTo({ pathname: `/${tab}/recruitment-posts`, params: { postId: id } });
    else router.dismissTo(`/${tab}`);
  };
  return <ApplyScreen key={`${id}-${demo?.role ?? ''}`} postId={id}
    draft={draft === '1'}
    back={dismiss}
    home={() => { if (router.canDismiss()) router.dismissAll(); router.navigate('/home'); }}
    myApplications={({ id, post }) => {
      dismiss();
      if (post.competition.verificationStatus === 'PENDING_VERIFICATION') {
        router.navigate({ pathname: '/activity/tracked-application', params: { id } });
      } else {
        router.navigate('/activity/my-applications');
      }
    }}
    openApplication={(id) => { dismiss(); router.navigate({ pathname: '/activity/application', params: { id } }); }} />;
}

export function ActivityRoute() {
  const router = useRouter();
  const auth = useAuth();
  const { me } = useAccount();
  return <PersonalScreen admin={me?.canModerateCompetitions ? () => router.push('/activity/admin') : undefined}
    editProfile={() => router.push('/activity/edit-profile')}
    manageCv={() => router.push('/activity/cv')} privacy={() => router.push('/activity/privacy')}
    signOut={usesMockDiscovery ? undefined : () => void auth.signOut()}
    signingOut={auth.busy} signOutError={auth.error}
    myApplications={() => router.push('/activity/my-applications')}
    myTeams={() => router.push('/activity/my-teams')} />;
}

export function MyApplicationsRoute() {
  const router = useRouter();
  return <MyApplicationsScreen {...useActivityNavigation()}
    openPost={(postId) => router.push({ pathname: '/search/recruitment-posts', params: { postId } })} />;
}

export function TrackedApplicationRoute() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  return <TrackedApplicationScreen id={single(id)} {...useActivityNavigation()} home={() => router.navigate('/home')} />;
}

export function MyTeamsRoute() {
  const navigation = useActivityNavigation();
  return <MyTeamsScreen {...navigation} openManagement={navigation.openPosts} />;
}

export function ApplicationRoute() {
  const { id, fromNotifications } = useLocalSearchParams();
  const router = useRouter();
  const navigation = useActivityNavigation();
  return <ApplicationScreen id={single(id)} {...navigation}
    back={fromNotifications === '1' ? () => router.dismissTo('/notifications') : navigation.back} decisionSaved={({ status, post }) => {
    if (status === 'ACCEPTED') {
      router.dismissTo({ pathname: '/activity/managed-posts', params: { teamId: post.team.id } });
    } else if (status === 'REJECTED') {
      router.dismissTo({ pathname: '/activity/post-applications', params: { postId: post.id, section: 'processed' } });
    }
  }} />;
}

export function TeamRoute() {
  const { id, fromChat, fromNotifications } = useLocalSearchParams();
  const navigation = useActivityNavigation();
  const router = useRouter();
  return <TeamScreen id={single(id)} {...navigation}
    openMember={(userId) => router.push({ pathname: '/activity/profile', params: { userId } })} back={() => {
    if (fromNotifications === '1') router.dismissTo('/notifications');
    else if (fromChat === '1' && router.canGoBack()) router.back();
    else navigation.back();
  }} />;
}

export function ManagedPostsRoute() {
  const { teamId } = useLocalSearchParams();
  const router = useRouter();
  return <ManagedPostsScreen teamId={single(teamId)} {...useActivityNavigation()}
    publish={(id) => router.navigate({ pathname: '/publish', params: { teamId: id, intent: uuid.v4() } })}
    edit={(teamId, postId) => router.push({ pathname: '/activity/edit-post', params: { teamId, postId } })} />;
}

export function PostApplicationsRoute() {
  const { postId, section } = useLocalSearchParams();
  const router = useRouter();
  return <PostApplicationsScreen postId={single(postId)} {...useActivityNavigation()}
    processed={section === 'processed'} selectProcessed={(processed) => router.setParams({ section: processed ? 'processed' : 'pending' })} />;
}

export function ApplicantProfileRoute() {
  const { applicationId, userId } = useLocalSearchParams();
  const router = useRouter();
  return <ApplicantProfileScreen applicationId={single(applicationId)} userId={single(userId)} {...useActivityNavigation()}
    requestChat={(recipientId) => router.push({ pathname: '/messaging/opening', params: { recipientId } })} />;
}
