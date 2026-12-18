import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
process.env.EXPO_PUBLIC_API_URL = 'https://api.example.test';
globalThis.__DEV__ = false;
await import('./fixtures/discovery-http.mjs');
registerHooks({ resolve(specifier, context, next) {
  if (['../admin/api', '../admin/mock', '../discovery/mock', '../../lib/api', '../messaging/api', '../messaging/mock', '../profile/api'].includes(specifier)) return next(`${specifier}.ts`, context);
  return next(specifier, context);
} });
const { createApplicationsMock, mockAdmin, mockApplicant } = await import('../src/features/applications/mock.ts');
const { createApplicationsApi } = await import('../src/features/applications/api.ts');
const { createMockDiscoveryApi } = await import('../src/features/discovery/mock.ts');
const signal = new AbortController().signal;
function setup() {
  const store = createApplicationsMock();
  const admin = store.apiFor(mockAdmin);
  const pending = store.posts.find((p) => p.competition.verificationStatus === 'PENDING_VERIFICATION');
  return { store, admin, pending, discovery: createMockDiscoveryApi(store.projectPost, store.posts, store.competitions) };
}
test('admin permission gates queue, detail and mutation', async () => {
  const { store, pending } = setup(); const user = store.apiFor(mockApplicant);
  assert.equal((await user.me(signal)).canModerateCompetitions, false);
  assert.equal((await store.apiFor(mockAdmin).me(signal)).canModerateCompetitions, true);
  for (const call of [() => user.pendingCompetitions(undefined, signal), () => user.competitionReview(pending.competition.id, signal),
    () => user.resolveCompetition(pending.competition.id, { action: 'REJECT', reason: 'Test' })]) await assert.rejects(call, { status: 403 });
});
test('verify/update preserve ID and refresh catalog, posts, applications; replay is idempotent', async () => {
  const { store, admin, pending, discovery } = setup(); const applicant = store.apiFor(mockApplicant);
  const app = await applicant.submit(pending.id, {}, 'verify-test'); const id = pending.competition.id;
  const input = { action: 'VERIFY', changes: { title: 'Tên chính thức 2027', featured: true } };
  assert.equal((await admin.resolveCompetition(id, input)).id, id);
  assert.equal((await discovery.getCompetition(id, signal)).title, input.changes.title);
  assert.equal((await discovery.getPost(pending.id, signal)).competition.title, input.changes.title);
  assert.equal((await applicant.application(app.id, signal)).post.competition.verificationStatus, 'VERIFIED');
  const captain = store.apiFor(pending.captain); const before = await captain.notifications(false, undefined, signal);
  await admin.resolveCompetition(id, input); assert.deepEqual(await captain.notifications(false, undefined, signal), before);
  await assert.rejects(() => admin.resolveCompetition(id, { action: 'REJECT', reason: 'Other' }), { code: 'COMPETITION_REVIEW_RESOLVED' });
  await admin.resolveCompetition(id, { action: 'UPDATE', changes: { title: 'Đã chỉnh lại' } });
  assert.equal((await discovery.getCompetition(id, signal)).title, 'Đã chỉnh lại');
});
test('merge conflict is atomic until explicit confirmation closes conflicting posts and applications', async () => {
  const { store, admin, pending, discovery } = setup(); const target = store.competitions[0]; target.maxTeamSize = 1;
  const sourceId = pending.competition.id; const applicant = store.apiFor(mockApplicant);
  const app = await applicant.submit(pending.id, {}, 'merge-test');
  const input = { action: 'MERGE', canonicalCompetitionId: target.id, closeConflictingTeams: false };
  await assert.rejects(() => admin.resolveCompetition(sourceId, input), { code: 'COMPETITION_MERGE_CONFLICT' });
  assert.equal(pending.status, 'OPEN'); assert.equal(pending.competition.verificationStatus, 'PENDING_VERIFICATION');
  assert.equal((await admin.resolveCompetition(sourceId, { ...input, closeConflictingTeams: true })).mergedIntoCompetitionId, target.id);
  const post = await discovery.getPost(pending.id, signal);
  assert.equal(post.competition.id, sourceId); assert.equal(post.moderationClosedReason, 'COMPETITION_MERGE_CONFLICT');
  assert.equal((await applicant.application(app.id, signal)).closedReason, 'COMPETITION_MERGE_CONFLICT');
});
test('valid merge retains post and application IDs and uses canonical competition', async () => {
  const { store, admin, pending, discovery } = setup();
  const target = store.competitions.find((c) => c.verificationStatus === 'VERIFIED' && !store.posts.some((p) => p.competition.id === c.id && p.captain.id === pending.captain.id));
  target.minTeamSize = 1; target.maxTeamSize = 100;
  const app = await store.apiFor(mockApplicant).submit(pending.id, {}, 'valid-merge');
  await admin.resolveCompetition(pending.competition.id, { action: 'MERGE', canonicalCompetitionId: target.id, closeConflictingTeams: false });
  assert.equal((await discovery.getPost(pending.id, signal)).competition.id, target.id);
  const updated = await store.apiFor(mockApplicant).application(app.id, signal);
  assert.equal(updated.post.id, pending.id); assert.equal(updated.post.competition.id, target.id);
});
test('reject requires a reason, closes applications and leaves readable history', async () => {
  const { store, admin, pending, discovery } = setup(); const applicant = store.apiFor(mockApplicant);
  const app = await applicant.submit(pending.id, {}, 'reject-test');
  await assert.rejects(() => admin.resolveCompetition(pending.competition.id, { action: 'REJECT', reason: '' }), { status: 422 });
  await admin.resolveCompetition(pending.competition.id, { action: 'REJECT', reason: 'Không có nguồn chính thức' });
  assert.equal((await applicant.application(app.id, signal)).closedReason, 'COMPETITION_REJECTED');
  assert.equal((await discovery.getPost(pending.id, signal)).status, 'CLOSED');
  assert.equal((await admin.pendingCompetitions(undefined, signal)).items.length, 0);
  assert.ok((await applicant.notifications(false, undefined, signal)).items.some((n) => n.type === 'APPLICATION_CLOSED'));
});
test('failed publication leaves no proposal and a rejected source can be proposed again', async () => {
  const { store, admin } = setup();
  const captain = store.apiFor(mockApplicant);
  const newTeam = { name: 'Prototype Lab', targetTeamSize: 2, competitionProposal: {
    title: 'Design Sprint', organizerName: 'Student Club', category: 'DESIGN',
    officialUrl: 'https://example.test/design-sprint',
  } };
  const post = {
    role: 'Designer', slotsTotal: 1, description: 'Thiết kế prototype cho cuộc thi.',
    requiredSkills: ['Figma'], commitment: { mode: 'ONLINE', minHoursPerWeek: 4, maxHoursPerWeek: 6 },
    closesAt: new Date(Date.now() + 86_400_000).toISOString(),
  };
  const before = await admin.pendingCompetitions(undefined, signal);
  await assert.rejects(() => captain.publishPost({ newTeam, post: { ...post, slotsTotal: 2 } }, 'no-seats'),
    { code: 'TEAM_CAPACITY_EXCEEDED' });
  assert.deepEqual(await admin.pendingCompetitions(undefined, signal), before);

  const first = await captain.publishPost({ newTeam, post }, 'new-proposal');
  const originalId = first.competition.id;
  await admin.resolveCompetition(originalId, { action: 'REJECT', reason: 'Cần đối chiếu nguồn.' });
  const second = await captain.publishPost({ newTeam, post }, 'corrected-proposal');
  assert.notEqual(second.competition.id, originalId);
  assert.equal(second.competition.verificationStatus, 'PENDING_VERIFICATION');
  assert.equal((await admin.competitionReview(originalId, signal)).verificationStatus, 'REJECTED');
});
test('lost response retries same decision and duplicate URLs return a resource', async () => {
  const { store, admin, pending } = setup(); const id = pending.competition.id;
  await assert.rejects(() => admin.resolveCompetition(id, { action: 'VERIFY', changes: { officialUrl: store.competitions[0].officialUrl } }), { code: 'COMPETITION_ALREADY_EXISTS' });
  store.loseNextResponse(); const input = { action: 'VERIFY' };
  await assert.rejects(() => admin.resolveCompetition(id, input), TypeError);
  assert.equal((await admin.resolveCompetition(id, input)).verificationStatus, 'VERIFIED');
});
test('HTTP serializes endpoint, cursor, encoded IDs, PATCH and bearer refresh', async (t) => {
  const calls = []; let attempt = 0;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, options });
    if (++attempt === 1) return Response.json({ code: 'UNAUTHENTICATED' }, { status: 401 });
    return Response.json({ items: [], nextCursor: null });
  });
  const api = createApplicationsApi((refresh) => refresh ? 'renewed' : 'old');
  await api.pendingCompetitions('cursor+1', signal);
  assert.equal(calls[1].options.headers.get('Authorization'), 'Bearer renewed');
  assert.match(calls[1].url, /\/v1\/admin\/competitions\?cursor=cursor%2B1$/);
  await api.competitionReview('a/b', signal); assert.match(calls[2].url, /\/v1\/admin\/competitions\/a%2Fb$/);
  const input = { action: 'MERGE', canonicalCompetitionId: 'target', closeConflictingTeams: false };
  await api.resolveCompetition('id', input);
  assert.equal(calls[3].options.method, 'PATCH'); assert.deepEqual(JSON.parse(calls[3].options.body), input);
});
test('HTTP permission/conflict errors preserve server code and resource without retry', async (t) => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls++;
    return Response.json({ code: calls === 1 ? 'FORBIDDEN' : 'COMPETITION_REVIEW_RESOLVED', requestId: 'review-request' }, { status: calls === 1 ? 403 : 409 });
  });
  const api = createApplicationsApi(() => 'token');
  await assert.rejects(() => api.pendingCompetitions(undefined, signal), { status: 403, code: 'FORBIDDEN' });
  await assert.rejects(() => api.resolveCompetition('id', { action: 'VERIFY' }), { status: 409, code: 'COMPETITION_REVIEW_RESOLVED', requestId: 'review-request' });
  assert.equal(calls, 2);
});
test('confirmed merge moves valid teams and closes only conflicting ones', async () => {
  const { store, admin, pending } = setup();
  const valid = store.posts.find((p) => p.captain.id !== pending.captain.id);
  const sourceId = pending.competition.id;
  valid.competition = { ...pending.competition };
  const target = store.competitions[0];
  await admin.resolveCompetition(sourceId, { action: 'MERGE', canonicalCompetitionId: target.id, closeConflictingTeams: true });
  assert.equal(pending.status, 'CLOSED'); assert.equal(pending.competition.id, sourceId);
  assert.equal(valid.status, 'OPEN'); assert.equal(valid.competition.id, target.id);
});
