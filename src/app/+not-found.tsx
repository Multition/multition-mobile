import { Redirect, Unmatched, usePathname } from 'expo-router';

export default function NotFoundRoute() {
  const pathname = usePathname();
  const legacy = /^\/(competitions|recruitment-posts)\/([^/]+)\/?$/.exec(pathname);
  if (!legacy) return <Unmatched />;

  const [, resource, id] = legacy;
  if (resource === 'competitions') {
    return <Redirect href={{ pathname: '/home/competitions', params: { competitionId: id } }} withAnchor />;
  }
  return <Redirect href={{ pathname: '/home/recruitment-posts', params: { postId: id } }} withAnchor />;
}
