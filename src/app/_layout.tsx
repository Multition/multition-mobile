import { Image } from 'expo-image';
import { Tabs, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet } from 'react-native';

import { AuthProvider, useAuth } from '@/features/auth/auth-provider';
import { getSupabaseAccessToken } from '@/features/auth/supabase';
import { usesMockDiscovery } from '@/features/discovery/source';
import { ProfileSessionProvider, useProfileSession } from '@/features/profile/session';
import { ApplicationProviders } from '@/features/applications/source';
import { colors, Icon } from '@/features/discovery/ui';

export default function RootLayout() {
  return <AuthProvider><SessionLayout /></AuthProvider>;
}

function SessionLayout() {
  const { userId, isRestoring } = useAuth();
  // Each login owns fresh navigation, data providers and drafts.
  const key = usesMockDiscovery ? 'demo' : userId ?? 'signed-out';
  const enabled = usesMockDiscovery || (!isRestoring && Boolean(userId));
  return <ApplicationProviders key={key} getAccessToken={getSupabaseAccessToken}>
    <ProfileSessionProvider enabled={enabled}>
      <AppTabs enabled={enabled} />
    </ProfileSessionProvider>
  </ApplicationProviders>;
}

function AppTabs({ enabled }: { enabled: boolean }) {
  const { account, completed } = useProfileSession();
  const needsProfile = enabled && !completed && account.result.status === 'ready';
  const [section, screen] = useSegments();
  const inAdmin = section === 'activity' && (screen === 'admin' || screen === 'admin-review');
  const inConversation = (section === 'messaging' && screen === 'conversation') ||
    (section === 'activity' && screen === 'team-chat');
  return (
    <>
      <StatusBar style="dark" />
      <Tabs initialRouteName="index" backBehavior="history" screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.teal,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: (!completed || inConversation || inAdmin) ? { display: 'none' } : { backgroundColor: colors.paper, borderTopColor: colors.border },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '500' },
      }}>
        <Tabs.Screen name="index" options={{ href: null }} />
        <Tabs.Screen name="auth-callback" options={{ href: null }} />
        <Tabs.Protected guard={needsProfile}>
          <Tabs.Screen name="onboarding" options={{ href: null }} />
        </Tabs.Protected>
        <Tabs.Protected guard={enabled && completed}>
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
            tabBarIcon: () => <Image source={require('../../assets/images/nav-publish.svg')} style={styles.plus} />,
          }} />
          <Tabs.Screen name="notifications" options={{
            title: 'Thông báo',
            tabBarAccessibilityLabel: 'Thông báo',
            tabBarIcon: ({ focused }) => <Image source={require('../../assets/images/nav-notifications.svg')}
              style={styles.bell} tintColor={focused ? colors.teal : colors.muted} />,
          }} />
          <Tabs.Screen name="activity" options={{
            title: 'Cá nhân',
            tabBarIcon: ({ color }) => <Icon name="activity" color={color} />,
          }} />
          <Tabs.Screen name="messaging" options={{ href: null }} />
        </Tabs.Protected>
        <Tabs.Screen name="+not-found" options={{ href: null }} />
      </Tabs>
    </>
  );
}

const styles = StyleSheet.create({
  publish: { width: 42, height: 42, backgroundColor: colors.ink, borderRadius: 12 },
  plus: { width: 24, height: 24 },
  bell: { width: 17.0833, height: 19.8333 },
});
