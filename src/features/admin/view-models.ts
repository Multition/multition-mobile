import { useCallback, useRef, useState } from 'react';
import { useApplicationsSource } from '../applications/source';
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
    if (error.code === 'COMPETITION_MERGE_CONFLICT') return 'Có đội xung đột với cuộc thi đích do trưởng đội hoặc quy mô đội. Chưa có dữ liệu nào thay đổi.';
    if (error.code === 'COMPETITION_ALREADY_EXISTS') return 'URL này thuộc cuộc thi khác. Kiểm tra cuộc thi trùng trước khi tiếp tục.';
    if (error.status === 422) return 'Thông tin chưa hợp lệ hoặc quy mô không phù hợp với đội hiện tại. Kiểm tra lại các trường.';
  }
  return 'Không thể hoàn tất yêu cầu. Kiểm tra kết nối và thử lại.';
}
export function useAdminAccess() {
  const { api, demo } = useApplicationsSource();
  const account = useResource(api.me);
  useRefreshOnFocus(account.retry);
  return { ...account, demo, allowed: account.result.status === 'ready' && account.result.data.canModerateCompetitions };
}
export function useQueue() {
  const { api } = useApplicationsSource();
  const pages = usePages(api.pendingCompetitions);
  useRefreshOnFocus(pages.retry);
  return pages;
}
export function useReview(id: string) {
  const { api } = useApplicationsSource();
  const load = useCallback((signal: AbortSignal) => api.competitionReview(id, signal), [api, id]);
  const query = useResource(load);
  const [pending, setPending] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState<unknown>();
  const [saved, setSaved] = useState<Review>();
  const [conflict, setConflict] = useState<Extract<ReviewInput, { action: 'MERGE' }>>();
  useRefreshOnFocus(query.retry);
  async function submit(input: ReviewInput) {
    if (lock.current) return;
    lock.current = true; setPending(true); setError(undefined); setConflict(undefined);
    try { setSaved(await api.resolveCompetition(id, input)); }
    catch (cause) {
      setError(cause);
      if (cause instanceof ApiError && cause.code === 'COMPETITION_MERGE_CONFLICT' && input.action === 'MERGE') setConflict(input);
    } finally { lock.current = false; setPending(false); }
  }
  const blocked = error instanceof ApiError && [401, 403, 404].includes(error.status);
  return { ...query, pending, error, saved, conflict, blocked, submit,
    clearError: () => { setError(undefined); setConflict(undefined); },
    reload: () => { setError(undefined); setConflict(undefined); query.retry(); } };
}
export function useMergeTargets(q: string) {
  const api = useDiscoveryApi();
  const load = useCallback((cursor: string | undefined, signal: AbortSignal) => api.listCompetitions({ q, cursor }, signal), [api, q]);
  return usePages(load);
}
