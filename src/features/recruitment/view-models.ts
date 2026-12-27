import { uuid } from 'expo-modules-core';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { ManagedPost, PublishPostInput, Team } from '@/features/applications/api';
import { useApplicationsSource } from '@/features/applications/source';
import { actionError, uncertain, useOperation } from '@/features/applications/view-models';
import type { CompetitionReference } from '@/features/discovery/api';
import { usePages, useResource } from '@/features/discovery/queries';
import { useDiscoveryApi } from '@/features/discovery/source';
import { ApiError } from '@/lib/api';

import { useRecruitmentDraft } from './drafts';
import { blankPost, existingFields, integer, mergePostDraft, parsePost, parseProposal, postChanges,
  type FieldErrors, type PostFields, type Proposal } from './form';

type Stage = 'form' | 'competition' | 'preview';
type Preview = { input: PublishPostInput; teamName: string; competition?: CompetitionReference };
type PublishTarget = { teamId: string } | Pick<Extract<PublishPostInput, { newTeam: unknown }>, 'newTeam'>;
type PublishAttempt = { key: string; preview: Preview; startedAt: number };
type PublishDraft = {
  fields: PostFields; teamName: string; teamSize: string; teamId?: string; competitionId?: string;
  proposing: boolean; proposal: Proposal; attempt?: PublishAttempt;
};
const blankProposal: Proposal = { title: '', organizerName: '', category: 'DESIGN', officialUrl: '' };
const publishRetryMs = 24 * 60 * 60 * 1000;

export function recruitmentError(cause: unknown) {
  if (cause instanceof ApiError) {
    switch (cause.code) {
      case 'TEAM_CAPACITY_EXCEEDED': return 'Số suất còn lại của đội đã thay đổi. Hãy kiểm tra hạn mức mới rồi điều chỉnh số suất.';
      case 'POST_FIELDS_LOCKED': return 'Bài đã có đơn. Vai trò và số suất đã được khóa.';
      case 'COMPETITION_ALREADY_EXISTS': return 'Cuộc thi đã có trong danh mục. Hãy chọn cuộc thi đó để tiếp tục.';
      case 'COMPETITION_NOT_RECRUITABLE': return 'Cuộc thi này đã bị từ chối hoặc gộp. Đội hiện không thể đăng thêm.';
      case 'VALIDATION_FAILED': return 'Dữ liệu bài tuyển chưa hợp lệ. Hãy kiểm tra thông tin và hạn nhận đơn.';
      case 'IDEMPOTENCY_KEY_REUSED': return 'Yêu cầu đăng bài đã thay đổi. Hãy kiểm tra bài trong mục Quản lý trước khi đăng lại.';
    }
  }
  return actionError(cause);
}

export function usePublishViewModel(initialTeamId?: string, initialCompetitionId?: string) {
  const { api } = useApplicationsSource();
  const discovery = useDiscoveryApi();
  const forExistingTeam = Boolean(initialTeamId);
  const { stored, save: saveDraft, storageFailed } = useRecruitmentDraft<PublishDraft>(`publish:${initialTeamId ?? 'new'}`);
  const form: PublishDraft = stored ?? { fields: blankPost, teamName: '', teamSize: '', teamId: initialTeamId,
    proposing: false, proposal: blankProposal };
  const [preset, setPreset] = useState(stored?.attempt ? undefined : initialCompetitionId);
  const competitionId = preset ?? form.competitionId;
  const proposing = !preset && form.proposing;
  const { fields, teamName, teamSize, teamId, proposal } = form;
  const [stage, setStage] = useState<Stage>(stored?.attempt ? 'preview' : 'form');
  const [keyword, setKeyword] = useState('');
  const [search, setSearch] = useState('');
  const [preview, setPreview] = useState<Preview | undefined>(stored?.attempt?.preview);
  const [saved, setSaved] = useState<ManagedPost>();
  const [error, setError] = useState<string>();
  const [showErrors, setShowErrors] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(!!stored?.attempt);
  const [retryExpired, setRetryExpired] = useState(() => !!stored?.attempt && Date.now() - stored.attempt.startedAt >= publishRetryMs);
  const attempt = useRef<PublishAttempt | undefined>(stored?.attempt);
  const operation = useOperation();

  function change(changes: Partial<PublishDraft>) {
    saveDraft({ ...form, competitionId, proposing, ...changes });
    setPreset(undefined);
  }

  useEffect(() => {
    const timer = setTimeout(() => setSearch(keyword.trim()), 300);
    return () => clearTimeout(timer);
  }, [keyword]);

  const loadCompetitions = useCallback((cursor: string | undefined, signal: AbortSignal) =>
    discovery.listCompetitions({ q: search || undefined, cursor }, signal), [discovery, search]);
  const competitions = usePages(stage === 'competition' && keyword.trim() === search ? loadCompetitions : null);
  const loadCompetition = useCallback((signal: AbortSignal) => discovery.getCompetition(competitionId!, signal), [discovery, competitionId]);
  const competition = useResource(!forExistingTeam && !proposing && competitionId ? loadCompetition : null);

  const loadTeams = useCallback(async (cursor: string | undefined, signal: AbortSignal) => {
    const page = await api.myTeams(cursor, signal, 'CAPTAIN');
    return { ...page, items: page.items.map((item) => ({ ...item, id: item.team.id })) };
  }, [api]);
  const teams = usePages(forExistingTeam && !teamId ? loadTeams : null);
  const loadTeam = useCallback(async (signal: AbortSignal) => {
    const team = await api.team(teamId!, signal);
    const registrationDeadline = await loadTeamDeadline(team, discovery, signal);
    return { ...team, registrationDeadline };
  }, [api, teamId, discovery]);
  const team = useResource(forExistingTeam && teamId ? loadTeam : null);
  const selectedTeam = team.result.status === 'ready' ? team.result.data : undefined;
  const selectedCompetition = competition.result.status === 'ready' ? competition.result.data : undefined;
  const registrationDeadline = forExistingTeam
    ? selectedTeam?.registrationDeadline : selectedCompetition?.registrationDeadlineAt;
  const minimum = Math.max(2, selectedCompetition?.minTeamSize ?? 2);
  const maximum = Math.min(32767, selectedCompetition?.maxTeamSize ?? 32767);
  const fixedSize = minimum === maximum ? minimum : undefined;
  const size = fixedSize ?? integer(teamSize);
  const validSize = size >= minimum && size <= maximum;
  const available = forExistingTeam ? selectedTeam?.availableToPublish
    : (proposing || selectedCompetition) && validSize ? size - 1 : undefined;

  function validate() {
    let target: PublishTarget | undefined;
    let selection: Omit<Preview, 'input'> | undefined;
    const errors: FieldErrors = {};
    if (forExistingTeam) {
      if (!selectedTeam || selectedTeam.membership.role !== 'CAPTAIN') {
        errors.team = 'Chọn đội bạn đang quản lý.';
      } else if (!['VERIFIED', 'PENDING_VERIFICATION'].includes(selectedTeam.team.competition.verificationStatus)) {
        errors.team = 'Cuộc thi của đội hiện không thể tuyển thêm.';
      } else {
        target = { teamId: selectedTeam.team.id };
        selection = { teamName: selectedTeam.team.name, competition: selectedTeam.team.competition };
      }
    } else {
      const name = teamName.trim();
      if (!name || Array.from(name).length > 100) errors.teamName = 'Nhập tên đội, tối đa 100 ký tự.';
      if (maximum < minimum) errors.competition = 'Quy mô cuộc thi không cho phép lập đội trên Multition.';
      else if (!validSize) {
        const range = maximum === 32767 && !(size > maximum) ? `ít nhất ${minimum}`
          : `từ ${minimum} đến ${maximum.toLocaleString('vi-VN')}`;
        errors.teamSize = `Nhập ${range} người, tính cả trưởng đội.`;
      }
      const newTeam = { name, targetTeamSize: size };
      if (selectedCompetition) {
        target = { newTeam: { ...newTeam, competitionId: selectedCompetition.id } };
      } else if (proposing) {
        const proposed = parseProposal(proposal);
        if ('errors' in proposed) Object.assign(errors, proposed.errors);
        else target = { newTeam: { ...newTeam, competitionProposal: proposed.proposal } };
      } else {
        errors.competition = 'Chọn một cuộc thi hoặc gửi đề xuất.';
      }
      selection = { teamName: name, competition: selectedCompetition };
    }

    const parsed = parsePost(fields, available, { registrationDeadline });
    if ('errors' in parsed) Object.assign(errors, parsed.errors);
    else if (target && selection && !Object.keys(errors).length) {
      return { preview: { input: { ...target, post: parsed.post }, ...selection } };
    }
    return { errors };
  }

  function review() {
    setError(undefined);
    operation.clearError();
    const validated = validate();
    setShowErrors(!validated.preview);
    if (!validated.preview) return validated.errors;
    setPreview(validated.preview);
    setStage('preview');
  }

  async function publish() {
    if (!preview || operation.pending || saved) return;
    if (attempt.current && Date.now() - attempt.current.startedAt >= publishRetryMs) {
      setRetryExpired(true);
      setError('Đã quá 24 giờ để thử lại. Kiểm tra mục Quản lý bài tuyển trước khi bắt đầu yêu cầu mới.');
      return;
    }
    const request = attempt.current ?? { key: uuid.v4(), preview, startedAt: Date.now() };
    attempt.current = request;
    change({ attempt: request });
    const result = await operation.run(() => api.publishPost(request.preview.input, request.key));
    if (!result) return;
    if ('data' in result) {
      attempt.current = undefined;
      setUnconfirmed(false);
      setSaved(result.data);
      saveDraft();
    } else {
      const cause = result.cause;
      setUnconfirmed(uncertain(cause));
      if (uncertain(cause)) return;
      attempt.current = undefined;
      if (cause instanceof ApiError && cause.code === 'COMPETITION_ALREADY_EXISTS' && cause.resource?.kind === 'COMPETITION') {
        change({ attempt: undefined, competitionId: cause.resource.id, proposing: false });
        setStage('form');
      } else {
        change({ attempt: undefined });
        if (cause instanceof ApiError && [403, 404, 409, 422].includes(cause.status)) {
          if (forExistingTeam) team.retry();
          else if (cause.status === 422) competition.retry();
          if (cause.status === 422) setShowErrors(true);
          if (cause.code === 'ALREADY_IN_TEAM') teams.retry();
          setStage('form');
        }
      }
    }
  }

  function reset() {
    attempt.current = undefined;
    operation.clearError();
    setStage('form');
    saveDraft();
    setPreset(initialCompetitionId);
    setKeyword('');
    setPreview(undefined);
    setShowErrors(false);
    setSaved(undefined);
    setError(undefined);
    setUnconfirmed(false);
    setRetryExpired(false);
  }

  return { stage, setStage, fields, registrationDeadline, change, forExistingTeam, teamName, teamSize, fixedSize, available,
    teamId, competitionId, proposing, proposal, storageFailed, hasDraft: !!stored,
    keyword, setKeyword, competitions, competition, selectedCompetition, teams, team, selectedTeam,
    review, preview, publish, saved, reset, error, unconfirmed, retryExpired,
    fieldErrors: showErrors ? validate().errors : undefined, ...operation };
}

// Team references do not carry the registration deadline. Proposals are private
// until verified and cannot be fetched through the competition catalog.
async function loadTeamDeadline(team: Team, discovery: ReturnType<typeof useDiscoveryApi>, signal: AbortSignal) {
  const reference = team.team.competition;
  if (reference.verificationStatus !== 'VERIFIED') return null;
  return (await discovery.getCompetition(reference.id, signal)).registrationDeadlineAt;
}

export function useManagedPost(teamId?: string, postId?: string) {
  const discovery = useDiscoveryApi();
  const { api } = useApplicationsSource();
  const load = useCallback(async (signal: AbortSignal) => {
    if (!teamId || !postId) throw new ApiError(404, 'NOT_FOUND');
    const team = await api.team(teamId, signal);
    if (team.membership.role !== 'CAPTAIN') throw new ApiError(403, 'FORBIDDEN');
    let cursor: string | undefined;
    do {
      const page = await api.managedPosts(teamId, cursor, signal);
      const post = page.items.find((item) => item.id === postId);
      if (post) return { team, post, registrationDeadline: await loadTeamDeadline(team, discovery, signal) };
      cursor = page.nextCursor ?? undefined;
    } while (cursor);
    throw new ApiError(404, 'NOT_FOUND');
  }, [api, discovery, teamId, postId]);
  return useResource(load, true);
}

export function useEditPostViewModel(current: ManagedPost, team: Team, refresh: () => void, saved: () => void,
  registrationDeadline: string | null) {
  const { api } = useApplicationsSource();
  const [initialDeadline] = useState(registrationDeadline);
  const draft = useRecruitmentDraft<{ fields: PostFields; base?: PostFields; updatedAt: string }>(`edit:${current.id}`);
  const stored = draft.stored;
  const hasDraft = !!stored && (!!stored.base || stored.updatedAt === current.updatedAt);
  const base = existingFields(current);
  const fields = hasDraft ? mergePostDraft(current, stored.base ?? base, stored.fields) : base;
  const [showErrors, setShowErrors] = useState(false);
  const operation = useOperation(refresh);
  const available = team.availableToPublish + current.slotsRemaining;
  const locked = current.hasApplications;
  const parsed = parsePost(fields, available, { original: current, locked, registrationDeadline });

  async function save() {
    if (current.status !== 'OPEN' || team.membership.role !== 'CAPTAIN') return;
    setShowErrors('errors' in parsed);
    if ('errors' in parsed) return parsed.errors;
    const changes = postChanges(parsed.post, current, locked);
    if (Object.keys(changes).length) {
      const result = await operation.run(() => api.editPost(current.id, changes), { refreshOnSuccess: false });
      if (!result || !('data' in result)) {
        if (result?.cause instanceof ApiError && result.cause.status === 422) {
          setShowErrors(true);
          refresh();
        }
        return;
      }
    }
    draft.save();
    saved();
  }

  return { fields, locked, save, available, hasDraft, deadlineChanged: initialDeadline !== registrationDeadline, storageFailed: draft.storageFailed,
    reset: () => { draft.save(); setShowErrors(false); operation.clearError(); },
    setFields: (fields: PostFields) => draft.save({ fields, base, updatedAt: current.updatedAt }),
    fieldErrors: showErrors && 'errors' in parsed ? parsed.errors : undefined, ...operation };
}
