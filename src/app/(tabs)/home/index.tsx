import { useRouter } from 'expo-router';

import { HomeScreen } from '@/features/discovery/home-screen';
import { useDiscoveryNavigation } from '@/features/discovery/routes';

export default function HomeRoute() {
  const { openCompetition } = useDiscoveryNavigation('home');
  const router = useRouter();
  return <HomeScreen openCompetition={openCompetition} openMessages={() => router.push('/messaging')} />;
}
