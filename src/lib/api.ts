import type { components } from '../types/generated/core-api';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? (__DEV__ ? 'http://localhost:4000' : undefined);

export type ApiHealth = components['schemas']['Health'];

export async function getApiHealth(signal?: AbortSignal): Promise<ApiHealth> {
  if (!API_URL) throw new Error('EXPO_PUBLIC_API_URL is required for the release build');
  const response = await fetch(`${API_URL}/health`, { signal });
  if (!response.ok) throw new Error('API health check failed');
  return response.json() as Promise<ApiHealth>;
}
