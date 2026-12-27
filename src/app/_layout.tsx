import * as Sentry from '@sentry/react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { ApplicationProviders } from '@/features/applications/source';
import { AuthProvider, useAuth } from '@/features/auth/auth-provider';
import { usesMockDiscovery } from '@/features/discovery/source';
import { AccountProvider, useAccount } from '@/features/profile/account';
import { sentryConfigured } from '@/lib/monitoring';

function RootNavigator() {
  const { hasProfile, me } = useAccount();

  return (
    <Stack initialRouteName="index" screenOptions={{ headerShown: false, gestureEnabled: false }}>
      <Stack.Screen name="index" />
      <Stack.Protected guard={me?.profile === null}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      <Stack.Protected guard={hasProfile}>
        <Stack.Screen name="(tabs)" />
      </Stack.Protected>
      <Stack.Screen name="auth-callback" />
    </Stack>
  );
}

function SessionLayout() {
  const { getAccessToken, isRestoring, userId } = useAuth();
  const enabled = usesMockDiscovery || (!isRestoring && Boolean(userId));

  return <ApplicationProviders key={usesMockDiscovery ? 'demo' : userId ?? 'anonymous'} getAccessToken={getAccessToken}>
    <AccountProvider enabled={enabled}>
      <RootNavigator />
    </AccountProvider>
  </ApplicationProviders>;
}

function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <StatusBar style="dark" />
        <SessionLayout />
      </AuthProvider>
    </GestureHandlerRootView>
  );
}

export default sentryConfigured ? Sentry.wrap(RootLayout) : RootLayout;
