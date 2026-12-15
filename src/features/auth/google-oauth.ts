import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';

import { enablePkceCrypto, supabase } from './supabase';

const redirectUrl = 'multition://auth-callback';
const flowIdKey = 'multition.google-pkce-flow';
let lastCallback: { url: string; exchange: Promise<void> } | undefined;

export async function signInWithGoogle() {
  if (!supabase) throw new Error('Google OAuth is unavailable');
  enablePkceCrypto();

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: redirectUrl, skipBrowserRedirect: true },
  });
  if (error || !data.url || !data.flowId ||
    new URL(data.url).searchParams.get('code_challenge_method')?.toLowerCase() !== 's256') {
    throw new Error('Could not start Google OAuth with S256');
  }

  await SecureStore.setItemAsync(flowIdKey, data.flowId);
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectUrl);
  if (result.type === 'success') await completeGoogleSignIn(result.url);
}

export function completeGoogleSignIn(url: string): Promise<void> | undefined {
  if (url.split(/[?#]/, 1)[0] !== redirectUrl) return;

  // Android can deliver the link to both WebBrowser and the root listener.
  if (lastCallback?.url === url) return lastCallback.exchange;

  const exchange = exchangeGoogleCode(url);
  lastCallback = { url, exchange };
  return exchange;
}

async function exchangeGoogleCode(url: string) {
  const callback = new URL(url);
  const code = callback.searchParams.get('code');
  if (!supabase || !code || callback.searchParams.getAll('code').length !== 1 ||
    callback.searchParams.has('error') || callback.hash) {
    throw new Error('Invalid Google OAuth callback');
  }

  const flowId = await SecureStore.getItemAsync(flowIdKey);
  if (!flowId) throw new Error('Google OAuth flow has expired');

  const { error } = await supabase.auth.exchangeCodeForSession(code, { flowId });
  if (error) throw new Error('Could not establish the Multition session');
  await SecureStore.deleteItemAsync(flowIdKey);
}
