import assert from 'node:assert/strict';
import { test } from 'node:test';

const baseUrl = 'http://localhost:4000';
process.env.EXPO_PUBLIC_API_URL = baseUrl;
globalThis.__DEV__ = true;
const { discoveryFixtureResponse, fixtureToken, mockDiscoveryApi } = await import('./fixtures/discovery-http.mjs');
const { createDiscoveryApi } = await import('../src/features/discovery/api.ts');

const campusId = 'a3567507-5d77-4dcb-8aa9-d41ed8f72b90';
const novaId = '53cc7940-b7d0-4dc4-ae2d-d4bf1868c20b';
const signal = new AbortController().signal;
const demoDate = Date.parse('2026-12-14T00:00:00Z');

test('mock list and detail use the corresponding MVP DTOs and the same IDs', async (t) => {
  t.mock.method(Date, 'now', () => demoDate);
  const [catalog, home, detail, posts, post] = await Promise.all([
    mockDiscoveryApi.listCompetitions({}, signal),
    mockDiscoveryApi.listCompetitions({ featured: true, category: 'DESIGN' }, signal),
    mockDiscoveryApi.getCompetition(campusId, signal),
    mockDiscoveryApi.listPosts({ competitionId: campusId }, signal),
    mockDiscoveryApi.getPost(novaId, signal),
  ]);

  const sourceUrls = await Promise.all(catalog.items.map(({ id }) => mockDiscoveryApi.getCompetition(id, signal)));
  const urls = sourceUrls.map(({ officialUrl }) => new URL(officialUrl));
  assert(urls.every((url) => url.protocol === 'https:'));
  assert.equal(new Set(urls.map((url) => url.href)).size, urls.length);
  assert(Object.hasOwn(detail, 'description') && Object.hasOwn(detail, 'officialUrl'));
  assert.deepEqual(home.items.map(({ id }) => id), [campusId]);
  for (const field of ['description', 'officialUrl', 'minTeamSize', 'maxTeamSize']) {
    assert.equal(Object.hasOwn(home.items[0], field), false);
  }
  assert.equal(home.items[0].id, detail.id);
  assert.equal(posts.items.length, 2);
  assert(posts.items.every((item) => item.competition.id === detail.id && item.status === 'OPEN'));
  assert.equal(new Set(posts.items.map((item) => item.captain.id)).size, posts.items.length);
  assert.deepEqual(post.viewer, { applicationId: null, applyBlockedReason: null });
  const expectedPost = { ...post };
  delete expectedPost.viewer;
  assert.deepEqual(posts.items.find(({ id }) => id === novaId), expectedPost);
});

test('catalog, recruitment search, and cursor follow the discovery visibility rules', async (t) => {
  t.mock.method(Date, 'now', () => demoDate);
  const [first, pending, empty, byOrganizer] = await Promise.all([
    mockDiscoveryApi.listCompetitions({ featured: true, limit: 1 }, signal),
    mockDiscoveryApi.listPosts({ q: '  DOI MOI sang tao  ' }, signal),
    mockDiscoveryApi.listCompetitions({ q: 'đổi mới sáng tạo' }, signal),
    mockDiscoveryApi.listCompetitions({ q: 'sinh vien marketing' }, signal),
  ]);

  const pendingId = pending.items[0].competition.id;
  assert.equal(pending.items[0].competition.verificationStatus, 'PENDING_VERIFICATION');
  assert.deepEqual(empty, { items: [], nextCursor: null });
  assert.equal(byOrganizer.items[0].title, 'Brand Strategy Cup');
  assert.ok(first.nextCursor);
  const firstId = first.items[0].id;
  const cursor = first.nextCursor;
  const [second] = await Promise.all([
    mockDiscoveryApi.listCompetitions({ featured: true, limit: 1, cursor }, signal),
    assert.rejects(mockDiscoveryApi.listCompetitions({ featured: true, limit: 2, cursor }, signal),
      { status: 400, code: 'INVALID_CURSOR' }),
    assert.rejects(mockDiscoveryApi.listCompetitions({ featured: true, limit: 1, q: 'Campus', cursor }, signal),
      { status: 400, code: 'INVALID_CURSOR' }),
    assert.rejects(mockDiscoveryApi.listPosts({ limit: 1, cursor }, signal),
      { status: 400, code: 'INVALID_CURSOR' }),
    assert.rejects(mockDiscoveryApi.getCompetition(pendingId, signal), { status: 404, code: 'NOT_FOUND' }),
    assert.rejects(mockDiscoveryApi.listPosts({ competitionId: pendingId }, signal), { status: 404, code: 'NOT_FOUND' }),
    assert.rejects(mockDiscoveryApi.getPost('invalid-id', signal), { status: 400, code: 'INVALID_REQUEST' }),
    assert.rejects(mockDiscoveryApi.listPosts({ limit: 51 }, signal), { status: 422, code: 'VALIDATION_FAILED' }),
  ]);
  assert.notEqual(second.items[0].id, firstId);
});

test('an expired post leaves discovery but detail remains readable', async (t) => {
  t.mock.method(Date, 'now', () => Date.parse('2027-02-15T16:59:00Z'));
  const [page, detail] = await Promise.all([
    mockDiscoveryApi.listPosts({ competitionId: campusId }, signal),
    mockDiscoveryApi.getPost(novaId, signal),
  ]);
  assert.deepEqual(page, { items: [], nextCursor: null });
  assert.equal(detail.status, 'EXPIRED');
  assert.equal(detail.slotsRemaining, 0);
  assert.equal(detail.viewer.applyBlockedReason, 'POST_NOT_OPEN');
});

test('HTTP client and fixture agree on the four MVP GET URLs and encode query parameters', async (t) => {
  t.mock.method(Date, 'now', () => demoDate);
  const query = 'thiết kế & code';
  const [home, empty, detail, posts, search, post] = await Promise.all([
    mockDiscoveryApi.listCompetitions({ featured: true, category: 'DESIGN' }, signal),
    mockDiscoveryApi.listCompetitions({ q: query }, signal),
    mockDiscoveryApi.getCompetition(campusId, signal),
    mockDiscoveryApi.listPosts({ competitionId: campusId, limit: 1 }, signal),
    mockDiscoveryApi.listPosts({ q: 'React Native' }, signal),
    mockDiscoveryApi.getPost(novaId, signal),
  ]);
  assert.ok(posts.nextCursor);
  const cursor = posts.nextCursor;
  const nextPage = await mockDiscoveryApi.listPosts({ competitionId: campusId, limit: 1, cursor }, signal);
  const responses = new Map([
    ['/v1/competitions?featured=true&category=DESIGN', home],
    ['/v1/competitions?q=thi%E1%BA%BFt+k%E1%BA%BF+%26+code', empty],
    [`/v1/competitions/${campusId}`, detail],
    [`/v1/recruitment-posts?competitionId=${campusId}&limit=1`, posts],
    [`/v1/recruitment-posts?competitionId=${campusId}&limit=1&cursor=${encodeURIComponent(cursor)}`, nextPage],
    ['/v1/recruitment-posts?q=React+Native', search],
    [`/v1/recruitment-posts/${novaId}`, post],
  ]);
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const request = new Request(url, init);
    const target = new URL(request.url);
    assert.equal(target.origin, baseUrl);
    assert.equal(request.method, 'GET');
    const path = target.pathname + target.search;
    requests.push(path);
    assert(responses.has(path), `Unexpected discovery route ${path}`);
    const response = await discoveryFixtureResponse(request);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    return response;
  });

  const api = createDiscoveryApi(() => fixtureToken);
  assert.deepEqual(await api.listCompetitions({ featured: true, category: 'DESIGN' }, signal), home);
  assert.deepEqual(await api.listCompetitions({ q: query }, signal), empty);
  assert.deepEqual(await api.getCompetition(campusId, signal), detail);
  assert.deepEqual(await api.listPosts({ competitionId: campusId, limit: 1 }, signal), posts);
  assert.deepEqual(await api.listPosts({ competitionId: campusId, limit: 1, cursor }, signal), nextPage);
  assert.deepEqual(await api.listPosts({ q: 'React Native' }, signal), search);
  assert.deepEqual(await api.getPost(novaId, signal), post);
  await assert.rejects(createDiscoveryApi().getPost(novaId, signal), (error) =>
    error.status === 401 && error.code === 'UNAUTHENTICATED' && typeof error.requestId === 'string');

  assert.deepEqual(requests, [...responses.keys(), `/v1/recruitment-posts/${novaId}`]);
});

test('retries a discovery request once after its access token is replaced', async (t) => {
  const seen = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const request = new Request(url, init);
    seen.push(request.headers.get('Authorization'));
    return discoveryFixtureResponse(request);
  });

  const api = createDiscoveryApi((rejectedToken) => rejectedToken === 'expired' ? fixtureToken : 'expired');
  assert.equal((await api.getCompetition(campusId, signal)).id, campusId);
  assert.deepEqual(seen, ['Bearer expired', `Bearer ${fixtureToken}`]);
});

test('HTTP fixture responds with complete Problem Details for authentication and bad routes', async () => {
  const bearer = { Authorization: `Bearer ${fixtureToken}` };
  const cases = [
    ['/v1/competitions', {}, 401, 'UNAUTHENTICATED'],
    ['/competitions', bearer, 404, 'NOT_FOUND'],
    ['/v1/competitions/invalid-id', bearer, 400, 'INVALID_REQUEST'],
    ['/v1/recruitment-posts?competitionId=d08a5072-128a-4668-b940-bb6401d3e548', bearer, 404, 'NOT_FOUND'],
    ['/v1/recruitment-posts?limit=51', bearer, 422, 'VALIDATION_FAILED'],
  ];

  await Promise.all(cases.map(async ([path, headers, status, code]) => {
    const response = await discoveryFixtureResponse(new Request(baseUrl + path, { headers }));
    assert.equal(response.status, status);
    assert.equal(response.headers.get('Content-Type'), 'application/problem+json');
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    if (status === 401) assert.equal(response.headers.get('WWW-Authenticate'), 'Bearer');
    const problem = await response.json();
    assert.equal(problem.status, status);
    assert.equal(problem.code, code);
    for (const field of ['type', 'title', 'detail', 'requestId']) assert.ok(problem[field]);
    assert.ok(URL.canParse(problem.type));
  }));
});
