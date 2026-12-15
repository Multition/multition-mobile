import { createContext, type PropsWithChildren, useContext, useMemo } from 'react';

import { createDiscoveryApi, type GetAccessToken } from './api';
import { mockDiscoveryApi } from './mock';

export const usesMockDiscovery = __DEV__ && process.env.EXPO_PUBLIC_DISCOVERY_SOURCE === 'mock';

const DiscoveryContext = createContext(createDiscoveryApi());

export function DiscoveryProvider({ children, getAccessToken }: PropsWithChildren<{
  getAccessToken?: GetAccessToken;
}>) {
  const api = useMemo(
    () => usesMockDiscovery ? mockDiscoveryApi : createDiscoveryApi(getAccessToken),
    [getAccessToken],
  );
  return <DiscoveryContext.Provider value={api}>{children}</DiscoveryContext.Provider>;
}

export function useDiscoveryApi() {
  return useContext(DiscoveryContext);
}
