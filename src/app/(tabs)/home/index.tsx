import { HomeScreen } from '@/features/discovery/home-screen';
import { useDiscoveryNavigation } from '@/features/discovery/routes';

export default function HomeRoute() {
  const { openCompetition } = useDiscoveryNavigation('home');
  return <HomeScreen openCompetition={openCompetition} />;
}
