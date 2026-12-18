import { ApiError } from '../../lib/api';
import type { Competition, RecruitmentPost } from '../discovery/api';
import type { AdminApi, Review, ReviewInput } from './api';

export function createAdminMock(
  competitions: Competition[], posts: RecruitmentPost[],
  sourceKey: (url: string) => string,
  apply: (source: Review, input: ReviewInput, target?: Competition) => void,
  conflicts: (sourceId: string, target: Competition) => boolean,
) {
  const decisions = new Map<string, string>();
  function review(id: string): Review {
    const item = competitions.find((c) => c.id === id);
    if (!item) throw new ApiError(404, 'NOT_FOUND');
    const post = posts.filter((p) => p.competition.id === id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))[0];
    return { ...item, mergedIntoCompetitionId: merged.get(id) ?? null,
      latestRecruitmentPost: post ? { id: post.id, team: post.team, role: post.role, competition: post.competition } : null };
  }
  const merged = new Map<string, string>();
  return (allowed: boolean): AdminApi => {
    const check = () => { if (!allowed) throw new ApiError(403, 'FORBIDDEN'); };
    return {
      async pendingCompetitions(cursor) {
        check();
        const start = cursor === undefined ? 0 : Number(cursor);
        if (!Number.isSafeInteger(start) || start < 0) throw new ApiError(400, 'INVALID_CURSOR');
        const items = competitions.filter((c) => c.verificationStatus === 'PENDING_VERIFICATION').map((c) => review(c.id));
        return { items: items.slice(start, start + 20), nextCursor: start + 20 < items.length ? String(start + 20) : null };
      },
      async competitionReview(id) { check(); return review(id); },
      async resolveCompetition(id, input) {
        check();
        const current = review(id);
        const signature = JSON.stringify(input);
        if (input.action !== 'UPDATE' && current.verificationStatus !== 'PENDING_VERIFICATION') {
          if (decisions.get(id) === signature) return current;
          throw new ApiError(409, 'COMPETITION_REVIEW_RESOLVED');
        }
        if (input.action === 'UPDATE' && current.verificationStatus !== 'VERIFIED') throw new ApiError(409, 'COMPETITION_REVIEW_RESOLVED');
        let target: Competition | undefined;
        if (input.action === 'MERGE') {
          target = competitions.find((c) => c.id === input.canonicalCompetitionId && c.verificationStatus === 'VERIFIED' && c.id !== id);
          if (!target) throw new ApiError(422, 'VALIDATION_FAILED');
          if (!input.closeConflictingTeams && conflicts(id, target)) throw new ApiError(409, 'COMPETITION_MERGE_CONFLICT');
        }
        if (input.action === 'REJECT' && (!input.reason.trim() || input.reason.length > 500)) throw new ApiError(422, 'VALIDATION_FAILED');
        const changes = 'changes' in input ? input.changes : undefined;
        if (changes) {
          const next = { ...current, ...changes };
          let validUrl = false;
          try { const url = new URL(next.officialUrl); validUrl = url.protocol === 'https:' && !url.username && !url.password; } catch {}
          if (!next.title.trim() || !next.organizerName.trim() || !validUrl ||
            (next.minTeamSize !== null && (!Number.isInteger(next.minTeamSize) || next.minTeamSize < 1)) ||
            (next.maxTeamSize !== null && (!Number.isInteger(next.maxTeamSize) || next.maxTeamSize < (next.minTeamSize ?? 1))) ||
            posts.some((p) => p.competition.id === id && (p.targetTeamSize < (next.minTeamSize ?? 1) || p.targetTeamSize > (next.maxTeamSize ?? Infinity)))) {
            throw new ApiError(422, 'VALIDATION_FAILED');
          }
          const duplicate = competitions.find((c) => c.id !== id && ['VERIFIED', 'PENDING_VERIFICATION'].includes(c.verificationStatus) && sourceKey(c.officialUrl) === sourceKey(next.officialUrl));
          if (duplicate) throw new ApiError(409, 'COMPETITION_ALREADY_EXISTS', undefined, { kind: 'COMPETITION', id: duplicate.id });
        }
        const next: Review = { ...current, ...changes,
          verificationStatus: input.action === 'REJECT' ? 'REJECTED' : input.action === 'MERGE' ? 'MERGED' : 'VERIFIED',
          reviewReason: input.action === 'REJECT' ? input.reason.trim() : null,
          mergedIntoCompetitionId: target?.id ?? null };
        apply(next, input, target);
        Object.assign(competitions.find((c) => c.id === id)!, changes, {
          verificationStatus: next.verificationStatus, reviewReason: next.reviewReason,
        });
        if (target) merged.set(id, target.id);
        decisions.set(id, signature);
        return review(id);
      },
    };
  };
}
