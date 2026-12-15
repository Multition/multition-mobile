import { mockRecruitmentPosts } from '../discovery/mock';
import { ApiError } from '../../lib/api';

import type {
  Application, ApplicationsApi, Me, Membership, Post, PostDetail, Profile, SubmitInput, Team, User,
} from './api';

export const mockApplicant: User = {
  id: '29c54fce-0e3a-4e95-8d93-a53ede447164', displayName: 'Nguyễn An', avatarUrl: null,
};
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

export function createApplicationsMock() {
  let sequence = 0;
  let loseResponse = false;
  const id = () => `f08a5072-128a-4668-b940-${String(++sequence).padStart(12, '0')}`;
  const members = new Map<string, Membership[]>();
  const conversations = new Map<string, string>();
  const removed = new Map<string, { teamId: string; userId: string }>();
  const applications: Application[] = [];
  const submitted = new Map<string, { input: SubmitInput; applicationId: string }>();

  for (const post of mockRecruitmentPosts) {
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

  function addApplication(post: Post, applicant: User, input: SubmitInput, createdAt: string) {
    const { id: postId, role, team, competition } = post;
    const application: Application = {
      id: id(), post: { id: postId, role, team, competition }, applicant,
      message: input.message?.trim() || null, status: 'PENDING', closedReason: null,
      cvShared: !!input.cvId, canDownloadCv: false, createdAt, resolvedAt: null,
    };
    applications.unshift(application);
    return application;
  }

  const examples = [
    { index: 0, name: 'Lê Mai Anh', message: 'Mình có thể phụ trách nghiên cứu và dựng prototype.' },
    { index: 0, name: 'Phạm Gia Huy', message: 'Mình có kinh nghiệm làm prototype và kiểm thử với người dùng.' },
    { index: 2, name: 'Võ Khánh Linh', message: 'Mình muốn tham gia khảo sát nhu cầu sinh viên.' },
  ];
  for (const example of examples) {
    addApplication(mockRecruitmentPosts[example.index], { id: id(), displayName: example.name, avatarUrl: null },
      { message: example.message }, seedTime);
  }

  function membership(teamId: string, userId: string) {
    return members.get(teamId)?.find((member) => member.user.id === userId);
  }

  function inCompetition(competitionId: string, userId: string) {
    return mockRecruitmentPosts.some((post) => post.competition.id === competitionId && membership(post.team.id, userId));
  }

  function findPost(postId: string) {
    return mockRecruitmentPosts.find((post) => post.id === postId) ?? notFound();
  }

  function update(application: Application, status: Application['status'], closedReason: Application['closedReason'] = null) {
    application.status = status;
    application.closedReason = closedReason;
    application.resolvedAt = new Date().toISOString();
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

  function viewPost(post: PostDetail, userId: string): PostDetail {
    const application = applications.find((item) => item.post.id === post.id && item.applicant.id === userId);
    const applyBlockedReason = application ? 'APPLICATION_EXISTS'
      : inCompetition(post.competition.id, userId) ? 'ALREADY_IN_TEAM'
      : post.status !== 'OPEN' ? 'POST_NOT_OPEN' : null;
    return { ...post, viewer: { applicationId: application?.id ?? null, applyBlockedReason } };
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
    return { ...application, canDownloadCv: application.cvShared &&
      (application.applicant.id === userId || application.status === 'PENDING') };
  }

  function teamFor(teamId: string, userId: string): Team {
    const roster = members.get(teamId) ?? notFound();
    const current = membership(teamId, userId) ?? notFound();
    const post = projectPost(mockRecruitmentPosts.find((item) => item.team.id === teamId) ?? notFound());
    return {
      team: { ...post.team, competition: post.competition, targetTeamSize: post.targetTeamSize,
        confirmedMemberCount: roster.length },
      membership: current,
      conversationId: conversations.get(teamId) ?? notFound(),
      members: [...roster],
      openReservedSeats: post.slotsRemaining,
      availableToPublish: post.targetTeamSize - roster.length - post.slotsRemaining,
    };
  }

  function allFor(user: User): ApplicationsApi {
    const userId = user.id;
    const own = (item: Application) => item.applicant.id === userId;
    const shared = (item: Application) => visible(item, userId);
    const profile = (person: User): Profile => ({
      userId: person.id, avatarUrl: person.avatarUrl, updatedAt: seedTime,
      data: { displayName: person.displayName, school: null, desiredRole: null, availability: null, goal: null,
        bio: 'Hồ sơ ứng viên mẫu dùng để xem đơn trong Multition.', skills: ['Figma', 'Làm việc nhóm'],
        interests: ['DESIGN'], evidence: [] },
    });

    return {
      async me() {
        return { userId, profile: profile(user), cv: userId === mockApplicant.id ? cv : null, canModerateCompetitions: false };
      },
      async profile(personId) {
        const person = applications.find((item) => item.applicant.id === personId)?.applicant;
        return profile(person ?? notFound());
      },
      async myApplications(cursor) {
        for (const post of mockRecruitmentPosts) projectPost(post);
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
        const old = applications.find((item) => own(item) && item.post.id === postId);
        if (old) throw new ApiError(409, 'APPLICATION_EXISTS', undefined, { kind: 'APPLICATION', id: old.id });
        if (inCompetition(post.competition.id, userId)) conflict('ALREADY_IN_TEAM');
        if (post.status !== 'OPEN') conflict('POST_NOT_OPEN');
        if (input.cvId && (userId !== mockApplicant.id || input.cvId !== cv.id)) conflict('CV_NOT_CURRENT');
        const created = addApplication(post, user, input, new Date().toISOString());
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
          members.get(post.team.id)?.push({ id: id(), user: application.applicant, role: 'MEMBER',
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
        if (cvId && (userId !== mockApplicant.id || cvId !== cv.id)) conflict('CV_NOT_CURRENT');
        application.cvShared = !!cvId;
        return shared(application);
      },
      async cvLink() { return notFound(); },
      async myTeams(cursor) {
        return page([...members.keys()].filter((teamId) => membership(teamId, userId)).map((teamId) => {
          const { team, membership: current, conversationId } = teamFor(teamId, userId);
          return { team, membership: current, conversationId };
        }), cursor);
      },
      async team(teamId) { return teamFor(teamId, userId); },
      async managedPosts(teamId, cursor) {
        if (teamFor(teamId, userId).membership.role !== 'CAPTAIN') return forbidden();
        return page(mockRecruitmentPosts.filter((item) => item.team.id === teamId).map((item) => {
          const post = projectPost(item);
          const received = applications.filter((app) => app.post.id === post.id);
          return { ...post, hasApplications: received.length > 0,
            pendingApplicationCount: received.filter((app) => app.status === 'PENDING').length };
        }), cursor);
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
      },
      async messages(conversationId, cursor) {
        const post = mockRecruitmentPosts.find((item) => conversations.get(item.team.id) === conversationId) ?? notFound();
        teamFor(post.team.id, userId);
        return page([{ id: conversationId, conversationId, sender: post.captain,
          text: 'Chào mừng mọi người vào đội!', createdAt: post.createdAt }], cursor);
      },
    };
  }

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
    return { ...api, submit: (...args) => respond(api.submit(...args)), decide: (...args) => respond(api.decide(...args)) };
  }

  return { apiFor, projectPost, viewPost, loseNextResponse: () => { loseResponse = true; } };
}
