import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { CryptoDigestAlgorithm, digest, getRandomValues } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const projectUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const authUnavailableReason = Platform.OS === 'web'
  ? 'Đăng nhập hiện có trên ứng dụng di động.'
  : Constants.executionEnvironment === ExecutionEnvironment.StoreClient
    ? 'Mở bản development build của Multition để đăng nhập.'
    : !projectUrl?.startsWith('https://') || !publishableKey?.startsWith('sb_publishable_')
      ? 'Chưa cấu hình Supabase cho Multition.'
      : null;

export const supabase = !authUnavailableReason && projectUrl && publishableKey
  ? createClient(projectUrl, publishableKey, {
    auth: {
      flowType: 'pkce',
      detectSessionInUrl: false,
      autoRefreshToken: true,
      persistSession: true,
      storage: {
        getItem: SecureStore.getItemAsync,
        setItem: SecureStore.setItemAsync,
        removeItem: SecureStore.deleteItemAsync,
      },
    },
  })
  : null;

export async function getSessionAccessToken(userId: string | null, rejectedToken?: string) {
  if (!supabase || !userId) return null;

  const auth = supabase.auth;
  const { data: { session }, error } = await auth.getSession();
  if (error) throw error;
  if (session?.user.id !== userId) return null;
  if (session.access_token !== rejectedToken) return session.access_token;

  const { data: { session: refreshed }, error: refreshError } = await auth.refreshSession();
  if (refreshError) throw refreshError;
  return refreshed?.user.id === userId ? refreshed.access_token : null;
}

// Supabase uses Web Crypto for the PKCE verifier and S256 in its browser flow.
export function enablePkceCrypto() {
  if (!globalThis.crypto) {
    Object.defineProperty(globalThis, 'crypto', { value: {}, configurable: true });
  }
  if (!globalThis.crypto.getRandomValues) {
    Object.defineProperty(globalThis.crypto, 'getRandomValues', { value: getRandomValues });
  }
  if (!globalThis.crypto.subtle) {
    Object.defineProperty(globalThis.crypto, 'subtle', {
      value: {
        digest(algorithm: string, data: BufferSource) {
          if (algorithm !== 'SHA-256') throw new Error('Unsupported digest algorithm');
          return digest(CryptoDigestAlgorithm.SHA256, data);
        },
      },
    });
  }
}
