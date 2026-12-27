import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

// Exercise the mobile HTTP client and monitoring hooks together without a live DSN.
const sdk = 'data:text/javascript,' + encodeURIComponent(`
  export const captures = [];
  export let config;
  export function init(options) { config = options; }
  export function captureMessage(message, options) { captures.push({message, ...options}); }
`);
process.env.EXPO_PUBLIC_API_URL = 'https://demo.invalid';
process.env.EXPO_PUBLIC_SENTRY_DSN = 'local-stub';
globalThis.__DEV__ = false;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@sentry/react-native') return { url: sdk, shortCircuit: true };
    if (specifier === 'react-native') {
      return { url: 'data:text/javascript,export const Platform = { OS: "android" };', shortCircuit: true };
    }
    return nextResolve(specifier === './monitoring' ? './monitoring.ts' : specifier, context);
  },
});
const { requestApiJson } = await import('../src/lib/api.ts');
const { captures, config } = await import(sdk);

test('HTTP 503 produces a correlatable Sentry event without request contents', async (t) => {
  captures.length = 0;
  const id = randomUUID();
  t.mock.method(globalThis, 'fetch', async () => Response.json({ detail: 'private-detail' },
    { status: 503, headers: { 'X-Request-ID': id } }));
  await assert.rejects(requestApiJson('/v1/conversations/private-id/messages', {
    method: 'POST', body: { text: 'private-chat' }, operation: 'messaging', getAccessToken: () => 'private-token',
  }), { status: 503, requestId: id });
  assert.equal(captures.length, 1);
  assert.deepEqual(captures[0].tags, { status: '503', operation: 'messaging', request_id: id });
  assert.deepEqual(captures[0].fingerprint, ['multition-api', 'messaging', '503']);
  assert.doesNotMatch(JSON.stringify(captures), /private-/);
  assert.equal(config.sendDefaultPii, false);
  const event = config.beforeSend({ user: { id: 'private-user' }, request: { data: 'private-body' },
    extra: { token: 'private-token' }, exception: { values: [{ type: 'Error', value: 'private-value' }] } });
  assert.doesNotMatch(JSON.stringify(event), /private-/);
});

test('validation, cancellation and network failure are distinguished', async (t) => {
  captures.length = 0;
  const options = { operation: 'applications' };
  const request = () => requestApiJson('/v1/me/applications', options);
  const transport = t.mock.method(globalThis, 'fetch', async () => Response.json({}, { status: 422 }));
  await assert.rejects(request(), { status: 422 });
  const controller = new AbortController();
  transport.mock.mockImplementation(async () => { controller.abort(); throw new Error('cancelled'); });
  await assert.rejects(requestApiJson('/v1/me/applications', { ...options, signal: controller.signal }));
  assert.equal(captures.length, 0);
  transport.mock.mockImplementation(async () => { throw new TypeError('offline'); });
  await assert.rejects(request(), TypeError);
  assert.equal(captures.length, 1);
  assert.deepEqual(captures[0].tags, { status: 'network', operation: 'applications' });
});
