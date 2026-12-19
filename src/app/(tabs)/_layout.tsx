import { Image } from 'expo-image';
import { Tabs, useSegments } from 'expo-router';
import { StyleSheet, Text, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, Icon } from '@/features/discovery/ui';

export default function TabsLayout() {
  const [, section, screen] = useSegments();
  const { fontScale, width } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const wrapLabels = fontScale >= 1.3 || (width < 360 && fontScale >= 1.15);
  const inConversation = (section === 'messaging' && screen === 'conversation') ||
    (section === 'activity' && screen === 'team-chat');

  return (
    <Tabs initialRouteName="home" backBehavior="history" screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: colors.teal,
      tabBarInactiveTintColor: colors.muted,
      tabBarHideOnKeyboard: true,
      tabBarStyle: inConversation ? styles.hidden : [styles.tabBar,
        wrapLabels && { height: Math.ceil(35 + 28 * fontScale + bottom) }],
      tabBarLabelStyle: styles.label,
      tabBarLabel: wrapLabels ? ({ children, color }) => (
        <Text numberOfLines={2} style={[styles.label, styles.wrappedLabel, { color }]}>{children}</Text>
      ) : undefined,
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
  );
}

const styles = StyleSheet.create({
  hidden: { display: 'none' },
  tabBar: { backgroundColor: colors.paper, borderTopColor: colors.border },
  label: { fontSize: 11, fontWeight: '500' },
  wrappedLabel: { width: '100%', paddingHorizontal: 3, lineHeight: 14, textAlign: 'center', includeFontPadding: false },
  publish: { width: 42, height: 42, backgroundColor: colors.ink, borderRadius: 12 },
  plus: { width: 24, height: 24 },
  bell: { width: 17.0833, height: 19.8333 },
});
