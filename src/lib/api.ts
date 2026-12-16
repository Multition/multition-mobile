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
  readonly resource?: Problem['resource'];
  readonly retryAt?: number;

  constructor(status: number, code?: Problem['code'], requestId?: string, resource?: Problem['resource'], retryAt?: number) {
    super(`Multition API returned ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.resource = resource;
    this.retryAt = retryAt;
  }
}

type RequestOptions = { query?: Query; signal?: AbortSignal; accessToken?: string | null };
export type GetAccessToken = (forceRefresh?: boolean) => string | null | Promise<string | null>;

export function getApiJson<T>(path: string, options?: RequestOptions) {
  return requestApiJson<T>(path, options);
}

export async function requestApiJson<T>(
  path: string,
  options: RequestOptions & { method?: 'POST' | 'DELETE' | 'PUT' | 'PATCH'; body?: object; multipart?: FormData; idempotencyKey?: string } = {},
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
  if (options.body) headers.set('Content-Type', 'application/json');
  if (options.idempotencyKey) headers.set('Idempotency-Key', options.idempotencyKey);

  const request = new AbortController();
  const abort = () => request.abort();
  options.signal?.addEventListener('abort', abort, { once: true });
  if (options.signal?.aborted) abort();
  const timeout = setTimeout(abort, options.multipart ? 60_000 : 12_000);

  try {
    const response = await fetch(url, {
      method: options.method ?? 'GET',
      body: options.multipart ?? (options.body ? JSON.stringify(options.body) : undefined),
      headers,
      signal: request.signal,
    });
    if (!response.ok) {
      const problem: Partial<Problem> | null = await response.json().catch(() => null);
      const retryAfter = response.headers.get('Retry-After');
      const retryAt = retryAfter === null ? undefined : /^\d+$/.test(retryAfter)
        ? Date.now() + Number(retryAfter) * 1000
        : Date.parse(retryAfter);
      throw new ApiError(response.status, problem?.code, problem?.requestId, problem?.resource, retryAt);
    }
    if (response.status === 204) return undefined as T;
    return await response.json() as T;
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener('abort', abort);
  }
}

export function getApiHealth(signal?: AbortSignal): Promise<ApiHealth> {
  return getApiJson('/health', { signal });
}
