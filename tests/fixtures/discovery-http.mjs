import { randomUUID } from 'node:crypto';
import { STATUS_CODES, createServer } from 'node:http';
import { registerHooks } from 'node:module';

// Load the app's TypeScript HTTP client and mock without starting React Native.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'react-native') {
      return { url: 'data:text/javascript,export const Platform = { OS: "web" };', shortCircuit: true };
    }
    if (specifier === './monitoring') {
      return { url: 'data:text/javascript,export function reportApiFailure() {}', shortCircuit: true };
    }
    const uri = specifier === '@/lib/api' ? new URL('../../src/lib/api.ts', import.meta.url).href : specifier;
    const resolution = nextResolve(uri, context);
    return resolution.url.endsWith('.ts') ? { ...resolution, format: 'module-typescript' } : resolution;
  },
});

const baseUrl = 'http://127.0.0.1';
const headers = { 'Cache-Control': 'no-store' };
const categories = new Set(['TECHNOLOGY', 'BUSINESS', 'DESIGN', 'MARKETING', 'FINANCE', 'ENVIRONMENT', 'OTHER']);
export const fixtureToken = 'discovery-fixture-token';

// The handler uses no app environment settings, but importing ApiError also loads the HTTP client.
globalThis.__DEV__ ??= false;
const { ApiError } = await import('../../src/lib/api.ts');
export const { mockDiscoveryApi } = await import('../../src/features/discovery/mock.ts');

function problem(status, code, detail, extraHeaders) {
  return Response.json({
    type: `urn:multition:problem:${code.toLowerCase().replaceAll('_', '-')}`,
    title: STATUS_CODES[status],
    status,
    code,
    detail,
    requestId: randomUUID(),
  }, {
    status,
    headers: { ...headers, ...extraHeaders, 'Content-Type': 'application/problem+json' },
  });
}

function listQuery(params, competitions) {
  const allowed = competitions ? ['category', 'featured'] : ['competitionId'];
  allowed.push('q', 'cursor', 'limit');
  for (const name of params.keys()) {
    if (!allowed.includes(name) || params.getAll(name).length !== 1) {
      throw new ApiError(400, 'INVALID_REQUEST');
    }
  }
  const q = params.get('q') ?? undefined;
  const cursor = params.get('cursor') ?? undefined;
  const limitParam = params.get('limit');
  if (limitParam !== null && !/^-?\d+$/.test(limitParam)) {
    throw new ApiError(422, 'VALIDATION_FAILED');
  }
  const limit = limitParam === null ? undefined : Number(limitParam);
  if (!competitions) return { q, cursor, limit, competitionId: params.get('competitionId') ?? undefined };

  const category = params.get('category') ?? undefined;
  const featured = params.get('featured');
  if ((category !== undefined && !categories.has(category)) ||
    (featured !== null && featured !== 'true' && featured !== 'false')) {
    throw new ApiError(422, 'VALIDATION_FAILED');
  }
  return { q, cursor, limit, category, featured: featured === 'true' };
}

export async function discoveryFixtureResponse(request) {
  const { pathname, searchParams } = new URL(request.url);
  const route = /^\/v1\/(competitions|recruitment-posts)(?:\/([^/]+))?$/.exec(pathname);
  if (!route) return problem(404, 'NOT_FOUND', 'This path is outside the discovery fixture.');
  if (request.method !== 'GET') {
    return problem(405, 'INVALID_REQUEST', 'This fixture only serves GET requests.', { Allow: 'GET' });
  }
  if (request.headers.get('Authorization') !== `Bearer ${fixtureToken}`) {
    return problem(401, 'UNAUTHENTICATED', 'A valid fixture token is required.', { 'WWW-Authenticate': 'Bearer' });
  }

  const [, resource, encodedId] = route;
  const competitions = resource === 'competitions';
  try {
    if (encodedId !== undefined) {
      const id = decodeURIComponent(encodedId);
      const detail = await (competitions
        ? mockDiscoveryApi.getCompetition(id, request.signal)
        : mockDiscoveryApi.getPost(id, request.signal));
      return Response.json(detail, { headers });
    }

    const query = listQuery(searchParams, competitions);
    const page = await (competitions
      ? mockDiscoveryApi.listCompetitions(query, request.signal)
      : mockDiscoveryApi.listPosts(query, request.signal));
    return Response.json(page, { headers });
  } catch (error) {
    if (error instanceof URIError) return problem(400, 'INVALID_REQUEST', 'The URL contains an invalid ID.');
    if (error instanceof ApiError) return problem(error.status, error.code, error.message);
    throw error;
  }
}

if (import.meta.main) {
  const port = Number(process.env.MULTITION_FIXTURE_PORT ?? 4000);
  createServer(async (incoming, outgoing) => {
    let result;
    try {
      const request = new Request(new URL(incoming.url, baseUrl), { method: incoming.method, headers: incoming.headers });
      result = await discoveryFixtureResponse(request);
    } catch {
      result = problem(500, 'INTERNAL_ERROR', 'The discovery fixture could not complete the request.');
    }
    outgoing.writeHead(result.status, Object.fromEntries(result.headers));
    outgoing.end(await result.text());
  }).listen(port, '127.0.0.1', () => console.log(`Discovery HTTP fixture at ${baseUrl}:${port}`));
}
