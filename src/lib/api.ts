import { Platform } from 'react-native';

import type { components as Core } from '../types/generated/core-api';
import type { components as Mvp, paths as MvpPaths } from '../types/generated/mvp-v1';
import { reportApiFailure, type ApiOperation } from './monitoring';

const localApiUrl = Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';
const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? (__DEV__ ? localApiUrl : undefined);

export type ApiHealth = Core['schemas']['Health'];
export type CurrentUser = Mvp['schemas']['Me'];
export type GetAccessToken = (rejectedToken?: string) => string | null | Promise<string | null>;

type Problem = Mvp['schemas']['Problem'];
type Query = Record<string, string | number | boolean | undefined>;
type RequestOptions = {
  query?: Query;
  signal?: AbortSignal;
  getAccessToken?: GetAccessToken;
  operation?: ApiOperation;
  method?: 'POST' | 'DELETE' | 'PUT' | 'PATCH';
  idempotencyKey?: string;
  timeoutMs?: number;
} & (
  | { body?: object | FormData; multipart?: never }
  | { body?: never; multipart: { bytes: Uint8Array<ArrayBuffer>; boundary: string } }
);

export type MvpRequest = <T>(
  template: keyof MvpPaths,
  parameters: Record<string, string>,
  options?: RequestOptions,
) => Promise<T>;

export class ApiError extends Error {
  readonly status: number;
  readonly code?: Problem['code'];
  readonly requestId?: string;
  readonly resource?: Problem['resource'];
  readonly retryAt?: number;

  constructor(status: number, code?: Problem['code'], requestId?: string, resource?: Problem['resource'], retryAt?: number) {
    super(`Multition API returned HTTP ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.resource = resource;
    this.retryAt = retryAt;
  }
}

export { ApiError as ApiRequestError };

export async function requestApiJson<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (!apiUrl || (!__DEV__ && !apiUrl.startsWith('https://'))) {
    throw new Error('EXPO_PUBLIC_API_URL must be HTTPS in release builds');
  }

  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined) query.set(name, String(value));
  }
  const search = query.toString();
  const url = `${apiUrl.replace(/\/+$/, '')}${path}${search ? `?${search}` : ''}`;
  const body = options.multipart?.bytes ?? (
    options.body instanceof FormData ? options.body : options.body && JSON.stringify(options.body)
  );
  const headers = new Headers({ Accept: 'application/json, application/problem+json' });
  if (typeof body === 'string') headers.set('Content-Type', 'application/json');
  if (options.multipart) {
    headers.set('Content-Type', `multipart/form-data; boundary=${options.multipart.boundary}`);
  }
  if (options.idempotencyKey) headers.set('Idempotency-Key', options.idempotencyKey);

  const controller = new AbortController();
  const abort = () => controller.abort();
  options.signal?.addEventListener('abort', abort, { once: true });
  if (options.signal?.aborted) abort();
  const timeout = setTimeout(abort, options.timeoutMs ?? 12_000);

  async function send(token?: string | null) {
    if (controller.signal.aborted) {
      throw Object.assign(new Error('Request cancelled'), { name: 'AbortError' });
    }
    const requestHeaders = new Headers(headers);
    if (token) requestHeaders.set('Authorization', `Bearer ${token}`);
    try {
      const response = await fetch(url, {
        method: options.method ?? 'GET',
        body,
        headers: requestHeaders,
        signal: controller.signal,
      });
      if (response.status >= 500 && options.operation) {
        reportApiFailure(options.operation, response.status, response.headers.get('x-request-id'));
      }
      return response;
    } catch (error) {
      if (options.operation && !options.signal?.aborted) reportApiFailure(options.operation, 'network');
      throw error;
    }
  }

  try {
    const token = await options.getAccessToken?.();
    if (options.getAccessToken && !token) throw new ApiError(401, 'UNAUTHENTICATED');

    let response = await send(token);
    if (response.status === 401 && token && options.getAccessToken && !controller.signal.aborted) {
      const renewed = await options.getAccessToken(token);
      if (renewed && renewed !== token) response = await send(renewed);
    }
    if (!response.ok) {
      const problem: Partial<Problem> | null = await response.json().catch(() => null);
      const retryAfter = response.headers.get('Retry-After');
      const retryAt = retryAfter === null ? undefined : /^\d+$/.test(retryAfter)
        ? Date.now() + Number(retryAfter) * 1000
        : Date.parse(retryAfter);
      throw new ApiError(
        response.status, problem?.code, problem?.requestId ?? response.headers.get('x-request-id') ?? undefined,
        problem?.resource, Number.isFinite(retryAt) ? retryAt : undefined,
      );
    }

    if (response.status === 204) return undefined as T;
    return await response.json() as T;
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener('abort', abort);
  }
}

export function getApiHealth(signal?: AbortSignal): Promise<ApiHealth> {
  return requestApiJson('/health', { signal, operation: 'health' });
}

export async function getCurrentUser(signal?: AbortSignal): Promise<CurrentUser> {
  const { supabase, getSessionAccessToken } = await import('../features/auth/supabase');
  const result = await supabase?.auth.getSession();
  if (result?.error) throw result.error;

  const userId = result?.data.session?.user.id ?? null;
  return requestApiJson('/v1/me', {
    signal,
    operation: 'current-user',
    getAccessToken: (rejectedToken) => getSessionAccessToken(userId, rejectedToken),
  });
}
