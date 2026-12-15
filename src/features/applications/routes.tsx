import { Stack, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { uuid } from 'expo-modules-core';

import { MyApplicationsScreen, MyTeamsScreen, PersonalScreen, TrackedApplicationScreen } from './activity-screens';
import { ApplyScreen } from './apply-screen';
import {
  ApplicantProfileScreen, ApplicationScreen, ManagedPostsScreen,
  PostApplicationsScreen, TeamChatScreen, TeamScreen,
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
    openChat: (teamId: string) => router.push({ pathname: '/activity/team-chat', params: { teamId } }),
  };
}

export function ActivityStack() {
  return <Stack screenOptions={{ headerShown: false }} />;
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
  return <ApplyScreen key={`${id}-${demo?.captain ?? ''}`} postId={id}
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
  return <PersonalScreen myApplications={() => router.push('/activity/my-applications')}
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
  const { id } = useLocalSearchParams();
  const router = useRouter();
  return <ApplicationScreen id={single(id)} {...useActivityNavigation()} decisionSaved={({ status, post }) => {
    if (status === 'ACCEPTED') {
      router.dismissTo({ pathname: '/activity/managed-posts', params: { teamId: post.team.id } });
    } else if (status === 'REJECTED') {
      router.dismissTo({ pathname: '/activity/post-applications', params: { postId: post.id, section: 'processed' } });
    }
  }} />;
}

export function TeamRoute() {
  const { id } = useLocalSearchParams();
  return <TeamScreen id={single(id)} {...useActivityNavigation()} />;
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

export function TeamChatRoute() {
  const { teamId } = useLocalSearchParams();
  return <TeamChatScreen teamId={single(teamId)} {...useActivityNavigation()} />;
}

export function ApplicantProfileRoute() {
  const { applicationId } = useLocalSearchParams();
  return <ApplicantProfileScreen applicationId={single(applicationId)} {...useActivityNavigation()} />;
}
