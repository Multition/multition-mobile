import { uuid } from 'expo-modules-core';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { ManagedPost, PublishPostInput, Team } from '@/features/applications/api';
import { useApplicationsSource } from '@/features/applications/source';
import { actionError, uncertain, useOperation } from '@/features/applications/view-models';
import type { CompetitionReference } from '@/features/discovery/api';
import { usePages, useResource } from '@/features/discovery/queries';
import { useDiscoveryApi } from '@/features/discovery/source';
import { ApiError } from '@/lib/api';

import { blankPost, existingFields, integer, parsePost, parseProposal, postChanges, type Proposal } from './form';

type Stage = 'form' | 'competition' | 'preview';
type Preview = { input: PublishPostInput; teamName: string; competition?: CompetitionReference };
type PublishTarget = { teamId: string } | Pick<Extract<PublishPostInput, { newTeam: unknown }>, 'newTeam'>;
const blankProposal: Proposal = { title: '', organizerName: '', category: 'DESIGN', officialUrl: '' };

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

export function usePublishViewModel(initialTeamId?: string) {
  const { api } = useApplicationsSource();
  const discovery = useDiscoveryApi();
  const forExistingTeam = Boolean(initialTeamId);
  const [stage, setStage] = useState<Stage>('form');
  const [fields, setFields] = useState(blankPost);
  const [teamName, setTeamName] = useState('');
  const [teamSize, setTeamSize] = useState('');
  const [teamId, setTeamId] = useState(initialTeamId);
  const [competitionId, setCompetitionId] = useState<string>();
  const [proposing, setProposing] = useState(false);
  const [proposal, setProposal] = useState(blankProposal);
  const [keyword, setKeyword] = useState('');
  const [search, setSearch] = useState('');
  const [preview, setPreview] = useState<Preview>();
  const [saved, setSaved] = useState<ManagedPost>();
  const [error, setError] = useState<string>();
  const [unconfirmed, setUnconfirmed] = useState(false);
  const attempt = useRef<{ key: string; input: PublishPostInput; startedAt: number } | null>(null);
  const operation = useOperation();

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
  const loadTeam = useCallback((signal: AbortSignal) => api.team(teamId!, signal), [api, teamId]);
  const team = useResource(forExistingTeam && teamId ? loadTeam : null);
  const selectedTeam = team.result.status === 'ready' ? team.result.data : undefined;
  const selectedCompetition = competition.result.status === 'ready' ? competition.result.data : undefined;

  function review() {
    setError(undefined);
    operation.clearError();
    let selection: Omit<Preview, 'input'>;
    let target: PublishTarget;
    let available: number;
    if (forExistingTeam) {
      if (!selectedTeam || selectedTeam.membership.role !== 'CAPTAIN') return setError('Chọn đội bạn đang quản lý.');
      if (!['VERIFIED', 'PENDING_VERIFICATION'].includes(selectedTeam.team.competition.verificationStatus)) {
        return setError('Cuộc thi của đội hiện không thể tuyển thêm.');
      }
      selection = { teamName: selectedTeam.team.name, competition: selectedTeam.team.competition };
      target = { teamId: selectedTeam.team.id };
      available = selectedTeam.availableToPublish;
    } else {
      const name = teamName.trim();
      if (!name || Array.from(name).length > 100) return setError('Nhập tên đội (tối đa 100 ký tự).');
      const competition = proposing ? undefined : selectedCompetition;
      const size = integer(teamSize);
      const min = Math.max(2, competition?.minTeamSize ?? 2);
      const max = competition?.maxTeamSize;
      if (!(size >= min && size <= (max ?? Infinity))) {
        if (max === min) return setError(`Đội cần có đúng ${min} người, tính cả trưởng đội.`);
        return setError(`Nhập quy mô đội từ ${min}${max ? ` đến ${max}` : ''} người, tính cả trưởng đội.`);
      }
      const newTeam = { name, targetTeamSize: size };
      if (competition) {
        target = { newTeam: { ...newTeam, competitionId: competition.id } };
      } else if (proposing) {
        const proposed = parseProposal(proposal);
        if (!proposed) return setError('Nhập tên, ban tổ chức và link nguồn HTTPS hợp lệ của cuộc thi.');
        target = { newTeam: { ...newTeam, competitionProposal: proposed } };
      } else {
        return setError('Chọn cuộc thi đã xác minh hoặc nhập đề xuất.');
      }
      selection = { teamName: name, competition };
      available = size - 1;
    }
    const parsed = parsePost(fields, available);
    if ('error' in parsed) return setError(parsed.error);
    setPreview({ input: { ...target, post: parsed.post }, ...selection });
    setStage('preview');
  }

  async function publish() {
    if (!preview || operation.pending || saved) return;
    if (attempt.current && Date.now() - attempt.current.startedAt >= 24 * 60 * 60 * 1000) {
      setError('Đã quá 24 giờ để thử lại. Kiểm tra mục Quản lý bài tuyển trước khi bắt đầu yêu cầu mới.');
      return;
    }
    const request = attempt.current ?? { key: uuid.v4(), input: preview.input, startedAt: Date.now() };
    attempt.current = request;
    const result = await operation.run(() => api.publishPost(request.input, request.key));
    if (!result) return;
    if ('data' in result) {
      attempt.current = null;
      setUnconfirmed(false);
      setSaved(result.data);
    } else {
      const cause = result.cause;
      setUnconfirmed(uncertain(cause));
      if (uncertain(cause)) return;
      attempt.current = null;
      if (!(cause instanceof ApiError)) return;
      if (cause.code === 'COMPETITION_ALREADY_EXISTS' && cause.resource?.kind === 'COMPETITION') {
        setCompetitionId(cause.resource.id);
        setProposing(false);
        setStage('form');
      } else if ([403, 404, 409, 422].includes(cause.status)) {
        if (forExistingTeam) team.retry();
        if (cause.code === 'ALREADY_IN_TEAM') teams.retry();
        setStage('form');
      }
    }
  }

  function reset() {
    attempt.current = null;
    operation.clearError();
    setStage('form');
    setTeamId(initialTeamId);
    setTeamName('');
    setTeamSize('');
    setCompetitionId(undefined);
    setProposing(false);
    setProposal(blankProposal);
    setKeyword('');
    setFields(blankPost);
    setPreview(undefined);
    setSaved(undefined);
    setError(undefined);
    setUnconfirmed(false);
  }

  return { stage, setStage, fields, setFields, forExistingTeam, teamName, setTeamName, teamSize, setTeamSize,
    teamId, setTeamId, competitionId, setCompetitionId, proposing, setProposing, proposal, setProposal,
    keyword, setKeyword, competitions, competition, selectedCompetition, teams, team, selectedTeam,
    review, preview, publish, saved, reset, error, unconfirmed, ...operation };
}

export function useManagedPost(teamId?: string, postId?: string) {
  const { api } = useApplicationsSource();
  const load = useCallback(async (signal: AbortSignal) => {
    if (!teamId || !postId) throw new ApiError(404, 'NOT_FOUND');
    const team = await api.team(teamId, signal);
    if (team.membership.role !== 'CAPTAIN') throw new ApiError(403, 'FORBIDDEN');
    let cursor: string | undefined;
    do {
      const page = await api.managedPosts(teamId, cursor, signal);
      const post = page.items.find((item) => item.id === postId);
      if (post) return { team, post };
      cursor = page.nextCursor ?? undefined;
    } while (cursor);
    throw new ApiError(404, 'NOT_FOUND');
  }, [api, teamId, postId]);
  return useResource(load);
}

export function useEditPostViewModel(original: ManagedPost, current: ManagedPost, team: Team, refresh: () => void, saved: () => void) {
  const { api } = useApplicationsSource();
  const [fields, setFields] = useState(() => existingFields(original));
  const [error, setError] = useState<string>();
  const operation = useOperation(refresh);
  const available = team.availableToPublish + current.slotsRemaining;
  const locked = current.hasApplications;

  async function save() {
    if (current.status !== 'OPEN' || team.membership.role !== 'CAPTAIN') return;
    setError(undefined);
    const parsed = parsePost(fields, available, original, locked);
    if ('error' in parsed) return setError(parsed.error);
    const changes = postChanges(parsed.post, original, locked);
    if (!Object.keys(changes).length) return saved();
    const result = await operation.run(() => api.editPost(current.id, changes), { refreshOnSuccess: false });
    if (result && 'data' in result) saved();
  }

  return { fields, setFields, locked, error, save, available, ...operation };
}
