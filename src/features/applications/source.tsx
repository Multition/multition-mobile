import { createContext, useContext, useMemo, useState, type PropsWithChildren } from 'react';

import { createMockDiscoveryApi } from '@/features/discovery/mock';
import { DiscoveryProvider, usesMockDiscovery } from '@/features/discovery/source';
import type { GetAccessToken } from '@/lib/api';

import { createApplicationsApi, type ApplicationsApi } from './api';
import { createApplicationsMock, mockApplicant, mockCaptain, mockAdmin } from './mock';

type DemoSession = {
  captain: boolean;
  admin: boolean;
  setAdmin: (value: boolean) => void;
  setCaptain: (value: boolean) => void;
  loseNextResponse: () => void;
};

const Context = createContext<{ api: ApplicationsApi; demo?: DemoSession }>({ api: createApplicationsApi() });

export function ApplicationProviders({ children, getAccessToken }: PropsWithChildren<{ getAccessToken?: GetAccessToken }>) {
  const [admin, setAdmin] = useState(false);
  const [captain, setCaptain] = useState(false);
  const [mock] = useState(() => usesMockDiscovery ? createApplicationsMock({ newApplicant: true }) : undefined);
  const user = admin ? mockAdmin : captain ? mockCaptain : mockApplicant;
  const session = useMemo(() => ({
    api: mock ? mock.apiFor(user) : createApplicationsApi(getAccessToken),
    demo: mock ? { captain, setCaptain, admin, setAdmin, loseNextResponse: mock.loseNextResponse } : undefined,
  }), [admin, captain, user, mock, getAccessToken]);

  const discovery = useMemo(() => {
    if (!mock) return undefined;
    const base = createMockDiscoveryApi(mock.projectPost, mock.posts, mock.competitions);
    return {
      ...base,
      async getPost(...args: Parameters<typeof base.getPost>) {
        return mock.viewPost(await base.getPost(...args), user.id);
      },
    };
  }, [mock, user]);

  return (
    <Context.Provider value={session}>
      <DiscoveryProvider getAccessToken={getAccessToken} mockApi={discovery}>{children}</DiscoveryProvider>
    </Context.Provider>
  );
}

export function useApplicationsSource() {
  return useContext(Context);
}
