import { useFonts } from 'expo-font';
import { Image } from 'expo-image';
import { Redirect } from 'expo-router';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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
    <SafeAreaView style={styles.welcome}>
      <ScrollView contentContainerStyle={styles.welcomeContent}>
        <View style={styles.brand}>
          <View style={styles.logoTile}>
            <Image aria-hidden source={require('@/assets/images/multition-logo.png')} contentFit="contain" style={styles.logo} />
          </View>
          <Text accessibilityRole="header" style={styles.title}>Multition</Text>
          <Text style={styles.message}>Tìm đồng đội cho cuộc thi bạn muốn tham gia.</Text>
        </View>
        <View style={styles.signIn}>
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
      </ScrollView>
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
  welcome: { flex: 1, backgroundColor: colors.paper },
  welcomeContent: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 32 },
  signIn: { alignItems: 'center', width: '100%', maxWidth: 340, gap: 12 },
  brand: { alignItems: 'center', width: '100%', maxWidth: 340, gap: 12 },
  logoTile: { width: 112, height: 112, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.mint },
  logo: { width: 80, height: 80 },
  title: {
    color: colors.ink,
    fontSize: 30,
    fontWeight: '800',
    textAlign: 'center',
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
    width: '100%',
    paddingHorizontal: Platform.OS === 'ios' ? 16 : 12,
    paddingVertical: 10,
    gap: Platform.OS === 'ios' ? 12 : 10,
  },
  buttonLabel: { color: '#1F1F1F', fontSize: 14, lineHeight: 20, fontWeight: '500', flexShrink: 1 },
  googleFont: { fontFamily: 'GoogleSansMedium', fontWeight: 'normal' },
  googleLogo: { width: 20, height: 20 },
  pressed: { backgroundColor: colors.surface },
  error: { color: '#A42929', textAlign: 'center' },
});
