import { useFonts } from 'expo-font';
import { Image } from 'expo-image';
import { Redirect } from 'expo-router';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/features/auth/auth-provider';
import { Body, Button, LoadState } from '@/features/applications/ui';
import { usesMockDiscovery } from '@/features/discovery/source';
import { colors } from '@/features/discovery/ui';
import { useAccount } from '@/features/profile/account';

export default function IndexRoute() {
  const { userId, isRestoring, busy, unavailableReason, error, signIn, signOut } = useAuth();
  const [googleFontLoaded] = useFonts({ GoogleSansMedium: require('@/assets/fonts/google-sans-medium.ttf') });

  const account = useAccount();
  if (account.hasProfile) return <Redirect href="/home" />;
  if (account.me?.profile === null) return <Redirect href="/onboarding" />;

  if (usesMockDiscovery || (userId && !isRestoring)) {
    return <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Multition</Text>
      {account.result.status === 'loading' ? <Body>Đang kiểm tra hồ sơ...</Body> : <>
        <LoadState query={account} empty="Không tìm thấy tài khoản." />
        {!usesMockDiscovery && <Button label="Đăng xuất" tone="plain" disabled={busy} onPress={() => void signOut()} />}
      </>}
    </SafeAreaView>;
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.signIn}>
        <View style={styles.brand}>
          <Image aria-hidden source={require('@/assets/images/multition-logo.png')} contentFit="contain" style={styles.logo} />
          <Text accessibilityRole="header" style={styles.title}>Multition</Text>
          <Text style={styles.message}>Tìm đồng đội cho cuộc thi bạn muốn tham gia.</Text>
        </View>
        {isRestoring ? (
          <ActivityIndicator accessibilityLabel="Đang xử lý đăng nhập" color={colors.teal} />
        ) : unavailableReason ? (
          <Text style={styles.message}>{unavailableReason}</Text>
        ) : (
          <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy, busy }} disabled={busy}
            onPress={() => void signIn()} style={({ pressed }) => [styles.button, (pressed || busy) && styles.pressed]}>
            <Image aria-hidden source={require('@/assets/images/google-g.png')} contentFit="contain" style={styles.googleLogo} />
            <Text style={[styles.buttonLabel, googleFontLoaded && styles.googleFont]}>Tiếp tục với Google</Text>
          </Pressable>
        )}
        {busy && !isRestoring && <Text accessibilityLiveRegion="polite" style={styles.message}>Đang đăng nhập…</Text>}
        {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    backgroundColor: colors.paper,
    flex: 1,
    gap: 16,
    justifyContent: 'center',
    padding: 24,
  },
  signIn: { alignItems: 'center', width: '100%', maxWidth: 360, gap: 24 },
  brand: { alignItems: 'center', gap: 8 },
  logo: { width: 80, height: 80, marginBottom: 6 },
  title: {
    color: colors.ink,
    fontSize: 30,
    fontWeight: '800',
  },
  message: { color: colors.muted, fontSize: 15, lineHeight: 22, textAlign: 'center' },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.paper,
    borderColor: '#747775',
    borderWidth: 1,
    borderRadius: 24,
    minHeight: 48,
    paddingHorizontal: Platform.OS === 'ios' ? 16 : 12,
    paddingVertical: 10,
    gap: Platform.OS === 'ios' ? 12 : 10,
  },
  buttonLabel: { color: '#1F1F1F', fontSize: 14, lineHeight: 20, fontWeight: '500', flexShrink: 1 },
  googleFont: { fontFamily: 'GoogleSansMedium', fontWeight: 'normal' },
  googleLogo: { width: 20, height: 20 },
  pressed: { opacity: 0.65 },
  error: { color: '#A42929', textAlign: 'center' },
});
