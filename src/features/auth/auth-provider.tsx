import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import * as Linking from 'expo-linking';
import { AppState } from 'react-native';

import { completeGoogleSignIn, signInWithGoogle } from './google-oauth';
import { authUnavailableReason, getSessionAccessToken, supabase } from './supabase';

type AuthState = {
  userId: string | null;
  isRestoring: boolean;
  busy: boolean;
  unavailableReason: string | null;
  error: string | null;
  getAccessToken: (rejectedToken?: string) => Promise<string | null>;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [isRestoring, setIsRestoring] = useState(Boolean(supabase));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inProgress = useRef(false);
  const getAccessToken = useCallback((rejectedToken?: string) =>
    getSessionAccessToken(userId, rejectedToken), [userId]);

  useEffect(() => {
    if (!supabase) return;
    const auth = supabase.auth;
    const { data: { subscription } } = auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user.id ?? null);
      setIsRestoring(false);
    });

    function handleCallback(url: string | null) {
      const exchange = url && completeGoogleSignIn(url);
      if (!exchange) return;
      setError(null);
      setBusy(true);
      void exchange.catch(() => {
        setError('Không thể hoàn tất đăng nhập Google. Vui lòng thử lại.');
      }).finally(() => setBusy(inProgress.current));
    }

    const links = Linking.addEventListener('url', ({ url }) => handleCallback(url));
    void Linking.getInitialURL().then(handleCallback).catch(() => {
      setError('Không thể mở liên kết đăng nhập. Vui lòng thử lại.');
    });

    function updateRefresh(state: string) {
      const refresh = state === 'active' ? auth.startAutoRefresh() : auth.stopAutoRefresh();
      void refresh.catch(() => setError('Không thể cập nhật phiên. Vui lòng thử lại.'));
    }
    updateRefresh(AppState.currentState ?? 'inactive');
    const appState = AppState.addEventListener('change', updateRefresh);

    return () => {
      links.remove();
      appState.remove();
      subscription.unsubscribe();
      void auth.stopAutoRefresh();
    };
  }, []);

  async function run(operation: () => Promise<void>, message: string) {
    if (!supabase || inProgress.current) return;
    inProgress.current = true;
    setBusy(true);
    setError(null);
    try {
      await operation();
    } catch {
      setError(message);
    } finally {
      inProgress.current = false;
      setBusy(false);
    }
  }

  return (
    <AuthContext.Provider value={{
      userId,
      isRestoring,
      busy,
      unavailableReason: authUnavailableReason,
      error,
      getAccessToken,
      signIn: () => run(signInWithGoogle, 'Không thể đăng nhập Google. Vui lòng thử lại.'),
      signOut: () => run(async () => {
        const result = await supabase?.auth.signOut({ scope: 'local' });
        if (result?.error) throw result.error;
      }, 'Không thể đăng xuất. Vui lòng thử lại.'),
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth requires AuthProvider');
  return auth;
}
