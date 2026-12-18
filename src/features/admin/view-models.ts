import { useCallback, useEffect, useState } from 'react';
import { useApplicationsSource } from '../applications/source';
import { uncertain, useOperation } from '../applications/view-models';
import { usePages, useRefreshOnFocus, useResource } from '../discovery/queries';
import { useDiscoveryApi } from '../discovery/source';
import { ApiError } from '../../lib/api';
import type { Review, ReviewInput } from './api';

export function adminError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 403) return 'Bạn không có quyền quản trị cuộc thi. Quyền có thể đã bị thu hồi.';
    if (error.status === 401) return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    if (error.status === 404) return 'Không tìm thấy đề xuất hoặc bạn không còn quyền xem.';
    if (error.code === 'COMPETITION_REVIEW_RESOLVED') return 'Đề xuất đã được xử lý trên thiết bị khác. Tải lại để xem kết quả mới.';
    if (error.code === 'COMPETITION_MERGE_CONFLICT') return 'Có đội xung đột với cuộc thi đích do trưởng đội hoặc quy mô đội.';
    if (error.code === 'COMPETITION_ALREADY_EXISTS') return 'URL này thuộc cuộc thi khác. Kiểm tra cuộc thi trùng trước khi tiếp tục.';
    if (error.status === 422) return 'Thông tin chưa hợp lệ hoặc quy mô không phù hợp với đội hiện tại. Kiểm tra lại các trường.';
  }
  return 'Không thể hoàn tất yêu cầu. Kiểm tra kết nối và thử lại.';
}
export function useQueue() {
  const { api } = useApplicationsSource();
  const pages = usePages(api.pendingCompetitions);
  useRefreshOnFocus(pages.retry);
  return pages;
}
export function useReview(id: string) {
  const { api } = useApplicationsSource();
  const load = useCallback((signal: AbortSignal) => id ? api.competitionReview(id, signal)
    : Promise.reject(new ApiError(404, 'NOT_FOUND')), [api, id]);
  const query = useResource(load);
  const operation = useOperation();
  const [saved, setSaved] = useState<{ record: Review; action: ReviewInput['action'] }>();
  const [conflict, setConflict] = useState<Extract<ReviewInput, { action: 'MERGE' }>>();
  const [retryInput, setRetryInput] = useState<ReviewInput>();

  async function submit(input: ReviewInput) {
    const result = await operation.run(() => api.resolveCompetition(id, input));
    if (!result) return;
    setConflict(undefined);
    setRetryInput(undefined);
    if ('data' in result) {
      setSaved({ record: result.data, action: input.action });
    } else if (result.cause instanceof ApiError && result.cause.code === 'COMPETITION_MERGE_CONFLICT' &&
      input.action === 'MERGE' && !input.closeConflictingTeams) {
      setConflict(input);
    } else if (uncertain(result.cause)) {
      setRetryInput(input);
    }
  }

  function clearError() {
    operation.clearError();
    setConflict(undefined);
    setRetryInput(undefined);
  }

  const error = operation.failure?.cause;
  const blocked = error instanceof ApiError && [401, 403, 404].includes(error.status);
  return {
    ...query, pending: operation.pending, error, saved, conflict, retryInput, blocked, submit, clearError,
    reload: () => { clearError(); query.retry(); },
  };
}
export function useVerifiedCompetitions(keyword: string) {
  const api = useDiscoveryApi();
  const q = keyword.trim();
  const [debounced, setDebounced] = useState(q);
  useEffect(() => {
    const timeout = setTimeout(() => setDebounced(q), 300);
    return () => clearTimeout(timeout);
  }, [q]);
  const load = useCallback((cursor: string | undefined, signal: AbortSignal) =>
    api.listCompetitions({ q: debounced || undefined, cursor }, signal), [api, debounced]);
  const pages = usePages(q === debounced ? load : null);
  useRefreshOnFocus(pages.retry);
  return pages;
}
