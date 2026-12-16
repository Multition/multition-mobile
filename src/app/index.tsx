import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { Body, Button, Heading, LoadState, Notice, Page } from '@/features/applications/ui';
import { useAuth } from '@/features/auth/auth-provider';
import { usesMockDiscovery } from '@/features/discovery/source';
import { useProfileSession } from '@/features/profile/session';

export default function IndexRoute() {
  const auth = useAuth();
  const { account, completed } = useProfileSession();
  if (!usesMockDiscovery && !auth.userId) {
    return <Page title="Multition" white>
      <Heading>Tìm cuộc thi, tìm đồng đội</Heading>
      {auth.isRestoring || auth.busy ? <ActivityIndicator accessibilityLabel="Đang kết nối Google" />
        : auth.unavailableReason ? <Body>{auth.unavailableReason}</Body>
          : <Button label="Tiếp tục với Google" onPress={() => void auth.signIn()} />}
      {auth.error && <Notice error>{auth.error}</Notice>}
    </Page>;
  }
  if (completed) return <Redirect href="/home" />;
  if (account.result.status === 'ready') return <Redirect href="/onboarding" />;
  return <Page title="Multition" white>
    <LoadState query={account} empty="Không tìm thấy phiên Multition." />
    {!usesMockDiscovery && account.result.status === 'error' && <View>
      <Button label="Đăng xuất" tone="plain" onPress={() => void auth.signOut()} />
    </View>}
  </Page>;
}
