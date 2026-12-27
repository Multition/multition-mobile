import { createAdminMock } from '../admin/mock';
import { mockCompetitions, mockRecruitmentPosts, reference } from '../discovery/mock';
import type { Competition } from '../discovery/api';
import { ApiError } from '../../lib/api';

import { createMessagingMock } from '../messaging/mock';
import { MAX_CV_BYTES } from '../profile/api';

import type {
  Application, ApplicationsApi, ManagedPost, Me, Membership, Post, PostDetail, Profile, SubmitInput, Team, User,
} from './api';

export const mockApplicant: User = {
  id: '29c54fce-0e3a-4e95-8d93-a53ede447164', displayName: 'Nguyễn An', avatarUrl: null,
};
export const mockAdmin: User = { id: 'e08a5072-128a-4668-b940-bb6401d3e548', displayName: 'Admin demo', avatarUrl: null };
export const mockCaptain = mockRecruitmentPosts[0].captain;

const seedTime = '2026-12-14T02:00:00Z';
const cv: NonNullable<Me['cv']> = {
  id: '32d08817-a32e-46ac-9ac6-90a8cc2472e4', fileName: 'Nguyen-An-CV-mau.pdf',
  sizeBytes: 125_000, uploadedAt: seedTime,
};

function page<T>(items: T[], cursor?: string) {
  const start = cursor === undefined ? 0 : Number(cursor);
  if (!Number.isSafeInteger(start) || start < 0) throw new ApiError(400, 'INVALID_CURSOR');
  const end = start + 20;
  return { items: items.slice(start, end), nextCursor: end < items.length ? String(end) : null };
}

function notFound(): never { throw new ApiError(404, 'NOT_FOUND'); }
function forbidden(): never { throw new ApiError(403, 'FORBIDDEN'); }
function conflict(code: NonNullable<ApiError['code']>): never { throw new ApiError(409, code); }

export function createApplicationsMock({ newApplicant = false } = {}) {
  const posts = mockRecruitmentPosts.map((post) => ({ ...post }));
  const competitions: Competition[] = mockCompetitions.map((c) => ({ ...c }));
  for (const post of posts) {
    if (!competitions.some((c) => c.id === post.competition.id)) competitions.push({
      ...post.competition, featured: false, description: '', registrationDeadlineAt: null,
      locationLabel: null, mode: null, minTeamSize: null, maxTeamSize: null,
      organizerName: 'CLB Sinh viên', officialUrl: `https://example.org/proposals/${post.competition.id}`,
    });
  }
  const publications = new Map<string, { payload: string; postId: string }>();
  let sequence = 0;
  let loseResponse = false;
  const id = () => `f08a5072-128a-4668-b940-${String(++sequence).padStart(12, '0')}`;
  const members = new Map<string, Membership[]>();
  const conversations = new Map<string, string>();
  const removed = new Map<string, { teamId: string; userId: string }>();
  const applications: Application[] = [];
  const applicationByMembership = new Map<string, Application>();
  const profiles = new Map<string, Profile>();
  const cvs = new Map<string, NonNullable<Me['cv']>>(newApplicant ? [] : [[mockApplicant.id, cv]]);
  const cvFiles = new Map<string, string>();
  const uploads = new Map<string, { fingerprint: string; cvId: string }>();
  const hasProfile = (user: User) => !newApplicant || user.id !== mockApplicant.id || profiles.has(user.id);

  function revokeCv(userId: string, cvId: string) {
    const uri = cvFiles.get(cvId);
    if (uri?.startsWith('blob:')) URL.revokeObjectURL?.(uri);
    cvFiles.delete(cvId);
    for (const application of applications) {
      if (application.applicant.id === userId) application.cvShared = false;
    }
  }

  function cvLinkFor(userId: string) {
    const current = cvs.get(userId) ?? notFound();
    return {
      url: cvFiles.get(current.id) ?? 'mock://sample-cv',
      expiresAt: new Date(Date.now() + 120_000).toISOString(),
    };
  }

  const submitted = new Map<string, { input: SubmitInput; applicationId: string }>();

  for (const post of posts) {
    conversations.set(post.team.id, id());
    members.set(post.team.id, [
      { id: id(), user: post.captain, role: 'CAPTAIN', recruitedRole: null, joinedAt: post.createdAt },
      ...Array.from({ length: post.confirmedMemberCount - 1 }, (_, index): Membership => ({
        id: id(),
        user: { id: id(), displayName: ['Thanh Vy', 'Tuấn Minh'][index] ?? 'Thành viên demo', avatarUrl: null },
        role: 'MEMBER',
        recruitedRole: ['Nội dung', 'Developer'][index] ?? null,
        joinedAt: post.createdAt,
      })),
    ]);
  }

  const demoPeer: User = { id: id(), displayName: 'Kim Hoàng', avatarUrl: null };
  const messaging = createMessagingMock(id, () => [...conversations].map(([teamId, conversationId]) => {
    const post = posts.find((item) => item.team.id === teamId) ?? notFound();
    return { ...post.team, conversationId, captain: post.captain, createdAt: post.createdAt,
      members: (members.get(teamId) ?? []).map(({ user }) => user) };
  }), () => [mockApplicant, demoPeer, ...posts.map(({ captain }) => captain)]);
  messaging.createRequest(demoPeer, mockApplicant, 'Chào bạn! Mình muốn trao đổi thêm về cuộc thi.');

  function addApplication(post: Post, applicant: User, input: SubmitInput, createdAt: string) {
    const { id: postId, role, team, competition } = post;
    const application: Application = {
      id: id(), post: { id: postId, role, team, competition }, applicant,
      message: input.message?.trim() || null, status: 'PENDING', closedReason: null,
      cvShared: !!input.cvId, canDownloadCv: false, createdAt, resolvedAt: null, membershipEndedAt: null,
    };
    applications.unshift(application);
    messaging.notify(post.captain.id, 'APPLICATION_SUBMITTED', { kind: 'APPLICATION', id: application.id }, applicant);
    return application;
  }

  const examples = [
    { index: 0, name: 'Lê Mai Anh', message: 'Mình có thể phụ trách nghiên cứu và dựng prototype.' },
    { index: 0, name: 'Phạm Gia Huy', message: 'Mình có kinh nghiệm làm prototype và kiểm thử với người dùng.' },
    { index: 2, name: 'Võ Khánh Linh', message: 'Mình muốn tham gia khảo sát nhu cầu sinh viên.' },
  ];
  for (const example of examples) {
    addApplication(posts[example.index], { id: id(), displayName: example.name, avatarUrl: null },
      { message: example.message }, seedTime);
  }

  function membership(teamId: string, userId: string) {
    return members.get(teamId)?.find((member) => member.user.id === userId);
  }

  function inCompetition(competitionId: string, userId: string) {
    return posts.some((post) => post.competition.id === competitionId && membership(post.team.id, userId));
  }

  function findPost(postId: string) {
    return posts.find((post) => post.id === postId) ?? notFound();
  }

  function update(application: Application, status: Application['status'], closedReason: Application['closedReason'] = null) {
    application.status = status;
    application.closedReason = closedReason;
    application.resolvedAt = new Date().toISOString();
    const post = findPost(application.post.id);
    const withdrawn = status === 'WITHDRAWN';
    if (status !== 'PENDING') messaging.notify(withdrawn ? post.captain.id : application.applicant.id,
      `APPLICATION_${status}`, { kind: 'APPLICATION', id: application.id },
      withdrawn ? application.applicant : status === 'CLOSED' ? null : post.captain);
  }

  function projectPost(post: Post): Post {
    const accepted = applications.filter((app) => app.post.id === post.id && app.status === 'ACCEPTED').length;
    const slotsFilled = post.slotsFilled + accepted;
    const status = post.status !== 'OPEN' ? post.status
      : slotsFilled >= post.slotsTotal ? 'FILLED'
      : Date.parse(post.closesAt) <= Date.now() ? 'EXPIRED' : 'OPEN';
    if (status === 'EXPIRED') {
      for (const application of applications) {
        if (application.post.id === post.id && application.status === 'PENDING') {
          update(application, 'CLOSED', 'POST_EXPIRED');
          application.resolvedAt = post.closesAt;
        }
      }
    }
    return { ...post, status, slotsFilled, slotsRemaining: status === 'OPEN' ? post.slotsTotal - slotsFilled : 0,
      confirmedMemberCount: members.get(post.team.id)?.length ?? 0 };
  }

  function blockingApplication(postId: string, userId: string) {
    return applications.find((item) => item.post.id === postId && item.applicant.id === userId &&
      item.status !== 'WITHDRAWN' && !item.membershipEndedAt && item.closedReason !== 'ALREADY_IN_TEAM');
  }

  function viewPost(post: PostDetail, userId: string): PostDetail {
    const application = blockingApplication(post.id, userId);
    const applyBlockedReason = application ? 'APPLICATION_EXISTS'
      : inCompetition(post.competition.id, userId) ? 'ALREADY_IN_TEAM'
      : post.status !== 'OPEN' || post.slotsRemaining < 1 ? 'POST_NOT_OPEN' : null;
    const canReapply = !applyBlockedReason && applications.some((item) =>
      item.post.id === post.id && item.applicant.id === userId && item.status === 'WITHDRAWN');
    return { ...post, viewer: { applicationId: application?.id ?? null, applyBlockedReason,
      ...(canReapply && { canReapply }) } };
  }

  function managed(post: Post): ManagedPost {
    const current = projectPost(post);
    const received = applications.filter((app) => app.post.id === post.id);
    return { ...current, hasApplications: received.length > 0,
      pendingApplicationCount: received.filter((app) => app.status === 'PENDING').length };
  }

  function sourceKey(url: string) {
    const source = new URL(url);
    if (source.protocol !== 'https:' || source.username || source.password) throw new ApiError(422, 'VALIDATION_FAILED');
    source.hash = '';
    if (source.hostname.endsWith('.')) source.hostname = source.hostname.slice(0, -1);
    return source.href;
  }

  function applicationById(applicationId: string, userId: string) {
    const application = applications.find((item) => item.id === applicationId);
    if (!application) return notFound();
    const post = findPost(application.post.id);
    if (application.applicant.id !== userId && membership(post.team.id, userId)?.role !== 'CAPTAIN') return notFound();
    projectPost(post);
    return application;
  }

  function visible(application: Application, userId: string): Application {
    return { ...application, post: { ...application.post, competition: findPost(application.post.id).competition }, canDownloadCv: application.cvShared &&
      (application.applicant.id === userId || application.status === 'PENDING') };
  }

  function teamFor(teamId: string, userId: string): Team {
    const roster = members.get(teamId) ?? notFound();
    const current = membership(teamId, userId) ?? notFound();
    const teamPosts = posts.filter((item) => item.team.id === teamId);
    const post = teamPosts[0] ?? notFound();
    const reserved = teamPosts.reduce((sum, item) => sum + projectPost(item).slotsRemaining, 0);
    return {
      team: { ...post.team, competition: post.competition, targetTeamSize: post.targetTeamSize,
        confirmedMemberCount: roster.length },
      membership: current,
      conversationId: conversations.get(teamId) ?? notFound(),
      members: [...roster],
      openReservedSeats: reserved,
      availableToPublish: post.targetTeamSize - roster.length - reserved,
    };
  }

  function interests(user: User): Profile['data']['interests'] {
    return profiles.get(user.id)?.data.interests ?? ['DESIGN'];
  }

  function checkDeadline(closesAt: string, deadline?: string | null) {
    if (Date.parse(closesAt) <= Date.now() || (deadline && Date.parse(closesAt) > Date.parse(deadline))) {
      throw new ApiError(422, 'VALIDATION_FAILED');
    }
  }

  function allFor(user: User): ApplicationsApi {
    const userId = user.id;
    const own = (item: Application) => item.applicant.id === userId;
    const shared = (item: Application) => visible(item, userId);
    const profile = (person: User): Profile => profiles.get(person.id) ?? ({
      userId: person.id, avatarUrl: person.avatarUrl, updatedAt: seedTime,
      data: { displayName: person.displayName, school: null, desiredRole: null, availability: null, goal: null,
        bio: 'Hồ sơ ứng viên mẫu dùng để xem đơn trong Multition.', skills: ['Figma', 'Làm việc nhóm'],
        interests: interests(person), evidence: [] },
    });

    return {
      ...messaging.apiFor(user),
      ...adminFor(userId === mockAdmin.id),
      async me() {
        return { userId, profile: hasProfile(user) ? profile(user) : null, cv: cvs.get(userId) ?? null,
          canModerateCompetitions: userId === mockAdmin.id };
      },
      async profile(personId) {
        const saved = profiles.get(personId);
        if (saved) return saved;
        if (newApplicant && personId === mockApplicant.id) return notFound();
        const person = [user, demoPeer, ...posts.map(({ captain }) => captain),
          ...applications.map(({ applicant }) => applicant),
          ...[...members.values()].flatMap((roster) => roster.map(({ user }) => user))].find(({ id }) => id === personId);
        return profile(person ?? notFound());
      },
      async saveProfile(data) {
        if (!data.displayName.trim()) throw new ApiError(422, 'VALIDATION_FAILED');
        const saved = { userId, avatarUrl: user.avatarUrl, updatedAt: new Date().toISOString(), data };
        profiles.set(userId, saved);
        return saved;
      },
      async uploadCv(file, key) {
        if (!hasProfile(user)) throw new ApiError(403, 'PROFILE_REQUIRED');
        const sizeBytes = file.size ?? file.file?.size ?? 125_000;
        if (sizeBytes > MAX_CV_BYTES) throw new ApiError(413, 'PAYLOAD_TOO_LARGE');
        if (!file.name.toLowerCase().endsWith('.pdf') || sizeBytes <= 0 ||
          (file.mimeType && !['application/pdf', 'application/octet-stream'].includes(file.mimeType))) {
          throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE');
        }
        const requestKey = `${userId}:${key}`;
        const fingerprint = JSON.stringify([file.name, file.uri, sizeBytes, file.lastModified]);
        const previous = uploads.get(requestKey);
        const current = cvs.get(userId);
        if (previous) {
          if (previous.fingerprint !== fingerprint) return conflict('IDEMPOTENCY_KEY_REUSED');
          if (!current || previous.cvId !== current.id) return conflict('CV_NOT_CURRENT');
          return current;
        }
        const saved = { id: id(), fileName: file.name, sizeBytes, uploadedAt: new Date().toISOString() };
        if (current) revokeCv(userId, current.id);
        cvs.set(userId, saved);
        cvFiles.set(saved.id, file.uri);
        uploads.set(requestKey, { fingerprint, cvId: saved.id });
        return saved;
      },
      async removeCv(cvId) {
        if (cvs.get(userId)?.id !== cvId) return;
        revokeCv(userId, cvId);
        cvs.delete(userId);
      },
      async myCvLink() { return cvLinkFor(userId); },
      async myApplications(cursor) {
        for (const post of posts) projectPost(post);
        return page(applications.filter(own).map(shared), cursor);
      },
      async postApplications(postId, cursor) {
        const post = projectPost(findPost(postId));
        if (membership(post.team.id, userId)?.role !== 'CAPTAIN') return forbidden();
        return page(applications.filter((item) => item.post.id === postId).map(shared), cursor);
      },
      async application(applicationId) { return shared(applicationById(applicationId, userId)); },
      async submit(postId, input, key) {
        const post = projectPost(findPost(postId));
        const requestKey = `${userId}:${postId}:${key}`;
        const previous = submitted.get(requestKey);
        if (previous) {
          if (previous.input.message !== input.message || previous.input.cvId !== input.cvId) conflict('IDEMPOTENCY_KEY_REUSED');
          return shared(applicationById(previous.applicationId, userId));
        }
        const old = blockingApplication(postId, userId);
        if (old) throw new ApiError(409, 'APPLICATION_EXISTS', undefined, { kind: 'APPLICATION', id: old.id });
        if (inCompetition(post.competition.id, userId)) conflict('ALREADY_IN_TEAM');
        if (post.status !== 'OPEN') conflict('POST_NOT_OPEN');
        if (input.cvId && input.cvId !== cvs.get(userId)?.id) conflict('CV_NOT_CURRENT');
        const created = addApplication(post, { ...user, displayName: profile(user).data.displayName }, input, new Date().toISOString());
        submitted.set(requestKey, { input: { ...input }, applicationId: created.id });
        return shared(created);
      },
      async withdraw(applicationId) {
        const application = applicationById(applicationId, userId);
        if (!own(application)) return forbidden();
        if (application.status === 'WITHDRAWN') return shared(application);
        if (application.status !== 'PENDING') conflict('APPLICATION_NOT_PENDING');
        update(application, 'WITHDRAWN');
        return shared(application);
      },
      async decide(applicationId, decision) {
        const application = applicationById(applicationId, userId);
        const post = projectPost(findPost(application.post.id));
        if (membership(post.team.id, userId)?.role !== 'CAPTAIN') return forbidden();
        const next = decision === 'ACCEPT' ? 'ACCEPTED' : 'REJECTED';
        if (application.status === next) return shared(application);
        if (application.status !== 'PENDING') conflict('APPLICATION_NOT_PENDING');
        if (decision === 'ACCEPT') {
          if (post.competition.verificationStatus !== 'VERIFIED') conflict('COMPETITION_NOT_VERIFIED');
          if (post.status !== 'OPEN' || post.slotsRemaining < 1) conflict('POST_NOT_OPEN');
          if (post.confirmedMemberCount >= post.targetTeamSize) conflict('TEAM_CAPACITY_EXCEEDED');
          if (inCompetition(post.competition.id, application.applicant.id)) conflict('ALREADY_IN_TEAM');
          const membershipId = id();
          applicationByMembership.set(membershipId, application);
          members.get(post.team.id)?.push({ id: membershipId, user: application.applicant, role: 'MEMBER',
            recruitedRole: post.role, joinedAt: new Date().toISOString() });
        }
        update(application, next);
        if (next === 'ACCEPTED') {
          for (const other of applications.filter((item) => item.status === 'PENDING')) {
            if (other.applicant.id === application.applicant.id && other.post.competition.id === post.competition.id) {
              update(other, 'CLOSED', 'ALREADY_IN_TEAM');
            } else if (other.post.id === post.id && post.slotsRemaining === 1) {
              update(other, 'CLOSED', 'POST_FILLED');
            }
          }
        }
        return shared(application);
      },
      async setCvSharing(applicationId, cvId) {
        const application = applicationById(applicationId, userId);
        if (!own(application)) return forbidden();
        if (application.status !== 'PENDING') conflict('APPLICATION_NOT_PENDING');
        if (cvId && cvId !== cvs.get(userId)?.id) conflict('CV_NOT_CURRENT');
        application.cvShared = !!cvId;
        return shared(application);
      },
      async cvLink(applicationId) {
        const application = applicationById(applicationId, userId);
        if (!shared(application).canDownloadCv) return notFound();
        return cvLinkFor(application.applicant.id);
      },
      async myTeams(cursor, _signal, role) {
        return page([...members.keys()].filter((teamId) => {
          const current = membership(teamId, userId);
          return current && (!role || current.role === role);
        }).map((teamId) => {
          const { team, membership: current, conversationId } = teamFor(teamId, userId);
          return { team, membership: current, conversationId };
        }), cursor);
      },
      async team(teamId) { return teamFor(teamId, userId); },
      async managedPosts(teamId, cursor) {
        if (teamFor(teamId, userId).membership.role !== 'CAPTAIN') return forbidden();
        return page(posts.filter((item) => item.team.id === teamId).map(managed), cursor);
      },
      async publishPost(input, key) {
        const requestKey = `${userId}:${key}`;
        const payload = JSON.stringify(input);
        const replay = publications.get(requestKey);
        if (replay) {
          if (replay.payload !== payload) conflict('IDEMPOTENCY_KEY_REUSED');
          return managed(findPost(replay.postId));
        }
        const stamp = new Date().toISOString();
        let team: Team['team'];
        if ('teamId' in input) {
          const current = teamFor(input.teamId, userId);
          if (current.membership.role !== 'CAPTAIN') return forbidden();
          if (!['VERIFIED', 'PENDING_VERIFICATION'].includes(current.team.competition.verificationStatus)) {
            conflict('COMPETITION_NOT_RECRUITABLE');
          }
          if (input.post.slotsTotal > current.availableToPublish) conflict('TEAM_CAPACITY_EXCEEDED');
          team = current.team;
          checkDeadline(input.post.closesAt, competitions.find((c) => c.id === team.competition.id)?.registrationDeadlineAt);
        } else {
          const newTeam = input.newTeam;
          let competition: Competition;
          if ('competitionId' in newTeam) {
            const verified = competitions.find((item) => item.id === newTeam.competitionId && item.verificationStatus === 'VERIFIED') ?? notFound();
            if (newTeam.targetTeamSize < (verified.minTeamSize ?? 2) ||
              newTeam.targetTeamSize > (verified.maxTeamSize ?? Infinity)) throw new ApiError(422, 'VALIDATION_FAILED');
            competition = verified;
          } else {
            const proposal = newTeam.competitionProposal;
            const source = sourceKey(proposal.officialUrl);
            const active = competitions.find((item) => ['VERIFIED', 'PENDING_VERIFICATION'].includes(item.verificationStatus) &&
              sourceKey(item.officialUrl) === source);
            if (active?.verificationStatus === 'VERIFIED') {
              throw new ApiError(409, 'COMPETITION_ALREADY_EXISTS', undefined, { kind: 'COMPETITION', id: active.id });
            }
            competition = active ?? {
              ...proposal, id: id(), coverImageUrl: null, verificationStatus: 'PENDING_VERIFICATION', reviewReason: null,
              mode: null, locationLabel: null, registrationDeadlineAt: null, featured: false, description: '',
              minTeamSize: null, maxTeamSize: null,
            };
          }
          checkDeadline(input.post.closesAt, competition.registrationDeadlineAt);
          if (inCompetition(competition.id, userId)) conflict('ALREADY_IN_TEAM');
          if (input.post.slotsTotal > newTeam.targetTeamSize - 1) conflict('TEAM_CAPACITY_EXCEEDED');
          team = { id: id(), name: newTeam.name, targetTeamSize: newTeam.targetTeamSize,
            competition: reference(competition), confirmedMemberCount: 1 };
          if (!competitions.includes(competition)) competitions.push(competition);
          members.set(team.id, [{ id: id(), user, role: 'CAPTAIN', recruitedRole: null, joinedAt: stamp }]);
          conversations.set(team.id, id());
          for (const app of applications) {
            if (own(app) && app.status === 'PENDING' && app.post.competition.id === competition.id) {
              update(app, 'CLOSED', 'ALREADY_IN_TEAM');
            }
          }
        }
        const post: Post = { ...input.post, id: id(), team: { id: team.id, name: team.name }, captain: user,
          competition: team.competition, confirmedMemberCount: team.confirmedMemberCount, targetTeamSize: team.targetTeamSize,
          goal: input.post.goal ?? null, slotsFilled: 0, slotsRemaining: input.post.slotsTotal,
          status: 'OPEN', moderationClosedReason: null, createdAt: stamp, updatedAt: stamp };
        posts.unshift(post);
        publications.set(requestKey, { payload, postId: post.id });
        return managed(post);
      },
      async editPost(postId, input) {
        const post = findPost(postId);
        const current = managed(post);
        const team = teamFor(post.team.id, userId);
        if (team.membership.role !== 'CAPTAIN') return forbidden();
        if (current.status !== 'OPEN') conflict('POST_NOT_OPEN');
        if (current.hasApplications && (input.role !== undefined || input.slotsTotal !== undefined)) conflict('POST_FIELDS_LOCKED');
        if (input.slotsTotal !== undefined && input.slotsTotal > team.availableToPublish + current.slotsRemaining) {
          conflict('TEAM_CAPACITY_EXCEEDED');
        }
        if (input.closesAt) checkDeadline(input.closesAt, competitions.find((c) => c.id === post.competition.id)?.registrationDeadlineAt);
        Object.assign(post, input, { updatedAt: new Date().toISOString() });
        return managed(post);
      },
      async closePost(postId) {
        const post = findPost(postId);
        if (membership(post.team.id, userId)?.role !== 'CAPTAIN') return forbidden();
        const current = managed(post);
        if (current.status === 'CLOSED') return current;
        if (current.status !== 'OPEN') conflict('POST_NOT_OPEN');
        post.status = 'CLOSED';
        post.updatedAt = new Date().toISOString();
        for (const app of applications) {
          if (app.post.id === postId && app.status === 'PENDING') update(app, 'CLOSED', 'POST_CLOSED');
        }
        return managed(post);
      },
      async removeMember(teamId, membershipId) {
        const previous = removed.get(membershipId);
        if (previous?.teamId === teamId && (previous.userId === userId || membership(teamId, userId)?.role === 'CAPTAIN')) return;
        const team = teamFor(teamId, userId);
        const target = team.members.find((member) => member.id === membershipId) ?? notFound();
        if (target.role === 'CAPTAIN') conflict('CAPTAIN_CANNOT_LEAVE');
        if (target.user.id !== userId && team.membership.role !== 'CAPTAIN') return forbidden();
        members.set(teamId, team.members.filter((member) => member.id !== membershipId));
        removed.set(membershipId, { teamId, userId: target.user.id });
        const application = applicationByMembership.get(membershipId);
        if (application) {
          application.membershipEndedAt = new Date().toISOString();
          if (target.user.id !== userId) {
            messaging.notify(target.user.id, 'TEAM_MEMBER_REMOVED', { kind: 'APPLICATION', id: application.id }, user);
          }
        }
      },
    };
  }

  function conflictingTeam(post: Post, target: Competition) {
    return post.targetTeamSize < (target.minTeamSize ?? 1) || post.targetTeamSize > (target.maxTeamSize ?? Infinity) ||
      inCompetition(target.id, post.captain.id);
  }
  const adminFor = createAdminMock(competitions, posts, sourceKey, (source, input, target) => {
    const affected = posts.filter((p) => p.competition.id === source.id);
    const blocked = new Set(affected.filter((p) => target && conflictingTeam(p, target)).map((p) => p.team.id));
    const notified = new Set<string>();
    for (const post of affected) {
      const before = projectPost(post);
      const closeReason = input.action === 'REJECT' ? 'COMPETITION_REJECTED'
        : target && blocked.has(post.team.id) ? 'COMPETITION_MERGE_CONFLICT' : null;
      post.competition = reference(target && !blocked.has(post.team.id) ? target : source);
      const deadline = (target ?? source).registrationDeadlineAt;
      if (!closeReason && before.status === 'OPEN' && deadline && Date.parse(post.closesAt) > Date.parse(deadline)) {
        post.closesAt = new Date(Math.max(Date.now(), Date.parse(deadline))).toISOString();
        post.status = projectPost(post).status;
      }
      if (before.status === 'EXPIRED') post.status = 'EXPIRED';
      if (closeReason && before.status === 'OPEN') {
        post.status = 'CLOSED'; post.moderationClosedReason = closeReason;
      }
      for (const app of applications.filter((a) => a.post.id === post.id)) {
        app.post.competition = post.competition;
        if (closeReason && app.status === 'PENDING') update(app, 'CLOSED', closeReason);
      }
      if (input.action !== 'UPDATE' && !notified.has(post.team.id)) {
        messaging.notify(post.captain.id, input.action === 'VERIFY' ? 'COMPETITION_VERIFIED'
          : input.action === 'REJECT' ? 'COMPETITION_REJECTED' : 'COMPETITION_MERGED',
        { kind: 'RECRUITMENT_POST', id: post.id }, null);
        notified.add(post.team.id);
      }
    }
    if (target) for (const app of applications) {
      if (app.status === 'PENDING' && app.post.competition.id === target.id && inCompetition(target.id, app.applicant.id)) {
        update(app, 'CLOSED', 'ALREADY_IN_TEAM');
      }
    }
  }, (sourceId, target) => posts.some((p) => p.competition.id === sourceId && conflictingTeam(p, target)));

  function apiFor(user: User): ApplicationsApi {
    const api = allFor(user);
    async function respond<T>(request: Promise<T>) {
      const result = await request;
      if (loseResponse) {
        loseResponse = false;
        throw new TypeError('Simulated lost response');
      }
      return result;
    }
    return { ...api, submit: (...args) => respond(api.submit(...args)), decide: (...args) => respond(api.decide(...args)),
      uploadCv: (...args) => respond(api.uploadCv(...args)),
      publishPost: (...args) => respond(api.publishPost(...args)),
      resolveCompetition: (...args) => respond(api.resolveCompetition(...args)),
      sendMessage: (...args) => respond(api.sendMessage(...args)),
      sendChatRequest: (...args) => respond(api.sendChatRequest(...args)) };
  }

  return { apiFor, interests, posts, competitions, projectPost, viewPost, hasProfile, loseNextResponse: () => { loseResponse = true; } };
}
