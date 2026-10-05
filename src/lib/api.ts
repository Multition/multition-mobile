const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';

export interface ApiHealth {
  status: 'ok';
  service: string;
  version: string;
  timestamp: string;
}

export async function getApiHealth(signal?: AbortSignal): Promise<ApiHealth> {
  const response = await fetch(`${API_URL}/health`, { signal });
  if (!response.ok) throw new Error('API health check failed');
  return response.json() as Promise<ApiHealth>;
}
