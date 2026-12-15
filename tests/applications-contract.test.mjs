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

const recruitment = {
  role: 'Mobile Developer', slotsTotal: 1, description: 'Triển khai luồng đăng tuyển.',
  requiredSkills: ['React Native'], commitment: { mode: 'ONLINE', minHoursPerWeek: 4, maxHoursPerWeek: 6 },
  closesAt: '2027-03-01T16:59:59.999Z',
};

test('publication replays after a lost response and shares a pending proposal across teams', async (t) => {
  const { store, applicant, captain } = setup(t);
  const proposal = { title: 'Sprint', organizerName: 'CLB', category: 'DESIGN',
    officialUrl: 'https://example.org/sprint?year=2027#rules' };
  const input = { newTeam: { name: 'Đội A', targetTeamSize: 3, competitionProposal: proposal }, post: recruitment };
  const key = randomUUID();
  store.loseNextResponse();
  await assert.rejects(captain.publishPost(input, key), TypeError);
  const first = await captain.publishPost(input, key);
  const second = await applicant.publishPost({
    ...input, newTeam: { ...input.newTeam, name: 'Đội B', competitionProposal: {
      ...proposal, title: 'Tên khác', officialUrl: 'https://EXAMPLE.org:443/sprint?year=2027',
    } },
  }, randomUUID());
  assert.equal(first.competition.verificationStatus, 'PENDING_VERIFICATION');
  assert.equal(first.competition.id, second.competition.id);
  assert.equal(second.competition.title, proposal.title);
  assert.equal(store.posts.filter((post) => post.team.id === first.team.id).length, 1);
  const { createMockDiscoveryApi } = await import('../src/features/discovery/mock.ts');
  const discovery = createMockDiscoveryApi(store.projectPost, store.posts);
  assert.equal((await discovery.listPosts({ q: 'Sprint' }, signal)).items[0].competition.id, first.competition.id);
  assert.equal((await discovery.listCompetitions({ q: 'Sprint' }, signal)).items.length, 0);
  await assert.rejects(captain.publishPost({
    ...input, newTeam: { ...input.newTeam, competitionProposal: {
      ...proposal, officialUrl: 'https://example.org/competitions/campus-design-challenge#links',
    } },
  }, randomUUID()), { code: 'COMPETITION_ALREADY_EXISTS', resource: { kind: 'COMPETITION', id: nova.competition.id } });
});

test('closing releases seats and closes pending applications while enforcing captain and edit locks', async (t) => {
  const { captain, applicant } = setup(t);
  const teamId = nova.team.id;
  await assert.rejects(applicant.closePost(nova.id), { code: 'FORBIDDEN' });
  await assert.rejects(captain.editPost(nova.id, { role: 'Developer' }), { code: 'POST_FIELDS_LOCKED' });
  const application = await applicant.submit(nova.id, {}, randomUUID());
  await assert.rejects(captain.publishPost({ teamId, post: recruitment }, randomUUID()), { code: 'TEAM_CAPACITY_EXCEEDED' });
  assert.equal((await captain.editPost(nova.id, { goal: 'Gửi sản phẩm dự thi' })).goal, 'Gửi sản phẩm dự thi');
  assert.equal((await captain.closePost(nova.id)).status, 'CLOSED');
  assert.equal((await captain.closePost(nova.id)).status, 'CLOSED');
  assert.equal((await applicant.application(application.id, signal)).closedReason, 'POST_CLOSED');
  const [created, conflict] = await Promise.allSettled([
    captain.publishPost({ teamId, post: recruitment }, randomUUID()),
    captain.publishPost({ teamId, post: recruitment }, randomUUID()),
  ]);
  assert.equal(created.value.team.id, teamId);
  assert.equal(created.value.competition.id, nova.competition.id);
  assert.equal(conflict.reason.code, 'TEAM_CAPACITY_EXCEEDED');
  assert.equal((await captain.team(teamId, signal)).availableToPublish, 0);
});

test('HTTP recruitment writes send MVP methods, captain scope and the publication retry key', async (t) => {
  const key = randomUUID();
  const create = { teamId: 'team/id', post: recruitment };
  const edit = { goal: 'Nộp đúng hạn' };
  const expected = [
    ['GET', '/v1/me/teams?cursor=a%2B&role=CAPTAIN', undefined, null],
    ['POST', '/v1/recruitment-posts', create, key, 409],
    ['PATCH', '/v1/recruitment-posts/post%2Fid', edit, null],
    ['POST', '/v1/recruitment-posts/post%2Fid/close', undefined, null],
  ];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const request = new Request(url, init);
    const [method, path, body, expectedKey, status = 200] = expected.shift();
    assert.equal(request.method, method);
    assert.equal(request.url.replace('http://localhost:4000', ''), path);
    assert.equal(request.headers.get('Authorization'), 'Bearer test-session');
    assert.equal(request.headers.get('Idempotency-Key'), expectedKey);
    assert.deepEqual(request.body ? await request.json() : undefined, body);
    if (status === 409) return Response.json({ code: 'TEAM_CAPACITY_EXCEEDED', requestId: 'recruitment-fixture' }, { status });
    return Response.json({ id: 'post/id' }, { status });
  });
  const api = createApplicationsApi(() => 'test-session');
  await api.myTeams('a+', signal, 'CAPTAIN');
  await assert.rejects(api.publishPost(create, key), { status: 409, code: 'TEAM_CAPACITY_EXCEEDED', requestId: 'recruitment-fixture' });
  await api.editPost('post/id', edit);
  await api.closePost('post/id');
  assert.equal(expected.length, 0);
});
