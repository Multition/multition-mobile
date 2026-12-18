import { useLocalSearchParams } from 'expo-router';

import { useDiscoveryNavigation } from '@/features/discovery/routes';
import { SearchScreen } from '@/features/discovery/search-screen';

export default function SearchRoute() {
  const { openCompetition, openPost } = useDiscoveryNavigation('search');
  const { publishedTeam, publishedPost } = useLocalSearchParams<{ publishedTeam?: string; publishedPost?: string }>();
  return <SearchScreen key={publishedPost} initialKeyword={publishedTeam} openCompetition={openCompetition} openPost={openPost} />;
}
