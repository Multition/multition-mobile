import { Image } from 'expo-image';
import { Tabs, useSegments } from 'expo-router';
import { StyleSheet } from 'react-native';

import { ApplicationProviders } from '@/features/applications/source';
import { useAuth } from '@/features/auth/auth-provider';
import { colors, Icon } from '@/features/discovery/ui';

export default function TabsLayout() {
  const { getAccessToken, userId } = useAuth();
  const [, section, screen] = useSegments();
  const inConversation = (section === 'messaging' && screen === 'conversation') ||
    (section === 'activity' && screen === 'team-chat');

  return (
    <ApplicationProviders key={userId ?? 'demo'} getAccessToken={getAccessToken}>
      <Tabs initialRouteName="home" backBehavior="history" screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.teal,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: inConversation ? { display: 'none' } : { backgroundColor: colors.paper, borderTopColor: colors.border },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '500' },
      }}>
        <Tabs.Screen name="home" options={{
          title: 'Trang chủ',
          tabBarIcon: ({ color }) => <Icon name="home" color={color} />,
        }} />
        <Tabs.Screen name="search" options={{
          title: 'Tìm kiếm',
          tabBarIcon: ({ color }) => <Icon name="search" color={color} />,
        }} />
        <Tabs.Screen name="publish" options={{
          title: 'Đăng tuyển',
          tabBarLabel: () => null,
          tabBarAccessibilityLabel: 'Đăng tuyển',
          tabBarIconStyle: styles.publish,
          tabBarIcon: () => <Image source={require('@/assets/images/nav-publish.svg')} style={styles.plus} />,
        }} />
        <Tabs.Screen name="notifications" options={{
          title: 'Thông báo',
          tabBarAccessibilityLabel: 'Thông báo',
          tabBarIcon: ({ focused }) => <Image source={require('@/assets/images/nav-notifications.svg')}
            style={styles.bell} tintColor={focused ? colors.teal : colors.muted} />,
        }} />
        <Tabs.Screen name="activity" options={{
          title: 'Cá nhân',
          tabBarIcon: ({ color }) => <Icon name="activity" color={color} />,
        }} />
        <Tabs.Screen name="messaging" options={{ href: null }} />
      </Tabs>
    </ApplicationProviders>
  );
}

const styles = StyleSheet.create({
  publish: { width: 42, height: 42, backgroundColor: colors.ink, borderRadius: 12 },
  plus: { width: 24, height: 24 },
  bell: { width: 17.0833, height: 19.8333 },
});
