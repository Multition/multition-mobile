import { Redirect, Unmatched, usePathname } from 'expo-router';

import { useAuth } from '@/features/auth/auth-provider';
import { usesMockDiscovery } from '@/features/discovery/source';

export default function NotFoundRoute() {
  const pathname = usePathname();
  const { userId } = useAuth();
  const legacy = /^\/(competitions|recruitment-posts)\/([^/]+)\/?$/.exec(pathname);
  if (!legacy) return <Unmatched />;
  if (!usesMockDiscovery && !userId) return <Redirect href="/" />;

  const [, resource, id] = legacy;
  if (resource === 'competitions') {
    return <Redirect href={{ pathname: '/home/competitions', params: { competitionId: id } }} withAnchor />;
  }
  return <Redirect href={{ pathname: '/home/recruitment-posts', params: { postId: id } }} withAnchor />;
}
