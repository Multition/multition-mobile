import { Redirect } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/features/auth/auth-provider';
import { Body, Button, LoadState } from '@/features/applications/ui';
import { usesMockDiscovery } from '@/features/discovery/source';
import { useAccount } from '@/features/profile/account';

export default function IndexRoute() {
  const { userId, isRestoring, busy, unavailableReason, error, signIn, signOut } = useAuth();

  const account = useAccount();
  if (account.hasProfile) return <Redirect href="/home" />;
  if (account.me?.profile === null) return <Redirect href="/onboarding" />;

  if (usesMockDiscovery || (userId && !isRestoring)) {
    return <View style={styles.container}>
      <Text style={styles.title}>Multition</Text>
      {account.result.status === 'loading' ? <Body>Đang kiểm tra hồ sơ...</Body> : <>
        <LoadState query={account} empty="Không tìm thấy tài khoản." />
        {!usesMockDiscovery && <Button label="Đăng xuất" tone="plain" disabled={busy} onPress={() => void signOut()} />}
      </>}
    </View>;
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Multition</Text>
      {isRestoring || busy ? (
        <ActivityIndicator accessibilityLabel="Đang xử lý đăng nhập" color="#087E78" />
      ) : unavailableReason ? (
        <Text style={styles.message}>{unavailableReason}</Text>
      ) : (
        <Pressable accessibilityRole="button" onPress={() => void signIn()} style={styles.button}>
          <Text style={styles.buttonLabel}>Tiếp tục với Google</Text>
        </Pressable>
      )}
      {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    flex: 1,
    gap: 16,
    justifyContent: 'center',
    padding: 24,
  },
  title: {
    color: '#111111',
    fontSize: 24,
    fontWeight: '700',
  },
  message: { color: '#334155', textAlign: 'center' },
  button: {
    alignItems: 'center',
    backgroundColor: '#087E78',
    borderRadius: 12,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 24,
  },
  buttonLabel: { color: '#FFFFFF', fontWeight: '600' },
  error: { color: '#A42929', textAlign: 'center' },
});
