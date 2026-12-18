import type { requestApiJson } from '@/lib/api';
import type { components, paths } from '@/types/generated/mvp-v1';

export type Review = components['schemas']['CompetitionReview'];
export type ReviewInput = components['schemas']['CompetitionReviewInput'];
export type AdminApi = {
  pendingCompetitions(cursor: string | undefined, signal: AbortSignal): Promise<components['schemas']['CompetitionReviewPage']>;
  competitionReview(id: string, signal: AbortSignal): Promise<Review>;
  resolveCompetition(id: string, input: ReviewInput): Promise<Review>;
};
type Request = <T>(path: keyof paths, params: Record<string, string>, options?: Parameters<typeof requestApiJson<T>>[1]) => Promise<T>;
export function createAdminApi(request: Request): AdminApi {
  return {
    pendingCompetitions: (cursor, signal) => request('/v1/admin/competitions', {}, { query: { cursor }, signal }),
    competitionReview: (competitionId, signal) => request('/v1/admin/competitions/{competitionId}', { competitionId }, { signal }),
    resolveCompetition: (competitionId, body) => request('/v1/admin/competitions/{competitionId}', { competitionId }, { method: 'PATCH', body }),
  };
}
