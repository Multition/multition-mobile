import { requestApiJson, type GetAccessToken } from '@/lib/api';

import type { components, operations, paths } from '@/types/generated/mvp-v1';

export type { GetAccessToken } from '@/lib/api';

type Schemas = components['schemas'];
export type Category = Schemas['Category'];
export type Competition = Schemas['Competition'];
export type CompetitionSummary = Schemas['CompetitionSummary'];
export type CompetitionReference = Schemas['CompetitionReference'];
export type RecruitmentPost = Schemas['RecruitmentPost'];
export type RecruitmentPostDetail = Schemas['RecruitmentPostDetail'];

export type CompetitionQuery = NonNullable<operations['listCompetitions']['parameters']['query']>;
export type RecruitmentQuery = NonNullable<operations['listRecruitmentPosts']['parameters']['query']>;
export type Page<T> = Schemas['PageInfo'] & { items: T[] };

export type DiscoveryApi = {
  listCompetitions(query: CompetitionQuery, signal: AbortSignal): Promise<Schemas['CompetitionPage']>;
  getCompetition(id: Competition['id'], signal: AbortSignal): Promise<Competition>;
  listPosts(query: RecruitmentQuery, signal: AbortSignal): Promise<Schemas['RecruitmentPostPage']>;
  getPost(id: RecruitmentPost['id'], signal: AbortSignal): Promise<RecruitmentPostDetail>;
};

const competitionsPath = '/v1/competitions' satisfies keyof paths;
const postsPath = '/v1/recruitment-posts' satisfies keyof paths;
const competitionPath = '/v1/competitions/{competitionId}' satisfies keyof paths;
const postPath = '/v1/recruitment-posts/{postId}' satisfies keyof paths;

export function createDiscoveryApi(getAccessToken?: GetAccessToken): DiscoveryApi {
  return {
    async listCompetitions(query, signal) {
      return requestApiJson(competitionsPath, { query, signal, getAccessToken, operation: 'discovery' });
    },
    async getCompetition(id, signal) {
      return requestApiJson(competitionPath.replace('{competitionId}', encodeURIComponent(id)), {
        signal,
        getAccessToken, operation: 'discovery',
      });
    },
    async listPosts(query, signal) {
      return requestApiJson(postsPath, { query, signal, getAccessToken, operation: 'discovery' });
    },
    async getPost(id, signal) {
      return requestApiJson(postPath.replace('{postId}', encodeURIComponent(id)), {
        signal,
        getAccessToken, operation: 'discovery',
      });
    },
  };
}
