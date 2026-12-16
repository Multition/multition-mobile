import { useFocusEffect } from 'expo-router';
import { uuid } from 'expo-modules-core';
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useApplicationsSource } from '@/features/applications/source';
import { uncertain, useOperation } from '@/features/applications/view-models';
import { usePages, useRefreshOnFocus, useResource } from '@/features/discovery/queries';
import { useDiscoveryApi } from '@/features/discovery/source';
import { ApiError } from '@/lib/api';

import type { Conversation, Decision, Direction, InboxNotification, Message, MessagingApi, Opening, Target } from './api';
import { mergeMessages, syncHistory } from './history';

export function unavailable(error: unknown) {
  return error instanceof ApiError && [401, 403, 404].includes(error.status);
}

export function requireId(id?: string) {
  if (!id) throw new ApiError(404, 'NOT_FOUND');
  return id;
}

export function useConversationsViewModel() {
  const { api } = useApplicationsSource();
  const [search, setSearch] = useState('');
  const load = useCallback((cursor: string | undefined, signal: AbortSignal) => api.conversations(cursor, signal), [api]);
  const pages = usePages(load);
  useRefreshOnFocus(pages.retry);
  const term = search.trim().toLocaleLowerCase('vi');
  const items = pages.items.filter((item) => conversationName(item).toLocaleLowerCase('vi').includes(term));
  return { pages: { ...pages, items }, search, setSearch };
}

export function conversationName(item: Conversation) {
  return item.team?.name ?? item.peer?.displayName ?? 'Cuộc trò chuyện';
}

export function useRequestsViewModel() {
  const { api } = useApplicationsSource();
  const [direction, setDirection] = useState<NonNullable<Direction>>('RECEIVED');
  const load = useCallback((cursor: string | undefined, signal: AbortSignal) => api.chatRequests(direction, cursor, signal),
    [api, direction]);
  const pages = usePages(load);
  useRefreshOnFocus(pages.retry);
  return { pages, direction, setDirection };
}

export function useRequestViewModel(id?: string) {
  const { api } = useApplicationsSource();
  const load = useCallback(async (signal: AbortSignal) => {
    const [request, me] = await Promise.all([api.chatRequest(requireId(id), signal), api.me(signal)]);
    return { request, received: request.recipient.id === me.userId };
  }, [api, id]);
  const query = useResource(load);
  useRefreshOnFocus(query.retry);
  const operation = useOperation();
  async function decide(decision: Decision) {
    const result = await operation.run(() => api.decideChatRequest(requireId(id), decision));
    if (!result) return;
    if ('data' in result) {
      query.retry();
      return result.data;
    }
    if (result.cause instanceof ApiError && [401, 403, 404, 409].includes(result.cause.status)) query.retry();
  }
  return { query, decide, ...operation };
}

function useSend<TInput, T>(send: (input: TInput, key: string) => Promise<T>, refresh: () => void) {
  const [text, setDraft] = useState('');
  const [retrying, setRetrying] = useState(false);
  const [expired, setExpired] = useState(false);
  const attempt = useRef<{ key: string; input: TInput; startedAt: number } | null>(null);
  const operation = useOperation();
  function reset() {
    attempt.current = null;
    setRetrying(false);
    setDraft('');
    setExpired(false);
    operation.clearError();
  }
  async function submit(makeInput: (trimmed: string) => TInput) {
    if (!text.trim() || operation.pending) return;
    if (attempt.current && Date.now() - attempt.current.startedAt >= 86_400_000) {
      reset();
      setExpired(true);
      refresh();
      return;
    }
    setExpired(false);
    const request = attempt.current ?? { key: uuid.v4(), input: makeInput(text.trim()), startedAt: Date.now() };
    attempt.current = request;
    const result = await operation.run(() => send(request.input, request.key));
    if (!result) return;
    if ('data' in result) {
      reset();
    } else if (uncertain(result.cause)) {
      setRetrying(true);
    } else {
      attempt.current = null;
      setRetrying(false);
    }
    return result;
  }
  const setText = (value: string) => setDraft(value.length <= 2000 ? value : Array.from(value).slice(0, 2000).join(''));
  return { text, setText, retrying, pending: operation.pending, failure: operation.failure, expired, submit, reset };
}

export function useOpeningViewModel(recipientId?: string, recruitmentPostId?: string) {
  const { api, demo } = useApplicationsSource();
  const discovery = useDiscoveryApi();
  const load = useCallback(async (signal: AbortSignal) => {
    const id = requireId(recipientId);
    const [me, recipient] = await Promise.all([
      api.me(signal),
      recruitmentPostId
        ? discovery.getPost(recruitmentPostId, signal).then(({ captain }) => captain)
        : api.profile(id, signal).then((profile) => ({ id: profile.userId, displayName: profile.data.displayName })),
    ]);
    if (recipient.id !== id) throw new ApiError(404, 'NOT_FOUND');
    return { name: recipient.displayName, isSelf: me.userId === id };
  }, [api, discovery, recipientId, recruitmentPostId]);
  const query = useResource(load);
  const send = useSend((input: Opening, key) => api.sendChatRequest(input, key), query.retry);
  async function submit(): Promise<Target | undefined> {
    const result = await send.submit((text) => ({ recipientId: requireId(recipientId), recruitmentPostId, text }));
    if (!result) return;
    if ('data' in result) return { kind: 'CHAT_REQUEST', id: result.data.id };
    const error = result.cause;
    if (error instanceof ApiError && ['CHAT_REQUEST_PENDING', 'DIRECT_CONVERSATION_EXISTS'].includes(error.code ?? '')) {
      return error.resource;
    }
  }
  return { ...send, submit, query, loseNextResponse: demo?.loseNextResponse };
}

type History = Awaited<ReturnType<MessagingApi['messages']>>;
type Chat = { userId: string; conversation: Conversation; history: History; sent: Message[] };

export function useConversationViewModel(conversationId?: string, teamId?: string) {
  const { api, demo } = useApplicationsSource();
  const saved = useRef<Chat | undefined>(undefined);
  const request = useRef<AbortController | null>(null);
  const [chat, setChat] = useState<Chat>();
  const [failure, setFailure] = useState<{ cause: unknown }>();
  const [olderLoading, setOlderLoading] = useState(false);
  const [olderFailure, setOlderFailure] = useState<{ cause: unknown }>();
  const [blocked, setBlocked] = useState(false);

  const clear = useCallback(() => {
    saved.current = undefined;
    setChat(undefined);
    setBlocked(true);
    setOlderFailure(undefined);
    request.current?.abort();
  }, []);

  const load = useCallback(async (older = false, resetHistory = false) => {
    if (request.current || (AppState.currentState && AppState.currentState !== 'active')) return;
    const previous = saved.current;
    if (older && !previous?.history.nextCursor) return;
    const controller = new AbortController();
    const { signal } = controller;
    request.current = controller;
    if (older || resetHistory) {
      setOlderLoading(true);
      setOlderFailure(undefined);
    }
    try {
      const id = conversationId ?? (teamId ? (await api.team(teamId, signal)).conversationId : requireId());
      const [conversation, userId] = await Promise.all([
        api.conversation(id, signal), previous?.userId ?? api.me(signal).then((me) => me.userId),
      ]);
      const fetchPage = (cursor?: string) => api.messages(id, cursor, signal);
      const history = older && previous?.history.nextCursor
        ? await fetchPage(previous.history.nextCursor).then((page) => ({
          items: mergeMessages(previous.history.items, page.items), nextCursor: page.nextCursor,
        }))
        : await syncHistory(fetchPage, resetHistory ? undefined : previous?.history);
      if (signal.aborted) return;
      const next = { conversation, userId, history, sent: saved.current?.sent.filter((item) =>
        !history.items.some(({ id }) => id === item.id)) ?? [] };
      saved.current = next;
      setChat(next);
      setBlocked(false);
      setFailure(undefined);
    } catch (cause) {
      if (signal.aborted) return;
      if (unavailable(cause)) {
        clear();
        setFailure({ cause });
      } else if (older || resetHistory) {
        setOlderFailure({ cause });
      } else {
        setFailure({ cause });
      }
    } finally {
      if (request.current === controller) request.current = null;
      if (older || resetHistory) setOlderLoading(false);
    }
  }, [api, clear, conversationId, teamId]);

  useFocusEffect(useCallback(() => {
    void load();
    const timer = setInterval(() => void load(), 5_000);
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') void load();
      else {
        request.current?.abort();
        request.current = null;
      }
    });
    return () => {
      clearInterval(timer);
      listener.remove();
      request.current?.abort();
      request.current = null;
    };
  }, [load]));

  const send = useSend((text: string, key) =>
    api.sendMessage(requireId(saved.current?.conversation.id), { text }, key), load);
  async function submit() {
    if (!saved.current || blocked) return;
    const result = await send.submit((text) => text);
    if (!result) return;
    if ('cause' in result) {
      if (unavailable(result.cause)) {
        clear();
        send.reset();
        setFailure({ cause: result.cause });
      }
      return;
    }
    if (!saved.current) return;
    const next = { ...saved.current, sent: mergeMessages([result.data], saved.current.sent) };
    saved.current = next;
    setChat(next);
  }
  return { ...send, submit, chat, failure, sendFailure: send.failure, blocked, retry: () => void load(),
    items: chat ? mergeMessages(chat.sent, chat.history.items) : [], olderLoading, olderFailure,
    loadOlder: () => {
      const invalidCursor = olderFailure?.cause instanceof ApiError && olderFailure.cause.code === 'INVALID_CURSOR';
      void load(!invalidCursor, invalidCursor);
    },
    loseNextResponse: demo?.loseNextResponse };
}

export function useNotificationsViewModel() {
  const { api } = useApplicationsSource();
  const [unread, setUnread] = useState(false);
  const load = useCallback((cursor: string | undefined, signal: AbortSignal) =>
    api.notifications(unread, cursor, signal), [api, unread]);
  const pages = usePages<InboxNotification, Awaited<ReturnType<MessagingApi['notifications']>>>(load);
  useRefreshOnFocus(pages.retry);
  const operation = useOperation(pages.retry);
  async function markRead(item: InboxNotification) {
    if (!item.readAt) await operation.run(() => api.markRead(item.id));
  }
  return { pages, unread, setUnread, markRead, ...operation,
    unreadCount: pages.result.status === 'ready' ? pages.result.data.unreadCount : undefined };
}
