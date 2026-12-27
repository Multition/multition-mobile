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
    if (specifier === '@/lib/vietnam-date') {
      return nextResolve(new URL('../src/lib/vietnam-date.ts', import.meta.url).href, context);
    }
    if (['../admin/api', '../admin/mock', '../discovery/mock', '../../lib/api', '../messaging/api', '../messaging/mock', '../profile/api'].includes(specifier)) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
});
const { createApplicationsApi } = await import('../src/features/applications/api.ts');
const { createApplicationsMock, mockApplicant, mockCaptain } = await import('../src/features/applications/mock.ts');
const { mockRecruitmentPosts } = await import('../src/features/discovery/mock.ts');
const { sendMessageWithConfirmation } = await import('../src/features/messaging/api.ts');
const { ApiError } = await import('../src/lib/api.ts');
const [nova, , spark, studio] = mockRecruitmentPosts;
const signal = new AbortController().signal;

function setup(t) {
  t.mock.method(Date, 'now', () => Date.parse('2026-12-15T00:00:00Z'));
  const store = createApplicationsMock();
  return { store, applicant: store.apiFor(mockApplicant), captain: store.apiFor(mockCaptain) };
}

test('withdrawal permits a fresh submission without duplicating a retry or carrying CV consent', async (t) => {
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
  const viewer = () => store.viewPost(store.projectPost(spark), mockApplicant.id).viewer;
  assert.deepEqual(viewer(), { applicationId: null, applyBlockedReason: null, canReapply: true });
  assert.equal((await applicant.submit(postId, input, key)).id, application.id);
  const fresh = await applicant.submit(postId, {}, randomUUID());
  assert.notEqual(fresh.id, application.id);
  assert.equal(fresh.cvShared, false);
  assert.equal(fresh.status, 'PENDING');
  assert.equal((await applicant.application(application.id, signal)).status, 'WITHDRAWN');
  assert.deepEqual(viewer(), { applicationId: fresh.id, applyBlockedReason: 'APPLICATION_EXISTS' });
  await assert.rejects(applicant.submit(postId, input, randomUUID()), {
    code: 'APPLICATION_EXISTS', resource: { kind: 'APPLICATION', id: fresh.id },
  });
});

test('pending competitions accept applications and rejection while blocking approval', async (t) => {
  const { applicant, captain } = setup(t);
  const application = await applicant.submit(spark.id, {}, randomUUID());
  await assert.rejects(applicant.decide(application.id, 'ACCEPT'), { status: 403 });
  await assert.rejects(captain.decide(application.id, 'ACCEPT'), { code: 'COMPETITION_NOT_VERIFIED' });
  assert.equal((await applicant.application(application.id, signal)).status, 'PENDING');
  assert.equal((await captain.decide(application.id, 'REJECT')).status, 'REJECTED');
  await assert.rejects(applicant.submit(spark.id, {}, randomUUID()), { code: 'APPLICATION_EXISTS' });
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
  closesAt: '2027-02-20T16:59:59.999Z',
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

test('chat request replay, recipient decision and message retry preserve one opening and unread conversation', async (t) => {
  const { store, applicant, captain } = setup(t);
  const opening = { recipientId: mockCaptain.id, recruitmentPostId: nova.id, text: 'Chào đội Nova!' };
  const openingKey = randomUUID();
  store.loseNextResponse();
  await assert.rejects(applicant.sendChatRequest(opening, openingKey), TypeError);
  const request = await applicant.sendChatRequest(opening, openingKey);
  assert((await captain.unreadMessaging(signal)).requestIds.includes(request.id));
  await captain.readChatRequest(request.id);
  assert(!(await captain.unreadMessaging(signal)).requestIds.includes(request.id));
  assert.equal((await captain.chatRequests('RECEIVED', undefined, signal)).items.filter((item) => item.id === request.id).length, 1);
  await assert.rejects(applicant.decideChatRequest(request.id, 'ACCEPT'), { status: 403 });
  await assert.rejects(captain.sendChatRequest({ recipientId: mockApplicant.id, text: 'Chào bạn!' }, randomUUID()), {
    code: 'CHAT_REQUEST_PENDING', resource: { kind: 'CHAT_REQUEST', id: request.id },
  });
  const { conversationId } = await captain.decideChatRequest(request.id, 'ACCEPT');
  assert.equal((await captain.decideChatRequest(request.id, 'ACCEPT')).conversationId, conversationId);
  assert.equal((await applicant.conversation(conversationId, signal)).peer.id, mockCaptain.id);
  assert.deepEqual((await captain.messages(conversationId, undefined, signal)).items.map((message) => message.text), [opening.text]);
  const key = randomUUID();
  const payload = { text: 'Hẹn cả đội tối nay.' };
  const sendMessage = t.mock.fn(applicant.sendMessage);
  store.loseNextResponse();
  const message = await sendMessageWithConfirmation({ sendMessage }, conversationId, payload.text, key, () => true);
  assert.deepEqual(sendMessage.mock.calls.map(({ arguments: args }) => args),
    [[conversationId, payload, key], [conversationId, payload, key]]);
  assert.equal((await captain.messages(conversationId, undefined, signal)).items.filter((item) => item.id === message.id).length, 1);
  assert((await captain.unreadMessaging(signal)).conversationIds.includes(conversationId));
  assert(!(await captain.notifications(true, undefined, signal)).items.some((item) => item.type === 'MESSAGE_RECEIVED'));
  await captain.readConversation(conversationId, message.id);
  assert(!(await captain.unreadMessaging(signal)).conversationIds.includes(conversationId));
});

test('chat retries a transient failure only once while active and respects Retry-After', async (t) => {
  const cases = [
    { cause: new TypeError('Offline'), active: true, calls: 2 },
    { cause: new TypeError('Offline'), active: false, calls: 1 },
    { cause: new ApiError(503, undefined, undefined, undefined, Date.now() + 10_000), active: true, calls: 1 },
    { cause: new ApiError(429), active: true, calls: 1 },
    { cause: new ApiError(404), active: true, calls: 1 },
  ];
  for (const { cause, active, calls } of cases) {
    const sendMessage = t.mock.fn(async () => { throw cause; });
    await assert.rejects(sendMessageWithConfirmation({ sendMessage }, 'conversation', 'Test', randomUUID(),
      () => active), (error) => error === cause);
    assert.equal(sendMessage.mock.callCount(), calls);
  }
});

test('removal clears the inaccessible chat badge and creates a dismissible application notification', async (t) => {
  const { applicant, captain } = setup(t);
  const application = await applicant.submit(nova.id, {}, randomUUID());
  await captain.decide(application.id, 'ACCEPT');
  const team = await applicant.team(nova.team.id, signal);
  const id = team.conversationId;
  await captain.sendMessage(id, { text: 'Lịch họp mới.' }, randomUUID());
  assert((await applicant.unreadMessaging(signal)).conversationIds.includes(id));
  await captain.removeMember(team.team.id, team.membership.id);
  assert(!(await applicant.unreadMessaging(signal)).conversationIds.includes(id));
  const { items } = await applicant.notifications(true, undefined, signal);
  const event = items.find((item) => item.type === 'TEAM_MEMBER_REMOVED');
  assert.deepEqual(event.target, { kind: 'APPLICATION', id: application.id });
  assert((await applicant.application(application.id, signal)).membershipEndedAt);
  await applicant.deleteNotification(event.id);
  assert(!(await applicant.notifications(false, undefined, signal)).items.some((item) => item.id === event.id));
  await assert.rejects(applicant.conversation(id, signal), { status: 404 });
  await assert.rejects(applicant.messages(id, undefined, signal), { status: 404 });
  await assert.rejects(applicant.sendMessage(id, { text: 'Tin nhắn muộn' }, randomUUID()), { status: 404 });
});

test('chat HTTP serializes decisions, retries, unread state and inbox removal', async (t) => {
  const token = 'chat-fixture-token';
  const key = randomUUID();
  const id = 'id/100';
  const input = { recipientId: 'recipient', recruitmentPostId: 'post', text: 'Mở lời' };
  const message = { text: 'Xin chào' };
  const expected = [
    ['GET', '/v1/chat-requests?direction=RECEIVED&cursor=c%2B', undefined, null],
    ['POST', '/v1/chat-requests', input, key],
    ['GET', '/v1/chat-requests/id%2F100', undefined, null],
    ['POST', '/v1/chat-requests/id%2F100/decision', { decision: 'BLOCK' }, null],
    ['PATCH', '/v1/chat-requests/id%2F100/read', undefined, null],
    ['GET', '/v1/conversations', undefined, null],
    ['GET', '/v1/conversations/unread', undefined, null],
    ['GET', '/v1/conversations/id%2F100', undefined, null],
    ['GET', '/v1/conversations/id%2F100/messages?cursor=next', undefined, null],
    ['POST', '/v1/conversations/id%2F100/messages', message, key],
    ['PATCH', '/v1/conversations/id%2F100/read', { messageId: id }, null],
    ['POST', '/v1/conversations/id%2F100/messages', message, key],
    ['GET', '/v1/notifications?unreadOnly=true', undefined, null],
    ['PATCH', '/v1/notifications/id%2F100', { read: true }, null],
    ['DELETE', '/v1/notifications/id%2F100', undefined, null],
  ];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const request = new Request(url, init);
    const target = new URL(request.url);
    const [method, path, body, sentKey] = expected.shift();
    assert.equal(target.pathname + target.search, path);
    assert.equal(request.method, method);
    assert.equal(request.headers.get('Authorization'), `Bearer ${token}`);
    assert.equal(request.headers.get('Idempotency-Key'), sentKey);
    assert.deepEqual(request.body ? await request.json() : undefined, body);
    return Response.json({});
  });
  const api = createApplicationsApi(() => token);
  await api.chatRequests('RECEIVED', 'c+', signal);
  await api.sendChatRequest(input, key);
  await api.chatRequest(id, signal);
  await api.decideChatRequest(id, 'BLOCK');
  await api.readChatRequest(id);
  await api.conversations(undefined, signal);
  await api.unreadMessaging(signal);
  await api.conversation(id, signal);
  await api.messages(id, 'next', signal);
  await api.sendMessage(id, message, key);
  await api.readConversation(id, id);
  await api.sendMessage(id, message, key);
  await api.notifications(true, undefined, signal);
  await api.markRead(id);
  await api.deleteNotification(id);
  assert.equal(expected.length, 0);
});

test('polling fills a multi-page gap to the previous anchor and keeps the older cursor', async () => {
  const { syncHistory } = await import('../src/features/messaging/history.ts');
  const item = (id) => ({ id: String(id), createdAt: new Date(id * 1000).toISOString() });
  const old = { items: [item(3), item(2)], nextCursor: 'older' };
  const steps = [undefined, 'next', 'anchor'];
  const pages = [
    { items: [item(8), item(7)], nextCursor: 'next' },
    { items: [item(6), item(5)], nextCursor: 'anchor' },
    { items: [item(4), item(3)], nextCursor: 'unused' },
  ];
  const history = await syncHistory(async (cursor) => {
    assert.equal(cursor, steps.shift());
    return pages.shift();
  }, old);
  assert.deepEqual(history.items.map((message) => message.id), ['8', '7', '6', '5', '4', '3', '2']);
  assert.equal(history.nextCursor, 'older');
  assert.equal(pages.length, 0);
});

test('onboarding and CV replacement share one typed account state and revoke old application grants', async (t) => {
  t.mock.method(Date, 'now', () => Date.parse('2026-12-15T00:00:00Z'));
  const { apiFor, loseNextResponse } = createApplicationsMock({ newApplicant: true });
  const applicant = apiFor(mockApplicant);
  const captain = apiFor(mockCaptain);
  assert.equal((await applicant.me(signal)).profile, null);
  const profile = { displayName: 'Nguyễn Quốc Trung', school: null, bio: null, desiredRole: null,
    availability: null, goal: null, skills: [], interests: [], evidence: [] };
  await applicant.saveProfile(profile);
  assert.deepEqual((await applicant.me(signal)).profile.data, profile);
  assert.deepEqual((await captain.profile(mockApplicant.id, signal)).data, profile);

  const file = { uri: 'content://test/first', name: 'first.pdf', size: 700, mimeType: 'application/pdf' };
  const key = randomUUID();
  loseNextResponse();
  await assert.rejects(applicant.uploadCv(file, key), TypeError);
  const first = await applicant.uploadCv(file, key);
  assert.equal((await applicant.me(signal)).cv.id, first.id);
  await assert.rejects(applicant.uploadCv({ ...file, size: 5_000_001 }, randomUUID()), { status: 413 });
  assert.equal((await applicant.me(signal)).cv.id, first.id);

  const application = await applicant.submit(nova.id, { cvId: null }, randomUUID());
  await assert.rejects(captain.cvLink(application.id), { status: 404 });
  await applicant.setCvSharing(application.id, first.id);
  assert.equal((await captain.cvLink(application.id)).url, file.uri);
  assert.equal((await applicant.myCvLink()).url, file.uri);
  await applicant.setCvSharing(application.id, null);
  await assert.rejects(captain.cvLink(application.id), { status: 404 });
  await applicant.setCvSharing(application.id, first.id);

  const second = await applicant.uploadCv({ ...file, name: 'new.pdf', uri: 'content://test/second' }, randomUUID());
  await applicant.removeCv(first.id);
  assert.equal((await applicant.me(signal)).cv.id, second.id);
  assert.equal((await captain.application(application.id, signal)).cvShared, false);
  await assert.rejects(applicant.uploadCv(file, key), { code: 'CV_NOT_CURRENT' });
  await assert.rejects(captain.cvLink(application.id), { status: 404 });
  await applicant.setCvSharing(application.id, second.id);
  await captain.decide(application.id, 'REJECT');
  await assert.rejects(captain.cvLink(application.id), { status: 404 });
  await applicant.removeCv(second.id);
  assert.equal((await applicant.me(signal)).cv, null);
  await assert.rejects(applicant.myCvLink(), { status: 404 });
});

test('profile HTTP preserves multipart and idempotency through a token refresh and uses exact CV paths', async (t) => {
  const calls = [];
  const profile = { displayName: 'Trung', school: null, bio: null, desiredRole: null, availability: null,
    goal: null, skills: [], interests: [], evidence: [] };
  const file = new File(['%PDF-1.4\n'], 'trung.pdf', { type: 'application/pdf' });
  const key = randomUUID();
  const initialToken = 'profile-fixture-token';
  let token = initialToken;
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    const request = new Request(input, init);
    const path = new URL(request.url).pathname;
    calls.push([request.method, path]);
    assert.equal(request.headers.get('authorization'), 'Bearer ' + token);
    if (path === '/v1/me/profile') assert.deepEqual(await request.json(), profile);
    if (path === '/v1/me/cv') {
      assert.match(request.headers.get('content-type'), /^multipart\/form-data; boundary=/);
      assert.equal(request.headers.get('idempotency-key'), key);
      const uploaded = (await request.formData()).get('file');
      assert.equal(uploaded.name, 'trung.pdf');
      assert.equal(uploaded.type, 'application/pdf');
      assert.equal(await uploaded.text(), '%PDF-1.4\n');
      if (token === initialToken) return Response.json({ code: 'UNAUTHENTICATED' }, { status: 401 });
    }
    return request.method === 'DELETE' ? new Response(null, { status: 204 }) : Response.json({});
  });
  const api = createApplicationsApi((rejectedToken) => {
    if (rejectedToken) {
      assert.equal(rejectedToken, initialToken);
      token = 'refreshed-profile-token';
    }
    return token;
  });
  await api.me(signal);
  await api.saveProfile(profile);
  await api.profile('id/with-delimiter', signal);
  await api.uploadCv({ name: file.name, uri: 'blob:fixture', size: file.size, file }, key);
  await api.myCvLink();
  await api.removeCv('cv/with-delimiter');
  assert.deepEqual(calls, [['GET', '/v1/me'], ['PUT', '/v1/me/profile'],
    ['GET', '/v1/profiles/id%2Fwith-delimiter'], ['PUT', '/v1/me/cv'], ['PUT', '/v1/me/cv'],
    ['POST', '/v1/me/cv/download-link'], ['DELETE', '/v1/me/cv/cv%2Fwith-delimiter']]);
});

test('native CV upload sends a PDF with its original UTF-8 filename and binary contents', async (t) => {
  const contents = [37, 80, 68, 70, 45, 255, 0, 128, 10];
  const uri = 'content://test/documents/cv';
  const fileName = 'Hồ sơ ứng tuyển.pdf';
  const key = randomUUID();
  const fileSystemFixture = `export class File {
    constructor(uri) {
      if (uri !== ${JSON.stringify(uri)}) throw new Error('Unexpected document URI');
      this.size = ${contents.length};
    }
    async bytes() { return Uint8Array.from(${JSON.stringify(contents)}); }
  }`;
  const uuidFixture = 'import { randomUUID } from "node:crypto"; export const uuid = { v4: randomUUID };';
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === 'expo-file-system') {
        return nextResolve(`data:text/javascript,${encodeURIComponent(fileSystemFixture)}`, context);
      }
      if (specifier === 'expo-modules-core') {
        return nextResolve(`data:text/javascript,${encodeURIComponent(uuidFixture)}`, context);
      }
      return nextResolve(specifier, context);
    },
  });
  t.after(() => hooks.deregister());

  t.mock.method(globalThis, 'fetch', async (input, init) => {
    assert(init.body instanceof Uint8Array);
    const request = new Request(input, init);
    assert.equal(new URL(request.url).pathname, '/v1/me/cv');
    assert.equal(request.method, 'PUT');
    assert.equal(request.headers.get('idempotency-key'), key);
    assert.equal(request.headers.get('authorization'), 'Bearer native-fixture-token');
    const formData = await request.formData();
    const uploaded = formData.get('file');
    assert.equal([...formData.keys()].length, 1);
    assert.equal(uploaded.name, fileName);
    assert.equal(uploaded.type, 'application/pdf');
    assert.deepEqual(Array.from(new Uint8Array(await uploaded.arrayBuffer())), contents);
    return Response.json({ fileName }, { status: 201 });
  });

  const api = createApplicationsApi(() => 'native-fixture-token');
  assert.equal((await api.uploadCv({ uri, name: fileName, size: contents.length }, key)).fileName, fileName);
});

test('registration cap applies to new teams, edits and open posts after a correction', async (t) => {
  const { store, applicant, captain } = setup(t);
  const { mockAdmin } = await import('../src/features/applications/mock.ts');
  const competitionId = nova.competition.id;
  const post = { ...recruitment, closesAt: '2027-02-24T16:59:00.001Z' };
  const invalid = { status: 422, code: 'VALIDATION_FAILED' };
  await assert.rejects(applicant.publishPost({ newTeam: { competitionId, name: 'Test', targetTeamSize: 3 }, post }, randomUUID()), invalid);
  await assert.rejects(captain.editPost(nova.id, { closesAt: post.closesAt }), invalid);
  const application = await applicant.submit(nova.id, {}, randomUUID());
  await store.apiFor(mockAdmin).resolveCompetition(competitionId, {
    action: 'UPDATE', changes: { registrationDeadlineAt: '2026-12-01T04:00:00Z' },
  });
  assert.equal((await applicant.application(application.id, signal)).closedReason, 'POST_EXPIRED');
  await assert.rejects(captain.publishPost({ teamId: nova.team.id, post }, randomUUID()), invalid);
});

test('date-only recruitment input respects Vietnam midnight and the exact official instant', async (t) => {
  setup(t);
  const { parsePost, existingFields } = await import('../src/features/recruitment/form.ts');
  const fields = existingFields(nova);
  const official = '2027-02-23T18:30:00.000Z'; // 01:30, 24 February in Vietnam.
  const parse = (deadline, limit, original) =>
    parsePost({ ...fields, deadline }, 1, { original, registrationDeadline: limit });
  assert.equal(parse('24/02/2027', official).post.closesAt, official);
  assert.equal(parse('23/02/2027', official).post.closesAt, '2027-02-23T16:59:59.999Z');
  assert.ok(parse('25/02/2027', official).errors.deadline);
  assert.ok(parse('25/02/2027', official, nova).errors.deadline);
  assert.equal(parse(fields.deadline, official, nova).post.closesAt, nova.closesAt);
  assert.equal(parse('25/02/2027', null).post.closesAt, '2027-02-25T16:59:59.999Z');
  assert.ok(parse('24/02/2027', new Date(Date.now()).toISOString()).errors.deadline);
});

test('Home preferences reorder only featured results and preserve the full catalog', async (t) => {
  const { store, applicant } = setup(t);
  const { createMockDiscoveryApi } = await import('../src/features/discovery/mock.ts');
  const api = createMockDiscoveryApi(store.projectPost, store.posts, store.competitions, () => store.interests(mockApplicant));
  const before = await api.listCompetitions({ featured: true }, signal);
  const me = await applicant.me(signal);
  await applicant.saveProfile({ ...me.profile.data, interests: ['MARKETING'] });
  const after = await api.listCompetitions({ featured: true }, signal);
  assert.equal(after.items[0].category, 'MARKETING');
  assert.deepEqual(after.items.map((i) => i.id).sort(), before.items.map((i) => i.id).sort());
  assert.equal((await api.listCompetitions({}, signal)).items[0].id, before.items[0].id);
});

test('conversation search continues past empty pages and stops once it finds a result', async () => {
  const { findConversations } = await import('../src/features/messaging/history.ts');
  const api = { conversations: async (cursor) => cursor
    ? { items: [{ team: { name: 'Đội Xanh' } }], nextCursor: 'third' }
    : { items: [{ peer: { displayName: 'An' } }], nextCursor: 'second' } };
  const result = await findConversations(api, 'xanh', undefined, signal);
  assert.equal(result.items[0].team.name, 'Đội Xanh');
  assert.equal(result.nextCursor, 'third');
  await assert.rejects(findConversations(api, 'absent', undefined, signal), /Repeated conversation cursor/);
});

test('monitoring separates chat and notification failures without using IDs as tags', async () => {
  const { createMessagingApi } = await import('../src/features/messaging/api.ts');
  const calls = [];
  const api = createMessagingApi(async (_template, _params, options) => calls.push(options.operation));
  await api.messages('conversation', undefined, signal);
  await api.readChatRequest('request');
  await api.notifications(false, undefined, signal);
  await api.deleteNotification('notification');
  assert.deepEqual(calls, ['messaging', 'messaging', 'notifications', 'notifications']);
});

test('editing after a deadline change keeps local changes without restoring stale fields', async (t) => {
  setup(t);
  const { existingFields, mergePostDraft, parsePost, postChanges } = await import('../src/features/recruitment/form.ts');
  const base = existingFields(nova);
  const current = { ...nova, hasApplications: true, goal: 'New goal', closesAt: '2026-12-20T04:00:00.000Z' };
  const edited = { ...base, description: 'Keep this draft', role: 'Old role', slots: '5' };
  const merged = mergePostDraft(current, base, edited);
  assert.equal(merged.goal, current.goal);
  assert.equal(merged.deadline, '20/12/2026');
  assert.equal(merged.role, current.role);
  assert.equal(merged.slots, String(current.slotsTotal));
  const options = { original: current, locked: true, registrationDeadline: current.closesAt };
  const result = parsePost(merged, 1, options);
  assert.deepEqual(postChanges(result.post, current, true), { description: 'Keep this draft' });
  const invalid = mergePostDraft(current, base, { ...edited, deadline: '22/12/2026' });
  assert.ok(parsePost(invalid, 1, options).errors.deadline);
  assert.equal(invalid.description, edited.description);
});
