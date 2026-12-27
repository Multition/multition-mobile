import { Stack } from 'expo-router';

import { applyScreenOptions } from '@/features/discovery/routes';

export const unstable_settings = { anchor: 'index' };

export default function NotificationsStack() {
  return <Stack initialRouteName="index" screenOptions={{ headerShown: false, gestureEnabled: false }}>
    <Stack.Screen name="apply" options={applyScreenOptions} />
  </Stack>;
}
