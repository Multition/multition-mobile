import { useLocalSearchParams, useRouter } from 'expo-router';

import { useApplicationsSource } from '@/features/applications/source';

import { EditPostScreen, PublishScreen } from './screens';

export function PublishRoute() {
  const router = useRouter();
  const { teamId, intent } = useLocalSearchParams<{ teamId?: string; intent?: string }>();
  const { demo } = useApplicationsSource();
  const clearTeam = () => {
    if (teamId) router.setParams({ teamId: '', intent: '' });
  };
  return <PublishScreen key={`${teamId}:${intent}:${demo?.captain}`} teamId={teamId || undefined}
    leave={() => { clearTeam(); if (router.canGoBack()) router.back(); else router.navigate('/home'); }}
    home={() => { clearTeam(); router.navigate('/home'); }}
    manage={(id) => { clearTeam(); router.navigate({ pathname: '/activity/managed-posts', params: { teamId: id } }); }}
    search={(post) => {
      clearTeam();
      router.navigate({ pathname: '/search', params: { publishedTeam: post.team.name, publishedPost: post.id } });
    }} />;
}

export function EditPostRoute() {
  const router = useRouter();
  const { teamId, postId } = useLocalSearchParams<{ teamId?: string; postId?: string }>();
  return <EditPostScreen key={`${teamId}:${postId}`} teamId={teamId} postId={postId} back={() => router.dismissTo({
    pathname: '/activity/managed-posts', params: { teamId },
  })} />;
}
