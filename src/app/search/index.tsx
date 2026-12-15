import { useDiscoveryNavigation } from '@/features/discovery/routes';
import { SearchScreen } from '@/features/discovery/search-screen';

export default function SearchRoute() {
  const { openCompetition, openPost } = useDiscoveryNavigation('search');
  return <SearchScreen openCompetition={openCompetition} openPost={openPost} />;
}
