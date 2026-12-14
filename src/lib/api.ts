import { supabase } from '../features/auth/supabase';
import type { components as CoreComponents } from '../types/generated/core-api';
import type { components as MvpComponents } from '../types/generated/mvp-v1';
import { reportApiFailure } from './monitoring';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? (__DEV__ ? 'http://localhost:4000' : undefined);

export type ApiHealth = CoreComponents['schemas']['Health'];
export type CurrentUser = MvpComponents['schemas']['Me'];

function getApiUrl() {
  if (!API_URL || (!__DEV__ && !API_URL.startsWith('https://'))) {
    throw new Error('EXPO_PUBLIC_API_URL must be HTTPS in release builds');
  }
  return API_URL.replace(/\/+$/, '');
}

export async function getApiHealth(signal?: AbortSignal): Promise<ApiHealth> {
  const response = await fetchApi('health', `${getApiUrl()}/health`, { signal });
  if (!response.ok) throw new Error('API health check failed');
  return response.json() as Promise<ApiHealth>;
}

export class ApiRequestError extends Error {
  constructor(readonly status: number, readonly code?: MvpComponents['schemas']['ProblemCode']) {
    super(`Multition API returned HTTP ${status}`);
  }
}

export async function getCurrentUser(signal?: AbortSignal): Promise<CurrentUser> {
  const auth = supabase?.auth;
  if (!auth) throw new ApiRequestError(401, 'UNAUTHENTICATED');

  const { data: { session }, error } = await auth.getSession();
  if (error) throw error;
  if (!session) throw new ApiRequestError(401, 'UNAUTHENTICATED');

  const url = `${getApiUrl()}/v1/me`;
  const request = (token: string) => fetchApi('current-user', url, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json, application/problem+json' },
    signal,
  });

  let response = await request(session.access_token);
  if (response.status === 401) {
    if (signal?.aborted) throw Object.assign(new Error('Request cancelled'), { name: 'AbortError' });
    const { data: { session: latest }, error: sessionError } = await auth.getSession();
    if (sessionError) throw sessionError;
    if (latest?.user.id !== session.user.id) throw new ApiRequestError(401, 'UNAUTHENTICATED');

    if (latest.access_token !== session.access_token) {
      response = await request(latest.access_token);
    } else {
      const { data: { session: refreshed }, error: refreshError } = await auth.refreshSession();
      if (refreshError) throw refreshError;
      if (refreshed?.user.id !== session.user.id) throw new ApiRequestError(401, 'UNAUTHENTICATED');
      response = await request(refreshed.access_token);
    }
  }

  if (!response.ok) {
    const problem: Partial<MvpComponents['schemas']['Problem']> | null =
      await response.json().catch(() => null);
    throw new ApiRequestError(response.status, problem?.code);
  }
  return response.json() as Promise<CurrentUser>;
}

async function fetchApi(operation: 'health' | 'current-user', url: string, options: RequestInit) {
  let response: Response;
  try {
    response = await fetch(url, options);
  } catch (error) {
    if (!options.signal?.aborted) {
      reportApiFailure(operation, 'network');
    }
    throw error;
  }
  if (response.status >= 500) {
    reportApiFailure(operation, response.status, response.headers.get('x-request-id'));
  }
  return response;
}
