import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

process.env.EXPO_PUBLIC_API_URL = 'http://localhost:4000';
globalThis.__DEV__ = true;

// Reuse the Node transport shim from the discovery contract harness.
await import('./fixtures/discovery-http.mjs');
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '../discovery/mock' || specifier === '../../lib/api') {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
});
const { createApplicationsApi } = await import('../src/features/applications/api.ts');
const { createApplicationsMock, mockApplicant, mockCaptain } = await import('../src/features/applications/mock.ts');
const { mockRecruitmentPosts } = await import('../src/features/discovery/mock.ts');
const [nova, , spark, studio] = mockRecruitmentPosts;
const signal = new AbortController().signal;

function setup(t) {
  t.mock.method(Date, 'now', () => Date.parse('2026-12-15T00:00:00Z'));
  const store = createApplicationsMock();
  return { store, applicant: store.apiFor(mockApplicant), captain: store.apiFor(mockCaptain) };
}

test('submit replay keeps one application and a withdrawn application blocks another submission', async (t) => {
  const { store, applicant } = setup(t);
  const me = await applicant.me(signal);
  const postId = spark.id;
  const key = randomUUID();
  const input = { message: 'Mình có thể khảo sát người dùng.', cvId: me.cv.id };
  store.loseNextResponse();
  await assert.rejects(applicant.submit(postId, input, key), TypeError);
  const application = await applicant.submit(postId, input, key);
  assert.equal(application.status, 'PENDING');
  assert.equal(application.cvShared, true);
  assert.equal((await applicant.myApplications(undefined, signal)).items.length, 1);
  await assert.rejects(applicant.submit(postId, {}, key), { code: 'IDEMPOTENCY_KEY_REUSED' });
  assert.equal((await applicant.setCvSharing(application.id, null)).cvShared, false);
  assert.equal((await applicant.withdraw(application.id)).status, 'WITHDRAWN');
  assert.equal((await applicant.withdraw(application.id)).status, 'WITHDRAWN');
  await assert.rejects(applicant.submit(postId, input, randomUUID()), {
    code: 'APPLICATION_EXISTS', resource: { kind: 'APPLICATION', id: application.id },
  });
});

test('pending competitions accept applications and rejection while blocking approval', async (t) => {
  const { applicant, captain } = setup(t);
  const application = await applicant.submit(spark.id, {}, randomUUID());
  await assert.rejects(applicant.decide(application.id, 'ACCEPT'), { status: 403 });
  await assert.rejects(captain.decide(application.id, 'ACCEPT'), { code: 'COMPETITION_NOT_VERIFIED' });
  assert.equal((await applicant.application(application.id, signal)).status, 'PENDING');
  assert.equal((await captain.decide(application.id, 'REJECT')).status, 'REJECTED');
});

test('competing approvals close the losing application and replay keeps one membership', async (t) => {
  const { store, applicant, captain } = setup(t);
  const winner = await applicant.submit(nova.id, {}, randomUUID());
  const otherPost = await applicant.submit(studio.id, {}, randomUUID());
  const { items } = await captain.postApplications(nova.id, undefined, signal);
  const runnerUp = items.find((item) => item.id !== winner.id);
  store.loseNextResponse();
  const [lostResponse, conflict] = await Promise.allSettled([
    captain.decide(winner.id, 'ACCEPT'), captain.decide(runnerUp.id, 'ACCEPT'),
  ]);
  assert(lostResponse.reason instanceof TypeError);
  assert.equal(conflict.reason.code, 'APPLICATION_NOT_PENDING');
  assert.equal((await captain.decide(winner.id, 'ACCEPT')).status, 'ACCEPTED');
  assert.equal((await captain.application(runnerUp.id, signal)).closedReason, 'POST_FILLED');
  assert.equal((await applicant.application(otherPost.id, signal)).closedReason, 'ALREADY_IN_TEAM');
  const team = await applicant.team(nova.team.id, signal);
  assert.equal(team.members.filter((member) => member.user.id === mockApplicant.id).length, 1);
  assert.equal(team.members.length, 4);
  assert.equal((await applicant.messages(team.conversationId, undefined, signal)).items.length, 1);
  await applicant.removeMember(team.team.id, team.membership.id);
  await applicant.removeMember(team.team.id, team.membership.id);
  await assert.rejects(applicant.team(team.team.id, signal), { status: 404 });
  await assert.rejects(applicant.messages(team.conversationId, undefined, signal), { status: 404 });
  assert.equal((await applicant.application(winner.id, signal)).status, 'ACCEPTED');
  assert.equal((await captain.team(team.team.id, signal)).availableToPublish, 1);
  assert.equal(store.projectPost(nova).slotsFilled, 1);
});

test('HTTP transport serializes MVP submissions, decisions, cursor, conflicts and empty DELETE responses', async (t) => {
  const token = 'applications-fixture-token';
  const key = randomUUID();
  const body = { message: 'Sẵn sàng & chủ động', cvId: null };
  const expected = [
    ['POST', '/v1/recruitment-posts/post%2Fid/applications', body, key, 201],
    ['POST', '/v1/recruitment-posts/post%2Fid/applications', body, key, 200],
    ['GET', '/v1/me/applications?cursor=c%2B%26', undefined, null, 200],
    ['POST', '/v1/applications/app%2Fid/decision', { decision: 'ACCEPT' }, null, 409],
    ['DELETE', '/v1/teams/team%2Fid/members/membership%2Fid', undefined, null, 204],
  ];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const request = new Request(url, init);
    const target = new URL(request.url);
    const [method, path, payload, suppliedKey, status] = expected.shift();
    assert.equal(request.method, method);
    assert.equal(target.pathname + target.search, path);
    assert.equal(request.headers.get('Authorization'), `Bearer ${token}`);
    assert.equal(request.headers.get('Idempotency-Key'), suppliedKey);
    assert.equal(request.headers.get('Content-Type'), payload ? 'application/json' : null);
    assert.deepEqual(request.body ? await request.json() : undefined, payload);
    if (status === 204) return new Response(null, { status });
    if (status === 409) return Response.json({ code: 'APPLICATION_NOT_PENDING', requestId: 'test',
      resource: { kind: 'APPLICATION', id: 'app/id' } }, { status });
    return Response.json({ id: 'app/id' }, { status });
  });
  const api = createApplicationsApi(() => token);
  assert.equal((await api.submit('post/id', body, key)).id, 'app/id');
  assert.equal((await api.submit('post/id', body, key)).id, 'app/id');
  await api.myApplications('c+&', signal);
  await assert.rejects(api.decide('app/id', 'ACCEPT'), {
    status: 409, code: 'APPLICATION_NOT_PENDING', requestId: 'test', resource: { kind: 'APPLICATION', id: 'app/id' },
  });
  assert.equal(await api.removeMember('team/id', 'membership/id'), undefined);
  assert.equal(expected.length, 0);
});

test('expired access token refreshes once and preserves the submission request', async (t) => {
  const keys = [];
  const refreshes = [];
  const key = randomUUID();
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const request = new Request(url, init);
    keys.push(request.headers.get('Idempotency-Key'));
    assert.deepEqual(await request.json(), { message: 'Gửi lại cùng lời nhắn' });
    if (keys.length === 1) {
      assert.equal(request.headers.get('Authorization'), 'Bearer expired');
      return Response.json({ code: 'UNAUTHENTICATED' }, { status: 401 });
    }
    assert.equal(request.headers.get('Authorization'), 'Bearer renewed');
    return Response.json({ id: 'saved' }, { status: 201 });
  });
  const api = createApplicationsApi((rejectedToken) => {
    refreshes.push(rejectedToken);
    return rejectedToken ? 'renewed' : 'expired';
  });
  assert.equal((await api.submit('post', { message: 'Gửi lại cùng lời nhắn' }, key)).id, 'saved');
  assert.deepEqual(keys, [key, key]);
  assert.deepEqual(refreshes, [undefined, 'expired']);
});
