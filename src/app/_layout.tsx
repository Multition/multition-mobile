import * as Sentry from '@sentry/react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AuthProvider, useAuth } from '@/features/auth/auth-provider';
import { usesMockDiscovery } from '@/features/discovery/source';
import { sentryConfigured } from '@/lib/monitoring';

function RootNavigator() {
  const { isRestoring, userId } = useAuth();
  const canOpenTabs = usesMockDiscovery || (!isRestoring && Boolean(userId));

  return (
    <Stack initialRouteName="index" screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Protected guard={canOpenTabs}>
        <Stack.Screen name="(tabs)" />
      </Stack.Protected>
      <Stack.Screen name="auth-callback" />
    </Stack>
  );
}

function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <RootNavigator />
    </AuthProvider>
  );
}

export default sentryConfigured ? Sentry.wrap(RootLayout) : RootLayout;
