import { uuid } from 'expo-modules-core';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { PostApplicationActions } from '@/features/applications/activity-screens';

import { CompetitionScreen, RecruitmentScreen } from './detail-screens';

type DiscoveryTab = 'home' | 'search';

export function DiscoveryStack() {
  return <Stack initialRouteName="index" screenOptions={{ headerShown: false }}>
    <Stack.Screen name="apply" options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }} />
  </Stack>;
}

export function useDiscoveryNavigation(tab: DiscoveryTab) {
  const router = useRouter();
  const tabPath = `/${tab}` as const;

  return {
    goBack: () => router.canGoBack() ? router.back() : router.replace(tabPath),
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

export function CompetitionRoute({ tab }: { tab: DiscoveryTab }) {
  const { competitionId, fromNotifications } = useLocalSearchParams();
  const { goBack, openPost } = useDiscoveryNavigation(tab);
  const id = typeof competitionId === 'string' ? competitionId : undefined;

  const router = useRouter();
  return <CompetitionScreen id={id} goBack={fromNotifications === '1' ? () => router.dismissTo('/notifications') : goBack}
    openPost={openPost} publish={(competitionId) => router.navigate({
      pathname: '/publish', params: { competitionId, teamId: '', intent: uuid.v4() },
    })} />;
}

export function RecruitmentRoute({ tab }: { tab: DiscoveryTab }) {
  const { postId, fromNotifications } = useLocalSearchParams();
  const router = useRouter();
  const { goBack } = useDiscoveryNavigation(tab);
  const id = typeof postId === 'string' ? postId : undefined;

  return <RecruitmentScreen id={id} goBack={fromNotifications === '1' ? () => router.dismissTo('/notifications') : goBack}
    requestChat={(recipientId, postId) => router.push({ pathname: '/messaging/opening', params: { recipientId, postId } })}
    apply={(postId) => router.push({ pathname: `/${tab}/apply`, params: { postId } })}
    applicationActions={(applicationId, verificationPending) => <PostApplicationActions key={applicationId}
      applicationId={applicationId} openApplication={(id) => router.navigate({
        pathname: verificationPending ? '/activity/tracked-application' : '/activity/application', params: { id },
      })} />} />;
}
