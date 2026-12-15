import { Platform } from 'react-native';

import type { components as Core } from '../types/generated/core-api';
import type { components as Mvp } from '../types/generated/mvp-v1';

const localApiUrl = Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';
const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? (__DEV__ ? localApiUrl : undefined);

export type ApiHealth = Core['schemas']['Health'];
type Problem = Mvp['schemas']['Problem'];
type Query = Record<string, string | number | boolean | undefined>;

export class ApiError extends Error {
  readonly status: number;
  readonly code?: Problem['code'];
  readonly requestId?: string;

  constructor(status: number, code?: Problem['code'], requestId?: string) {
    super(`Multition API returned ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}

export async function getApiJson<T>(
  path: string,
  options: { query?: Query; signal?: AbortSignal; accessToken?: string | null } = {},
): Promise<T> {
  if (!apiUrl) throw new Error('EXPO_PUBLIC_API_URL is required for the release build');

  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined) query.set(key, String(value));
  }
  const search = query.toString();
  const url = `${apiUrl.replace(/\/+$/, '')}${path}${search ? `?${search}` : ''}`;
  const headers = new Headers({ Accept: 'application/json, application/problem+json' });
  if (options.accessToken) headers.set('Authorization', `Bearer ${options.accessToken}`);

  const request = new AbortController();
  const abort = () => request.abort();
  options.signal?.addEventListener('abort', abort, { once: true });
  if (options.signal?.aborted) abort();
  const timeout = setTimeout(abort, 12_000);

  try {
    const response = await fetch(url, { headers, signal: request.signal });
    if (!response.ok) {
      const problem: Partial<Problem> | null = await response.json().catch(() => null);
      throw new ApiError(response.status, problem?.code, problem?.requestId);
    }
    return await response.json() as T;
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener('abort', abort);
  }
}

export function getApiHealth(signal?: AbortSignal): Promise<ApiHealth> {
  return getApiJson('/health', { signal });
}
