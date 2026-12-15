import { Tabs } from 'expo-router';

import { useAuth } from '@/features/auth/auth-provider';
import { DiscoveryProvider } from '@/features/discovery/source';
import { colors, Icon } from '@/features/discovery/ui';

export default function TabsLayout() {
  const { getAccessToken, userId } = useAuth();

  return (
    <DiscoveryProvider key={userId ?? 'demo'} getAccessToken={getAccessToken}>
      <Tabs initialRouteName="home" screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.teal,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.paper, borderTopColor: colors.border },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
      }}>
        <Tabs.Screen name="home" options={{
          title: 'Trang chủ',
          tabBarIcon: ({ color }) => <Icon name="home" color={color} />,
        }} />
        <Tabs.Screen name="search" options={{
          title: 'Tìm kiếm',
          tabBarIcon: ({ color }) => <Icon name="search" color={color} />,
        }} />
      </Tabs>
    </DiscoveryProvider>
  );
}
