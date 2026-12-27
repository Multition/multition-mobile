import { useCallback, useEffect, useState } from 'react';
import { Linking } from 'react-native';

import { ApiError } from '@/lib/api';

import type { Category } from './api';
import { usePages, useRefreshOnFocus, useResource } from './queries';
import { useDiscoveryApi } from './source';

function useCompetitionClock() {
  const [currentTime, setCurrentTime] = useState(Date.now);
  const refresh = useCallback(() => setCurrentTime(Date.now()), []);
  useRefreshOnFocus(refresh);
  return currentTime;
}

export function useHomeViewModel() {
  const api = useDiscoveryApi();
  const currentTime = useCompetitionClock();
  const [category, setCategory] = useState<Category>();
  const load = useCallback((cursor: string | undefined, signal: AbortSignal) =>
    api.listCompetitions({ featured: true, category, cursor }, signal), [api, category]);

  const competitions = usePages(load, true);
  useRefreshOnFocus(competitions.retry);
  return { category, setCategory, competitions, currentTime };
}

export type SearchTab = 'teams' | 'competitions';

export function useSearchViewModel(initialKeyword = '') {
  const api = useDiscoveryApi();
  const currentTime = useCompetitionClock();
  const [tab, setTab] = useState<SearchTab>('teams');
  const [keyword, setKeyword] = useState(initialKeyword);
  const trimmed = keyword.trim();
  const [debounced, setDebounced] = useState(trimmed);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(trimmed), 300);
    return () => clearTimeout(timer);
  }, [trimmed]);

  const q = debounced || undefined;
  const loadCompetitions = useCallback((cursor: string | undefined, signal: AbortSignal) =>
    api.listCompetitions({ q, cursor }, signal), [api, q]);
  const loadPosts = useCallback((cursor: string | undefined, signal: AbortSignal) =>
    api.listPosts({ q, cursor }, signal), [api, q]);
  const competitions = usePages(trimmed === debounced && tab === 'competitions' ? loadCompetitions : null, true);
  useRefreshOnFocus(competitions.retry);
  const settled = trimmed === debounced;
  const posts = usePages(settled && tab === 'teams' ? loadPosts : null, true);
  useRefreshOnFocus(posts.retry);

  return {
    tab,
    setTab,
    keyword,
    setKeyword,
    competitions,
    posts,
    currentTime,
  };
}

export function useCompetitionViewModel(id: string | undefined) {
  const api = useDiscoveryApi();
  const [linkError, setLinkError] = useState(false);
  const load = useCallback(async (signal: AbortSignal) => {
    if (!id) throw new ApiError(404, 'NOT_FOUND');
    return api.getCompetition(id, signal);
  }, [api, id]);
  const competition = useResource(load);
  useRefreshOnFocus(competition.retry);
  const verifiedId = competition.result.status === 'ready' ? competition.result.data.id : undefined;
  const loadPosts = useCallback(async (cursor: string | undefined, signal: AbortSignal) => {
    const page = await api.listPosts({ competitionId: verifiedId, cursor }, signal);
    return { ...page, items: page.items.filter((post) => post.competition.id === verifiedId) };
  }, [api, verifiedId]);
  const posts = usePages(verifiedId ? loadPosts : null);

  async function openOfficialSource() {
    if (competition.result.status !== 'ready') return;
    setLinkError(false);
    try {
      const url = new URL(competition.result.data.officialUrl);
      if (url.protocol !== 'https:') throw new Error('Invalid official URL');
      await Linking.openURL(url.href);
    } catch {
      setLinkError(true);
    }
  }

  return { competition, posts, openOfficialSource, linkError };
}

export function useRecruitmentViewModel(id: string | undefined, retainOnRefresh = false) {
  const api = useDiscoveryApi();
  const load = useCallback(async (signal: AbortSignal) => {
    if (!id) throw new ApiError(404, 'NOT_FOUND');
    return api.getPost(id, signal);
  }, [api, id]);

  const post = useResource(load, retainOnRefresh);
  useRefreshOnFocus(post.retry);
  return post;
}
