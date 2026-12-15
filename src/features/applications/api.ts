import { ApiError, requestApiJson, type GetAccessToken } from '@/lib/api';
import type { components, paths } from '@/types/generated/mvp-v1';

type Schemas = components['schemas'];
export type Application = Schemas['Application'];
export type ApplicationPage = Schemas['ApplicationPage'];
export type SubmitInput = Schemas['SubmitApplicationInput'];
export type Decision = Schemas['ApplicationDecisionInput']['decision'];
export type Team = Schemas['TeamDetail'];
export type Membership = Schemas['TeamMembership'];
export type User = Schemas['UserSummary'];
export type Post = Schemas['RecruitmentPost'];
export type PostDetail = Schemas['RecruitmentPostDetail'];
export type ManagedPost = Schemas['ManagedRecruitmentPost'];
export type PublishPostInput = Schemas['PublishRecruitmentPostInput'];
export type EditPostInput = Schemas['UpdateRecruitmentPostInput'];
export type Me = Schemas['Me'];
export type Profile = Schemas['Profile'];
export type Message = Schemas['Message'];

export type ApplicationsApi = {
  me(signal: AbortSignal): Promise<Me>;
  profile(userId: string, signal: AbortSignal): Promise<Profile>;
  myApplications(cursor: string | undefined, signal: AbortSignal): Promise<ApplicationPage>;
  postApplications(postId: string, cursor: string | undefined, signal: AbortSignal): Promise<ApplicationPage>;
  application(id: string, signal: AbortSignal): Promise<Application>;
  submit(postId: string, input: SubmitInput, key: string): Promise<Application>;
  withdraw(id: string): Promise<Application>;
  decide(id: string, decision: Decision): Promise<Application>;
  setCvSharing(id: string, cvId: string | null): Promise<Application>;
  cvLink(id: string): Promise<Schemas['CvDownloadLink']>;
  myTeams(cursor: string | undefined, signal: AbortSignal, role?: Schemas['TeamRole']): Promise<Schemas['MyTeamPage']>;
  team(teamId: string, signal: AbortSignal): Promise<Team>;
  managedPosts(teamId: string, cursor: string | undefined, signal: AbortSignal): Promise<Schemas['ManagedRecruitmentPostPage']>;
  publishPost(input: PublishPostInput, key: string): Promise<ManagedPost>;
  editPost(postId: string, input: EditPostInput): Promise<ManagedPost>;
  closePost(postId: string): Promise<ManagedPost>;
  removeMember(teamId: string, membershipId: string): Promise<void>;
  messages(conversationId: string, cursor: string | undefined, signal: AbortSignal): Promise<Schemas['MessagePage']>;
};

function path(template: keyof paths, parameters: Record<string, string> = {}) {
  return template.replace(/\{(\w+)\}/g, (_, name: string) => encodeURIComponent(parameters[name]));
}

export function createApplicationsApi(getAccessToken?: GetAccessToken): ApplicationsApi {
  async function request<T>(
    template: keyof paths,
    parameters: Record<string, string>,
    options?: NonNullable<Parameters<typeof requestApiJson<T>>[1]>,
  ) {
    const url = path(template, parameters);
    const accessToken = await getAccessToken?.();
    try {
      return await requestApiJson<T>(url, { ...options, accessToken });
    } catch (error) {
      if (!getAccessToken || options?.signal?.aborted || !(error instanceof ApiError) || error.status !== 401) throw error;
      const renewed = await getAccessToken(true);
      if (!renewed || renewed === accessToken) throw error;
      return requestApiJson<T>(url, { ...options, accessToken: renewed });
    }
  }

  return {
    me: (signal) => request('/v1/me', {}, { signal }),
    profile: (userId, signal) => request('/v1/profiles/{userId}', { userId }, { signal }),
    myApplications: (cursor, signal) => request('/v1/me/applications', {}, { query: { cursor }, signal }),
    postApplications: (postId, cursor, signal) =>
      request('/v1/recruitment-posts/{postId}/applications', { postId }, { query: { cursor }, signal }),
    application: (applicationId, signal) => request('/v1/applications/{applicationId}', { applicationId }, { signal }),
    submit: (postId, body, idempotencyKey) => request('/v1/recruitment-posts/{postId}/applications', { postId }, {
      method: 'POST', body, idempotencyKey,
    }),
    withdraw: (applicationId) => request('/v1/applications/{applicationId}/withdraw', { applicationId }, { method: 'POST' }),
    decide: (applicationId, decision) => request('/v1/applications/{applicationId}/decision', { applicationId }, {
      method: 'POST', body: { decision } satisfies Schemas['ApplicationDecisionInput'],
    }),
    setCvSharing: (applicationId, cvId) => request('/v1/applications/{applicationId}/cv-sharing', { applicationId }, {
      method: 'PUT', body: { cvId } satisfies Schemas['CvSharingInput'],
    }),
    cvLink: (applicationId) => request('/v1/applications/{applicationId}/cv-download-link', { applicationId }, { method: 'POST' }),
    myTeams: (cursor, signal, role) => request('/v1/me/teams', {}, { query: { cursor, role }, signal }),
    team: (teamId, signal) => request('/v1/teams/{teamId}', { teamId }, { signal }),
    managedPosts: (teamId, cursor, signal) =>
      request('/v1/teams/{teamId}/recruitment-posts', { teamId }, { query: { cursor }, signal }),
    publishPost: (body, idempotencyKey) =>
      request('/v1/recruitment-posts', {}, { method: 'POST', body, idempotencyKey }),
    editPost: (postId, body) => request('/v1/recruitment-posts/{postId}', { postId }, { method: 'PATCH', body }),
    closePost: (postId) => request('/v1/recruitment-posts/{postId}/close', { postId }, { method: 'POST' }),
    removeMember: (teamId, membershipId) => request('/v1/teams/{teamId}/members/{membershipId}', { teamId, membershipId }, {
      method: 'DELETE',
    }),
    messages: (conversationId, cursor, signal) =>
      request('/v1/conversations/{conversationId}/messages', { conversationId }, { query: { cursor }, signal }),
  };
}
