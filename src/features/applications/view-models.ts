import { uuid } from 'expo-modules-core';
import { openBrowserAsync } from 'expo-web-browser';
import { useCallback, useRef, useState } from 'react';

import { usePages, useRefreshOnFocus, useResource } from '@/features/discovery/queries';
import { useDiscoveryApi } from '@/features/discovery/source';
import { errorMessage } from '@/features/discovery/ui';
import { useRecruitmentViewModel } from '@/features/discovery/view-models';
import { ApiError } from '@/lib/api';

import type { Application, Decision, SubmitInput } from './api';
import { useApplicationsSource } from './source';

function requireId(id: string | undefined) {
  if (!id) throw new ApiError(404, 'NOT_FOUND');
  return id;
}

function useFocusedResource<T>(load: (signal: AbortSignal) => Promise<T>) {
  const query = useResource(load);
  useRefreshOnFocus(query.retry);
  return query;
}

function useFocusedPages<T extends { id: string }>(
  load: (cursor: string | undefined, signal: AbortSignal) => Promise<{ items: T[]; nextCursor: string | null }>,
) {
  const pages = usePages(load);
  useRefreshOnFocus(pages.retry);
  return pages;
}

export function uncertain(error: unknown) {
  return !(error instanceof ApiError) || error.status >= 500 || error.status === 429 ||
    error.code === 'REQUEST_IN_PROGRESS';
}

type OperationError = { cause: unknown };
type OperationResult<T> = { data: T } | OperationError;

export function useOperation(refresh?: () => void) {
  const lock = useRef(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<OperationError>();
  const clearError = () => setFailure(undefined);

  async function run<T>(operation: () => Promise<T>, options?: { refreshOnSuccess?: boolean }): Promise<OperationResult<T> | undefined> {
    if (lock.current) return;
    const previousError = failure?.cause;
    if (previousError instanceof ApiError && (previousError.retryAt ?? 0) > Date.now()) return;
    lock.current = true;
    setPending(true);
    clearError();
    try {
      const data = await operation();
      if (options?.refreshOnSuccess !== false) refresh?.();
      return { data };
    } catch (cause) {
      setFailure({ cause });
      if (cause instanceof ApiError && [403, 404, 409].includes(cause.status) && !uncertain(cause)) refresh?.();
      return { cause };
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  return { run, pending, failure, clearError };
}

export function actionError(cause: unknown) {
  if (!(cause instanceof ApiError)) return 'Chưa nhận được phản hồi. Kiểm tra kết nối rồi thử lại.';
  const messages: Partial<Record<NonNullable<ApiError['code']>, string>> = {
    APPLICATION_EXISTS: 'Bạn đã gửi đơn cho bài tuyển này.',
    ALREADY_IN_TEAM: 'Bạn đã có đội trong cuộc thi này.',
    APPLICATION_NOT_PENDING: 'Đơn đã được xử lý. Hãy kiểm tra trạng thái mới.',
    COMPETITION_NOT_VERIFIED: 'Cần chờ xác minh cuộc thi mới có thể chấp nhận ứng viên.',
    POST_NOT_OPEN: 'Bài tuyển đã dừng nhận hoặc đã đủ đơn được duyệt.',
    TEAM_CAPACITY_EXCEEDED: 'Đội đã đủ thành viên.',
    CV_NOT_CURRENT: 'CV đã thay đổi. Vui lòng kiểm tra lại lựa chọn chia sẻ.',
    VALIDATION_FAILED: 'Thông tin gửi chưa hợp lệ. Hãy kiểm tra lời nhắn và lựa chọn CV.',
    REQUEST_IN_PROGRESS: 'Yêu cầu đang được xử lý. Hãy chờ một lát rồi thử lại.',
    IDEMPOTENCY_KEY_REUSED: 'Dữ liệu đã thay đổi. Vui lòng kiểm tra lại đơn trước khi gửi.',
    PROFILE_REQUIRED: 'Hãy hoàn tất hồ sơ trước khi thực hiện thao tác này.',
    CAPTAIN_CANNOT_LEAVE: 'Trưởng đội không thể rời đội.',
  };
  const wait = cause.retryAt && cause.retryAt > Date.now()
    ? ` Thử lại sau ${new Date(cause.retryAt).toLocaleTimeString('vi-VN')}.` : '';
  return ((cause.code && messages[cause.code]) || errorMessage(cause)) + wait;
}

export function useApplyViewModel(postId: string | undefined) {
  const { api } = useApplicationsSource();
  const post = useRecruitmentViewModel(postId);
  const me = useMyProfileViewModel();
  const [message, setMessage] = useState('');
  const [cvId, setCvId] = useState<string | null>(null);
  const [saved, setSaved] = useState<Application>();
  const [existingId, setExistingId] = useState<string>();
  const [retrying, setRetrying] = useState(false);
  const attempt = useRef<{ key: string; input: SubmitInput; startedAt: number } | null>(null);
  const operation = useOperation();

  async function submit() {
    if (!postId || operation.pending) return;
    if (attempt.current && Date.now() - attempt.current.startedAt >= 24 * 60 * 60 * 1000) {
      attempt.current = null;
      setRetrying(false);
      operation.clearError();
      post.retry();
      me.retry();
      return;
    }
    const request = attempt.current ?? {
      key: uuid.v4(), input: { message: message.trim() || null, cvId }, startedAt: Date.now(),
    };
    attempt.current = request;
    const response = await operation.run(() => api.submit(postId, request.input, request.key));
    if (!response) return;
    if ('data' in response) {
      attempt.current = null;
      setRetrying(false);
      setSaved(response.data);
      return;
    }
    const error = response.cause;
    if (uncertain(error)) {
      setRetrying(true);
      return;
    }
    attempt.current = null;
    setRetrying(false);
    if (error instanceof ApiError && error.code === 'APPLICATION_EXISTS' && error.resource?.kind === 'APPLICATION') {
      setExistingId(error.resource.id);
      return;
    }
    if (error instanceof ApiError && error.status === 409) {
      if (error.code === 'CV_NOT_CURRENT') {
        setCvId(null);
        me.retry();
      }
      post.retry();
    }
  }

  return { post, me, message, setMessage, cvId, setCvId, submit, saved, existingId, retrying,
    pending: operation.pending, failure: operation.failure };
}

export function useMyProfileViewModel() {
  const { api } = useApplicationsSource();
  const load = useCallback((signal: AbortSignal) => api.me(signal), [api]);
  return useFocusedResource(load);
}

export function useMyApplicationsViewModel() {
  const { api } = useApplicationsSource();
  const load = useCallback(
    (cursor: string | undefined, signal: AbortSignal) => api.myApplications(cursor, signal), [api],
  );
  const applications = useFocusedPages(load);
  const operation = useOperation(applications.retry);
  return { applications, ...operation, withdraw: (id: string) => operation.run(() => api.withdraw(id)) };
}

export function useMyTeamsViewModel() {
  const { api } = useApplicationsSource();
  const load = useCallback(async (cursor: string | undefined, signal: AbortSignal) => {
    const page = await api.myTeams(cursor, signal);
    return { ...page, items: page.items.map((item) => ({ ...item, id: item.membership.id })) };
  }, [api]);
  return useFocusedPages(load);
}

export function usePostApplicationViewModel(applicationId: string | undefined) {
  const { api } = useApplicationsSource();
  const load = useCallback((signal: AbortSignal) => api.application(requireId(applicationId), signal), [api, applicationId]);
  const application = useFocusedResource(load);
  const operation = useOperation(application.retry);
  return { application, ...operation, withdraw: () => operation.run(() => api.withdraw(requireId(applicationId))) };
}

export function usePostApplicationsViewModel(postId: string | undefined) {
  const { api } = useApplicationsSource();
  const post = useRecruitmentViewModel(postId);
  const load = useCallback(
    (cursor: string | undefined, signal: AbortSignal) => api.postApplications(requireId(postId), cursor, signal),
    [postId, api],
  );
  return { post, applications: useFocusedPages(load) };
}

export function useApplicationViewModel(id: string | undefined) {
  const { api, demo } = useApplicationsSource();
  const discovery = useDiscoveryApi();
  const load = useCallback(async (signal: AbortSignal) => {
    const [application, me] = await Promise.all([api.application(requireId(id), signal), api.me(signal)]);
    const own = application.applicant.id === me.userId;
    const readMembership = async () => {
      try {
        return await api.team(application.post.team.id, signal);
      } catch (error) {
        if (error instanceof ApiError && (error.status === 403 || error.status === 404)) return null;
        throw error;
      }
    };
    const team = !own || application.status === 'ACCEPTED' ? await readMembership() : null;
    const canReview = !own && team?.membership.role === 'CAPTAIN';
    const post = canReview && application.status === 'PENDING'
      ? await discovery.getPost(application.post.id, signal) : null;
    return { application, me, own, team, canReview, post };
  }, [api, discovery, id]);
  const details = useFocusedResource(load);
  const operation = useOperation(details.retry);
  const [unconfirmedDecision, setUnconfirmedDecision] = useState<Decision>();
  const [demoCv, setDemoCv] = useState(false);
  const applicantId = details.result.status === 'ready' && details.result.data.canReview
    ? details.result.data.application.applicant.id : undefined;
  const loadProfile = useCallback((signal: AbortSignal) => api.profile(requireId(applicantId), signal), [api, applicantId]);
  const profile = useResource(applicantId ? loadProfile : null);

  async function decide(decision: Decision) {
    const response = await operation.run(() => api.decide(requireId(id), decision));
    if (response) setUnconfirmedDecision('cause' in response && uncertain(response.cause) ? decision : undefined);
    return response && 'data' in response ? response.data : undefined;
  }

  async function openCv() {
    if (demo) {
      setDemoCv(true);
      return;
    }
    await operation.run(async () => {
      const link = await api.cvLink(requireId(id));
      if (!link.url.startsWith('https://') || !(Date.parse(link.expiresAt) > Date.now())) {
        throw new Error('Invalid CV download link');
      }
      await openBrowserAsync(link.url);
    }, { refreshOnSuccess: false });
  }

  return {
    ...details, ...operation, decide, unconfirmedDecision, openCv, demoCv, profile,
    withdraw: () => operation.run(() => api.withdraw(requireId(id))),
    setCvSharing: (cvId: string | null) => operation.run(() => api.setCvSharing(requireId(id), cvId)),
  };
}

export function useTeamViewModel(teamId: string | undefined) {
  const { api } = useApplicationsSource();
  const load = useCallback((signal: AbortSignal) => api.team(requireId(teamId), signal), [teamId, api]);
  const team = useFocusedResource(load);
  const operation = useOperation(team.retry);
  return { team, ...operation, remove: (membershipId: string) =>
    operation.run(() => api.removeMember(requireId(teamId), membershipId), { refreshOnSuccess: false }) };
}

export function useManagedPostsViewModel(teamId: string | undefined) {
  const { api } = useApplicationsSource();
  const load = useCallback((cursor: string | undefined, signal: AbortSignal) =>
    api.managedPosts(requireId(teamId), cursor, signal), [teamId, api]);
  const loadTeam = useCallback((signal: AbortSignal) => api.team(requireId(teamId), signal), [teamId, api]);
  const posts = useFocusedPages(load);
  const team = useFocusedResource(loadTeam);
  const operation = useOperation(() => { posts.retry(); team.retry(); });
  return { posts, team, ...operation, close: (postId: string) => operation.run(() => api.closePost(postId)) };
}

export function useChatViewModel(teamId: string | undefined) {
  const { api } = useApplicationsSource();
  const load = useCallback(async (cursor: string | undefined, signal: AbortSignal) => {
    const team = await api.team(requireId(teamId), signal);
    return api.messages(team.conversationId, cursor, signal);
  }, [teamId, api]);
  return useFocusedPages(load);
}

export function useApplicantProfileViewModel(applicationId: string | undefined) {
  const { api } = useApplicationsSource();
  const load = useCallback(async (signal: AbortSignal) => {
    const application = await api.application(requireId(applicationId), signal);
    return api.profile(application.applicant.id, signal);
  }, [api, applicationId]);
  return useFocusedResource(load);
}
