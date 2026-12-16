import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { ApiError } from '@/lib/api';

import type { Page } from './api';

export function useRefreshOnFocus(refresh: () => void) {
  useFocusEffect(useCallback(() => {
    refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, [refresh]));
}

type Loader<T> = (signal: AbortSignal) => Promise<T>;
type Result<T> =
  | { status: 'loading' }
  | { status: 'ready'; data: T }
  | { status: 'error'; error: unknown };

export function useResource<T>(load: Loader<T> | null) {
  const [attempt, setAttempt] = useState(0);
  const [completed, setCompleted] = useState<{
    load: Loader<T>;
    attempt: number;
    result: Result<T>;
  }>();

  useEffect(() => {
    if (!load) return;
    const request = new AbortController();
    void load(request.signal).then(
      (data) => {
        if (!request.signal.aborted) setCompleted({ load, attempt, result: { status: 'ready', data } });
      },
      (error: unknown) => {
        if (!request.signal.aborted) setCompleted({ load, attempt, result: { status: 'error', error } });
      },
    );
    return () => request.abort();
  }, [load, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  const result: Result<T> = completed && completed.load === load && completed.attempt === attempt
    ? completed.result
    : { status: 'loading' };

  return { result, retry };
}

export function usePages<T extends { id: string }, Metadata extends object = object>(
  load: ((cursor: string | undefined, signal: AbortSignal) => Promise<Page<T> & Metadata>) | null,
) {
  const loadFirstPage = useCallback((signal: AbortSignal) => load!(undefined, signal), [load]);
  const { result, retry } = useResource(load ? loadFirstPage : null);
  const firstPage = result.status === 'ready' ? result.data : null;
  const requestRef = useRef<AbortController | null>(null);
  const [more, setMore] = useState<{
    firstPage: Page<T>;
    page: Page<T>;
    status: 'loading' | 'ready' | 'error';
    error?: unknown;
  }>();

  useEffect(() => () => {
    requestRef.current?.abort();
    requestRef.current = null;
  }, [firstPage]);

  const continuation = firstPage && more?.firstPage === firstPage ? more : undefined;
  const page = continuation?.page ?? firstPage;
  const loadMore = async () => {
    if (!load || !firstPage || !page?.nextCursor || requestRef.current) return;
    if (continuation?.error instanceof ApiError && continuation.error.code === 'INVALID_CURSOR') {
      retry();
      return;
    }
    const request = new AbortController();
    requestRef.current = request;
    setMore({ firstPage, page, status: 'loading' });
    try {
      const nextPage = await load(page.nextCursor, request.signal);
      if (request.signal.aborted) return;
      const items = new Map(page.items.map((item) => [item.id, item]));
      for (const item of nextPage.items) items.set(item.id, item);
      setMore({ firstPage, page: { items: [...items.values()], nextCursor: nextPage.nextCursor }, status: 'ready' });
    } catch (error) {
      if (!request.signal.aborted) setMore({ firstPage, page, status: 'error', error });
    } finally {
      if (requestRef.current === request) requestRef.current = null;
    }
  };

  return {
    result,
    retry,
    items: page?.items ?? [],
    hasMore: Boolean(page?.nextCursor),
    moreStatus: continuation?.status,
    loadMore,
  };
}
