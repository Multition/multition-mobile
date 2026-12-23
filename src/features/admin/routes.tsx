import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { QueueScreen, ReviewScreen } from './screens';
export function AdminRoute() {
  const router = useRouter();
  const back = () => router.dismissTo('/activity');
  return <QueueScreen back={back} open={(id) => router.push({ pathname: '/activity/admin-review', params: { id } })} />;
}
export function AdminReviewRoute() {
  const router = useRouter();
  const navigation = useNavigation();
  const { id } = useLocalSearchParams();
  const back = () => {
    if ((navigation.getState()?.index ?? 0) > 0) navigation.goBack();
    else router.replace('/activity/admin');
  };
  return <ReviewScreen key={String(id)} id={typeof id === 'string' ? id : ''} back={back}
    openPost={(postId) => router.push({ pathname: '/activity/recruitment-posts', params: { postId } })}
    openCompetition={(competitionId) => router.push({ pathname: '/activity/competitions', params: { competitionId } })}
    openReview={(reviewId) => router.push({ pathname: '/activity/admin-review', params: { id: reviewId } })} />;
}
