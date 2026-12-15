import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { DiscoveryProvider } from '@/features/discovery/source';
import { colors, Icon } from '@/features/discovery/ui';

export default function RootLayout() {
  return (
    <DiscoveryProvider>
      <StatusBar style="dark" />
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
        <Tabs.Screen name="index" options={{ href: null }} />
        <Tabs.Screen name="+not-found" options={{ href: null }} />
      </Tabs>
    </DiscoveryProvider>
  );
}
