import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/features/auth/auth-provider';

export default function IndexRoute() {
  const { userId, isRestoring, busy, unavailableReason, error, signIn, signOut } = useAuth();

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Multition</Text>
      {isRestoring || busy ? (
        <ActivityIndicator accessibilityLabel="Đang xử lý đăng nhập" color="#087E78" />
      ) : unavailableReason ? (
        <Text style={styles.message}>{unavailableReason}</Text>
      ) : (
        <>
          {userId && <Text style={styles.message}>Đã đăng nhập</Text>}
          <Pressable
            accessibilityRole="button"
            onPress={() => void (userId ? signOut() : signIn())}
            style={styles.button}
          >
            <Text style={styles.buttonLabel}>{userId ? 'Đăng xuất' : 'Tiếp tục với Google'}</Text>
          </Pressable>
        </>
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
