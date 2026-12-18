import type { MvpRequest } from '@/lib/api';
import type { components } from '@/types/generated/mvp-v1';

type Schemas = components['schemas'];
export type Review = Schemas['CompetitionReview'];
export type ReviewInput = Schemas['CompetitionReviewInput'];
export type CompetitionCorrections = Schemas['CompetitionCorrections'];
export type AdminApi = {
  pendingCompetitions(cursor: string | undefined, signal: AbortSignal): Promise<Schemas['CompetitionReviewPage']>;
  competitionReview(id: string, signal: AbortSignal): Promise<Review>;
  resolveCompetition(id: string, input: ReviewInput): Promise<Review>;
};

export function createAdminApi(request: MvpRequest): AdminApi {
  return {
    pendingCompetitions: (cursor, signal) => request('/v1/admin/competitions', {}, {
      query: { cursor }, signal, operation: 'competition-review',
    }),
    competitionReview: (competitionId, signal) => request('/v1/admin/competitions/{competitionId}', { competitionId }, {
      signal, operation: 'competition-review',
    }),
    resolveCompetition: (competitionId, body) => request('/v1/admin/competitions/{competitionId}', { competitionId }, {
      method: 'PATCH', body, operation: 'competition-review',
    }),
  };
}
