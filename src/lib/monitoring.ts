import * as Sentry from '@sentry/react-native';

const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN?.trim();

export const sentryConfigured = Boolean(dsn);

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT?.trim() || (__DEV__ ? 'development' : 'production'),
    sendDefaultPii: false,
    tracesSampleRate: 0,
    beforeBreadcrumb: () => null,
    beforeSend(event) {
      delete event.request;
      delete event.user;
      delete event.extra;
      for (const exception of event.exception?.values ?? []) {
        exception.value = exception.type ?? 'Error';
      }
      return event;
    },
  });
}

export type ApiOperation = 'health' | 'current-user' | 'discovery' | 'applications' | 'messaging' | 'notifications' | 'profile' | 'competition-review';

export function reportApiFailure(operation: ApiOperation, status: number | 'network', requestId?: string | null) {
  if (!dsn) return;

  const tags: Record<string, string> = { operation, status: String(status) };
  if (requestId && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(requestId)) {
    tags.request_id = requestId;
  }
  Sentry.captureMessage('Multition API request failed', {
    level: 'error',
    tags,
    fingerprint: ['multition-api', operation, String(status)],
  });
}
