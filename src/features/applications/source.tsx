import { createContext, useContext, useMemo, useState, type PropsWithChildren } from 'react';

import { createMockDiscoveryApi } from '@/features/discovery/mock';
import { DiscoveryProvider, usesMockDiscovery } from '@/features/discovery/source';
import type { GetAccessToken } from '@/lib/api';

import { createApplicationsApi, type ApplicationsApi } from './api';
import { createApplicationsMock, mockApplicant, mockCaptain, mockAdmin } from './mock';

const demoUsers = { applicant: mockApplicant, captain: mockCaptain, admin: mockAdmin };
type DemoRole = keyof typeof demoUsers;

type DemoSession = {
  role: DemoRole;
  setRole: (role: DemoRole) => void;
  loseNextResponse: () => void;
  hasProfile: boolean;
};

const newApplicant = process.env.EXPO_PUBLIC_MOCK_NEW_PROFILE === 'true';
const Context = createContext<{ api: ApplicationsApi; demo?: DemoSession }>({ api: createApplicationsApi() });

export function ApplicationProviders({ children, getAccessToken }: PropsWithChildren<{ getAccessToken?: GetAccessToken }>) {
  const [role, setRole] = useState<DemoRole>('applicant');
  const [mock] = useState(() => usesMockDiscovery ? createApplicationsMock({ newApplicant }) : undefined);
  const user = demoUsers[role];
  const session = useMemo(() => ({
    api: mock ? mock.apiFor(user) : createApplicationsApi(getAccessToken),
    demo: mock ? { role, setRole, loseNextResponse: mock.loseNextResponse, hasProfile: mock.hasProfile(user) } : undefined,
  }), [role, user, mock, getAccessToken]);

  const discovery = useMemo(() => {
    if (!mock) return undefined;
    const base = createMockDiscoveryApi(mock.projectPost, mock.posts, mock.competitions, () => mock.interests(user));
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
