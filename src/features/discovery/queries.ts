import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { ApiError } from '@/lib/api';

import type { Page } from './api';

export function useRefreshOnFocus(refresh: () => void) {
  // The resource effect already loads on mount. Keep subsequent focus and resume refreshes.
  const focusedOnce = useRef(false);
  useFocusEffect(useCallback(() => {
    if (focusedOnce.current) refresh();
    focusedOnce.current = true;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, [refresh]));
}

type Loader<T> = (signal: AbortSignal) => Promise<T>;
type Ready<T> = { status: 'ready'; data: T };
type Result<T> =
  | { status: 'loading' }
  | Ready<T>
  | { status: 'error'; error: unknown };

export function useResource<T>(load: Loader<T> | null, retainOnRefresh = false) {
  const [attempt, setAttempt] = useState(0);
  const [completed, setCompleted] = useState<{
    load: Loader<T>;
    attempt: number;
    result: Result<T>;
    lastReady?: Ready<T>;
  }>();

  useEffect(() => {
    if (!load) return;
    const request = new AbortController();
    void load(request.signal).then(
      (data) => {
        if (!request.signal.aborted) {
          const result: Ready<T> = { status: 'ready', data };
          setCompleted({ load, attempt, result, lastReady: result });
        }
      },
      (error: unknown) => {
        if (!request.signal.aborted) setCompleted((previous) => ({
          load, attempt, result: { status: 'error', error },
          lastReady: previous?.load === load && !(error instanceof ApiError && [401, 403, 404, 410].includes(error.status))
            ? previous.lastReady : undefined,
        }));
      },
    );
    return () => request.abort();
  }, [load, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  const previous = completed?.load === load ? completed : undefined;
  const current = previous?.attempt === attempt ? previous.result : undefined;
  const retained = retainOnRefresh ? previous?.lastReady : undefined;
  const result: Result<T> = current?.status === 'ready' ? current : retained ?? current ?? { status: 'loading' };

  return { result, retry, refreshing: !!retained && !current,
    refreshError: retained && current?.status === 'error' ? current.error : undefined };
}

export function usePages<T extends { id: string }, Metadata extends object = object>(
  load: ((cursor: string | undefined, signal: AbortSignal) => Promise<Page<T> & Metadata>) | null,
  retainOnRefresh = false,
) {
  const depth = useRef<{ load: typeof load; count: number } | undefined>(undefined);
  const loadFirstPage = useCallback(async (signal: AbortSignal) => {
    const page = await load!(undefined, signal);
    if (!retainOnRefresh) return page;

    // Rebuild the loaded pages from one cursor chain before swapping visible results.
    const target = depth.current?.load === load ? depth.current.count : 1;
    const items = new Map(page.items.map((item) => [item.id, item]));
    let cursor = page.nextCursor;
    let count = 1;
    while (cursor && count < target && !signal.aborted) {
      const next = await load!(cursor, signal);
      for (const item of next.items) items.set(item.id, item);
      cursor = next.nextCursor;
      count += 1;
    }
    if (!signal.aborted) depth.current = { load, count };
    return { ...page, items: [...items.values()], nextCursor: cursor };
  }, [load, retainOnRefresh]);
  const { result, retry: reload, refreshing, refreshError } = useResource(load ? loadFirstPage : null, retainOnRefresh);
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
  const retry = useCallback(() => {
    if (retainOnRefresh && requestRef.current) {
      requestRef.current.abort();
      requestRef.current = null;
      setMore((current) => current?.status === 'loading' ? { ...current, status: 'ready' } : current);
    }
    reload();
  }, [reload, retainOnRefresh]);
  const loadMore = async () => {
    if (!load || !firstPage || !page?.nextCursor || requestRef.current || refreshing) return;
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
      if (retainOnRefresh && depth.current?.load === load) depth.current.count += 1;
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
    refreshing,
    refreshError,
    items: page?.items ?? [],
    hasMore: Boolean(page?.nextCursor),
    moreStatus: refreshing ? 'loading' as const : continuation?.status,
    loadMore,
  };
}
