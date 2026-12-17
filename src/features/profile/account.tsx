import { createContext, useCallback, useContext, useState, type PropsWithChildren } from 'react';

import type { ApplicationsApi } from '@/features/applications/api';
import { useApplicationsSource } from '@/features/applications/source';
import { useResource } from '@/features/discovery/queries';

import type { Me } from './api';

type AccountChanges = Partial<Pick<Me, 'profile' | 'cv'>>;
type AccountContextValue = ReturnType<typeof useAccountState>;

const AccountContext = createContext<AccountContextValue | null>(null);

function useAccountState(enabled: boolean) {
  const { api, demo } = useApplicationsSource();
  const [local, setLocal] = useState<{ api: ApplicationsApi; me: Me }>();
  const load = useCallback((signal: AbortSignal) => api.me(signal), [api]);
  const query = useResource(enabled ? load : null);
  const result = local?.api === api ? { status: 'ready' as const, data: local.me } : query.result;
  const me = result.status === 'ready' ? result.data : undefined;
  // The demo role switch shares one store and can keep the tabs while its account loads.
  const hasProfile = enabled && (me ? me.profile !== null : demo?.hasProfile === true);

  function update(changes: AccountChanges) {
    setLocal((previous) => {
      const account = previous?.api === api ? previous.me : me;
      return account ? { api, me: { ...account, ...changes } } : previous;
    });
  }

  function retry() {
    setLocal(undefined);
    query.retry();
  }

  return { result, me, hasProfile, update, retry };
}

export function AccountProvider({ children, enabled }: PropsWithChildren<{ enabled: boolean }>) {
  return <AccountContext.Provider value={useAccountState(enabled)}>{children}</AccountContext.Provider>;
}

export function useAccount() {
  const account = useContext(AccountContext);
  if (!account) throw new Error('useAccount requires AccountProvider');
  return account;
}
