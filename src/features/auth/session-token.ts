import type { SupabaseClient } from '@supabase/supabase-js';

type SessionSource = Pick<SupabaseClient['auth'], 'getSession' | 'refreshSession'>;

// A request started by one account must never resume using a different account's token.
export async function tokenForAccount(auth: SessionSource, userId: string, rejectedToken?: string) {
  const { data: { session }, error } = await auth.getSession();
  if (error) throw error;
  if (session?.user.id !== userId) return null;
  if (session.access_token !== rejectedToken) return session.access_token;

  const { data: { session: refreshed }, error: refreshError } = await auth.refreshSession();
  if (refreshError) throw refreshError;
  return refreshed?.user.id === userId ? refreshed.access_token : null;
}
