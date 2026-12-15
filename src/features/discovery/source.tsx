import { createContext, type PropsWithChildren, useContext, useMemo } from 'react';

import type { GetAccessToken } from '@/lib/api';

import { createDiscoveryApi, type DiscoveryApi } from './api';
import { mockDiscoveryApi } from './mock';

export const usesMockDiscovery = __DEV__ && process.env.EXPO_PUBLIC_DISCOVERY_SOURCE === 'mock';

const DiscoveryContext = createContext(createDiscoveryApi());

export function DiscoveryProvider({ children, getAccessToken, mockApi = mockDiscoveryApi }: PropsWithChildren<{
  getAccessToken?: GetAccessToken;
  mockApi?: DiscoveryApi;
}>) {
  const api = useMemo(
    () => usesMockDiscovery ? mockApi : createDiscoveryApi(getAccessToken),
    [getAccessToken, mockApi],
  );
  return <DiscoveryContext.Provider value={api}>{children}</DiscoveryContext.Provider>;
}

export function useDiscoveryApi() {
  return useContext(DiscoveryContext);
}
