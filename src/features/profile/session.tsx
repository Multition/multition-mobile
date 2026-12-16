import { createContext, useContext, useState, type PropsWithChildren } from 'react';

import { useApplicationsSource } from '@/features/applications/source';
import { useResource } from '@/features/discovery/queries';

type AccountQuery = ReturnType<typeof useResource<import('./api').ProfileSchemas['Me']>>;
type ProfileSession = {
  account: AccountQuery;
  completed: boolean;
  complete: () => void;
};

const Context = createContext<ProfileSession | null>(null);

export function ProfileSessionProvider({ enabled, children }: PropsWithChildren<{ enabled: boolean }>) {
  const { api } = useApplicationsSource();
  // Bootstrap once for this login. Switching demo roles should leave the active tab in place.
  const [readMe] = useState(() => api.me);
  const account = useResource(enabled ? readMe : null);
  const [saved, setSaved] = useState(false);
  const completed = saved || (account.result.status === 'ready' && account.result.data.profile !== null);
  return <Context.Provider value={{ account, completed, complete: () => setSaved(true) }}>{children}</Context.Provider>;
}

export function useProfileSession() {
  const session = useContext(Context);
  if (!session) throw new Error('ProfileSessionProvider is required');
  return session;
}
