import { useLocalSearchParams, useRouter } from 'expo-router';
import { AdminGate, QueueScreen, ReviewScreen } from './screens';
export function AdminRoute() {
  const router = useRouter();
  const back = () => router.dismissTo('/activity');
  return <AdminGate back={back}><QueueScreen back={back} open={(id) => router.push({ pathname: '/activity/admin-review', params: { id } })} /></AdminGate>;
}
export function AdminReviewRoute() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const back = () => router.dismissTo('/activity/admin');
  return <AdminGate back={back}><ReviewScreen key={String(id)} id={typeof id === 'string' ? id : ''} back={back}
    openPost={(postId) => router.push({ pathname: '/search/recruitment-posts', params: { postId } })}
    openCompetition={(competitionId) => router.push({ pathname: '/search/competitions', params: { competitionId } })}
    openReview={(reviewId) => router.push({ pathname: '/activity/admin-review', params: { id: reviewId } })} /></AdminGate>;
}
