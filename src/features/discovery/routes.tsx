import { uuid } from 'expo-modules-core';
import { Stack, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';

import { PostApplicationActions } from '@/features/applications/activity-screens';

import { CompetitionScreen, RecruitmentScreen } from './detail-screens';

export type DiscoveryStackName = 'home' | 'search' | 'activity' | 'notifications';

export const applyScreenOptions = {
  presentation: 'transparentModal',
  animation: 'fade',
  contentStyle: { backgroundColor: 'transparent' },
} as const;

export function DiscoveryStack() {
  return <Stack initialRouteName="index" screenOptions={{ headerShown: false, gestureEnabled: false }}>
    <Stack.Screen name="apply" options={applyScreenOptions} />
  </Stack>;
}

export function useDiscoveryNavigation(tab: DiscoveryStackName) {
  const router = useRouter();
  const stack = useNavigation();
  const tabPath = `/${tab}` as const;

  return {
    goBack: () => {
      if ((stack.getState()?.index ?? 0) > 0) stack.goBack();
      else router.replace(tabPath);
    },
    openCompetition: (competitionId: string) => router.push({
      pathname: `${tabPath}/competitions`,
      params: { competitionId },
    }),
    openPost: (postId: string) => router.push({
      pathname: `${tabPath}/recruitment-posts`,
      params: { postId },
    }),
  };
}

export function CompetitionRoute({ tab }: { tab: DiscoveryStackName }) {
  const { competitionId } = useLocalSearchParams();
  const { goBack, openPost } = useDiscoveryNavigation(tab);
  const id = typeof competitionId === 'string' ? competitionId : undefined;

  const router = useRouter();
  return <CompetitionScreen id={id} goBack={goBack}
    openPost={openPost} publish={(competitionId) => router.navigate({
      pathname: '/publish', params: { competitionId, teamId: '', intent: uuid.v4() },
    })} />;
}

export function RecruitmentRoute({ tab }: { tab: DiscoveryStackName }) {
  const { postId } = useLocalSearchParams();
  const router = useRouter();
  const { goBack } = useDiscoveryNavigation(tab);
  const id = typeof postId === 'string' ? postId : undefined;

  return <RecruitmentScreen id={id} goBack={goBack}
    requestChat={(recipientId, postId) => router.push({ pathname: '/messaging/opening', params: { recipientId, postId } })}
    apply={(postId) => router.push({ pathname: `/${tab}/apply`, params: { postId } })}
    applicationActions={(applicationId, verificationPending, refreshPost) => <PostApplicationActions key={applicationId} refreshPost={refreshPost}
      applicationId={applicationId} openApplication={(id) => router.navigate({
        pathname: verificationPending ? '/activity/tracked-application'
          : tab === 'notifications' ? '/notifications/application' : '/activity/application',
        params: { id },
      })} />} />;
}
