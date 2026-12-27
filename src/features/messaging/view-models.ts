import { useFocusEffect, useNavigation } from 'expo-router';
import { uuid } from 'expo-modules-core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useApplicationsSource } from '@/features/applications/source';
import { uncertain, useOperation } from '@/features/applications/view-models';
import { usePages, useRefreshOnFocus, useResource } from '@/features/discovery/queries';
import { useDiscoveryApi } from '@/features/discovery/source';
import { ApiError } from '@/lib/api';

import {
  sendMessageWithConfirmation, type Conversation, type Decision, type Direction, type InboxNotification, type Message,
  type MessagingApi, type Opening, type Target,
} from './api';
import { findConversations, mergeMessages, syncHistory } from './history';

export function unavailable(error: unknown) {
  return error instanceof ApiError && [401, 403, 404].includes(error.status);
}

export function requireId(id?: string) {
  if (!id) throw new ApiError(404, 'NOT_FOUND');
  return id;
}

function usePollWhileFocused(refresh: () => void, enabled: boolean, interval: number) {
  useFocusEffect(useCallback(() => {
    if (!enabled) return;
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') refresh();
    }, interval);
    return () => clearInterval(timer);
  }, [enabled, interval, refresh]));
}

const emptyUnread = { conversationIds: [], requestIds: [] };

export function useMessagingUnread() {
  const { api } = useApplicationsSource();
  const load = useCallback((signal: AbortSignal) => api.unreadMessaging(signal), [api]);
  const query = useResource(load, true);
  useRefreshOnFocus(query.retry);
  usePollWhileFocused(query.retry, true, 10_000);
  return query.result.status === 'ready' ? query.result.data : emptyUnread;
}

export function useConversationsViewModel() {
  const { api } = useApplicationsSource();
  const [search, setSearch] = useState('');
  const term = search.trim().toLocaleLowerCase('vi');
  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(term), 300);
    return () => clearTimeout(timer);
  }, [term]);
  const load = useCallback((cursor: string | undefined, signal: AbortSignal) =>
    findConversations(api, debounced, cursor, signal), [api, debounced]);
  const pages = usePages(term === debounced ? load : null, true);
  useRefreshOnFocus(pages.retry);
  usePollWhileFocused(pages.retry, !term, 10_000);
  const unread = useMessagingUnread();
  return { pages, search, setSearch, unread };
}

export function useRequestsViewModel() {
  const { api } = useApplicationsSource();
  const [direction, setDirection] = useState<NonNullable<Direction>>('RECEIVED');
  const load = useCallback((cursor: string | undefined, signal: AbortSignal) => api.chatRequests(direction, cursor, signal),
    [api, direction]);
  const pages = usePages(load, true);
  useRefreshOnFocus(pages.retry);
  const unread = useMessagingUnread();
  return { pages, direction, setDirection, unread };
}

export function useRequestViewModel(id?: string) {
  const { api } = useApplicationsSource();
  const load = useCallback(async (signal: AbortSignal) => {
    const [request, me] = await Promise.all([api.chatRequest(requireId(id), signal), api.me(signal)]);
    return { request, received: request.recipient.id === me.userId };
  }, [api, id]);
  const query = useResource(load, true);
  useRefreshOnFocus(query.retry);
  const ready = query.result.status === 'ready' ? query.result.data : undefined;
  const receivedId = ready?.received && ready.request.status === 'PENDING' ? ready.request.id : undefined;
  usePollWhileFocused(query.retry, ready?.request.status === 'PENDING', 5_000);
  useEffect(() => {
    if (receivedId) void api.readChatRequest(receivedId).catch(() => undefined);
  }, [api, receivedId]);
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

function limitMessage(value: string) {
  return value.length <= 2000 ? value : Array.from(value).slice(0, 2000).join('');
}

const sendRetryWindowMs = 86_400_000;

function useSend<TInput, T>(send: (input: TInput, key: string, startedAt: number) => Promise<T>, refresh: () => void) {
  const [text, setDraft] = useState('');
  const [retrying, setRetrying] = useState(false);
  const [expired, setExpired] = useState(false);
  const attempt = useRef<{ key: string; input: TInput; draft: string; startedAt: number } | null>(null);
  const operation = useOperation();
  function reset(sentDraft?: string) {
    attempt.current = null;
    setRetrying(false);
    setDraft((current) => sentDraft === undefined || current === sentDraft ? '' : current);
    setExpired(false);
    operation.clearError();
  }
  async function submit(makeInput: (trimmed: string) => TInput, value = text) {
    const draft = limitMessage(value);
    const trimmed = draft.trim();
    if ((!attempt.current && !trimmed) || operation.pending) return;
    if (attempt.current && Date.now() - attempt.current.startedAt >= sendRetryWindowMs) {
      reset(attempt.current.draft);
      setExpired(true);
      refresh();
      return;
    }
    setExpired(false);
    const request = attempt.current ?? { key: uuid.v4(), input: makeInput(trimmed), draft, startedAt: Date.now() };
    attempt.current = request;
    const result = await operation.run(() => send(request.input, request.key, request.startedAt));
    if (!result) return;
    if ('data' in result) {
      reset(request.draft);
    } else if (uncertain(result.cause)) {
      setRetrying(true);
    } else {
      attempt.current = null;
      setRetrying(false);
    }
    return result;
  }
  const setText = (value: string) => setDraft(limitMessage(value));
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
    if ('data' in result) return result.data.conversationId
      ? { kind: 'CONVERSATION', id: result.data.conversationId } : { kind: 'CHAT_REQUEST', id: result.data.id };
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
  const navigation = useNavigation();
  const saved = useRef<Chat | undefined>(undefined);
  const request = useRef<AbortController | null>(null);
  const readThrough = useRef<string | undefined>(undefined);
  const [visibleHead, setVisibleHead] = useState<string>();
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

  // Polling can deliver a new message while the reader is browsing older ones.
  // Only acknowledge the newest message after the list actually displayed it.
  useFocusEffect(useCallback(() => {
    if (!chat || !visibleHead || chat.history.items[0]?.id !== visibleHead ||
      readThrough.current === visibleHead || AppState.currentState !== 'active') return;
    readThrough.current = visibleHead;
    void api.readConversation(chat.conversation.id, visibleHead).catch(() => {
      if (readThrough.current === visibleHead) readThrough.current = undefined;
    });
  }, [api, chat, visibleHead]));

  const send = useSend((text: string, key, startedAt) => sendMessageWithConfirmation(
    api, requireId(saved.current?.conversation.id), text, key,
    () => navigation.isFocused() && (AppState.currentState == null || AppState.currentState === 'active') &&
      Date.now() - startedAt < sendRetryWindowMs,
  ), load);
  async function submit(draft?: string) {
    if (!saved.current || blocked) return;
    const result = await send.submit((text) => text, draft);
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
  return { ...send, submit, chat, setVisibleHead, failure, sendFailure: send.failure, blocked, retry: () => void load(),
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
  const pages = usePages<InboxNotification, Awaited<ReturnType<MessagingApi['notifications']>>>(load, true);
  useRefreshOnFocus(pages.retry);
  const operation = useOperation(pages.retry);
  async function markRead(item: InboxNotification) {
    if (!item.readAt) await operation.run(() => api.markRead(item.id));
  }
  return { pages, unread, setUnread, markRead, remove: (id: string) => operation.run(() => api.deleteNotification(id)), ...operation,
    unreadCount: pages.result.status === 'ready' ? pages.result.data.unreadCount : undefined };
}
