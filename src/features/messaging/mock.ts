import { ApiError } from '../../lib/api';

import type { ChatRequest, Conversation, Decision, InboxNotification, Message, MessagingApi, Target, User } from './api';

type DemoTeam = {
  id: string;
  name: string;
  conversationId: string;
  captain: User;
  members: User[];
  createdAt: string;
};

const notFound = () => { throw new ApiError(404, 'NOT_FOUND'); };
const conflict = (code: ApiError['code'], target?: Target) => { throw new ApiError(409, code, undefined, target); };
const now = () => new Date(Date.now()).toISOString();

function page<T extends { id: string }>(items: T[], cursor?: string) {
  const index = cursor === undefined ? -1 : items.findIndex(({ id }) => id === cursor);
  if (cursor !== undefined && index < 0) throw new ApiError(400, 'INVALID_CURSOR');
  const entries = items.slice(index + 1, index + 21);
  return { items: entries, nextCursor: index + 1 + entries.length < items.length ? entries.at(-1)!.id : null };
}

export function createMessagingMock(id: () => string, teams: () => DemoTeam[], users: () => User[]) {
  const requests: ChatRequest[] = [];
  const messages = new Map<string, Message[]>();
  const decisions = new Map<string, { decision: Decision; date: number }>();
  const inbox = new Map<string, InboxNotification[]>();
  const dismissed = new Set<string>();
  const notificationMessageIds = new Map<string, string>();
  const sent = new Map<string, { payload: string; id: string; at: number }>();

  function notify(userId: string, type: InboxNotification['type'], target: Target, actor: User | null, messageId?: string) {
    const notificationId = id();
    inbox.set(userId, [{ id: notificationId, type, target, actor, createdAt: now(), readAt: null }, ...inbox.get(userId) ?? []]);
    if (messageId) notificationMessageIds.set(notificationId, messageId);
  }

  function visibleRequest(requestId: string, user: User) {
    return requests.find((item) => item.id === requestId && [item.sender.id, item.recipient.id].includes(user.id)) ?? notFound();
  }

  function visibleConversation(conversationId: string, user: User) {
    const team = teams().find((item) => item.conversationId === conversationId);
    if (team?.members.some((item) => item.id === user.id)) {
      if (!messages.has(conversationId)) {
        messages.set(conversationId, [{ id: id(), conversationId, sender: team.captain,
          text: 'Chào mừng mọi người vào đội!', createdAt: team.createdAt }]);
      }
      return { kind: 'TEAM', team: { id: team.id, name: team.name }, peer: null,
        recipients: team.members, createdAt: team.createdAt } as const;
    }
    const direct = requests.find((item) => item.conversationId === conversationId &&
      [item.sender.id, item.recipient.id].includes(user.id));
    if (!direct) return notFound();
    return { kind: 'DIRECT', team: null, peer: direct.sender.id === user.id ? direct.recipient : direct.sender,
      recipients: [direct.sender, direct.recipient], createdAt: direct.createdAt } as const;
  }

  function summary(conversationId: string, user: User): Conversation {
    const { kind, team, peer, createdAt } = visibleConversation(conversationId, user);
    const lastMessage = messages.get(conversationId)?.[0] ?? null;
    return { id: conversationId, kind, team, peer, lastMessage, updatedAt: lastMessage?.createdAt ?? createdAt };
  }

  function validate(text: string) {
    if (!text.trim() || Array.from(text.trim()).length > 2000) throw new ApiError(422, 'VALIDATION_FAILED');
  }

  function replay(key: string, payload: string) {
    const record = sent.get(key);
    if (!record || Date.now() - record.at >= 86_400_000) return undefined;
    if (payload !== record.payload) conflict('IDEMPOTENCY_KEY_REUSED');
    return record.id;
  }

  function createRequest(sender: User, recipient: User, text: string, postId?: string) {
    const request: ChatRequest = { id: id(), sender, recipient, text, recruitmentPostId: postId ?? null,
      status: 'PENDING', conversationId: null, createdAt: now() };
    requests.unshift(request);
    notify(recipient.id, 'CHAT_REQUEST_RECEIVED', { kind: 'CHAT_REQUEST', id: request.id }, sender);
    return request;
  }

  function apiFor(user: User): MessagingApi {
    const conversationIds = () => [
      ...teams().filter((team) => team.members.some((member) => member.id === user.id)).map((team) => team.conversationId),
      ...requests.filter((item) => visiblePair(item, user)).flatMap((item) => item.conversationId ?? []),
    ];
    return {
      async conversations(cursor) {
        return page(conversationIds().map((value) => summary(value, user)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), cursor);
      },
      async conversation(conversationId) { return summary(conversationId, user); },
      async unreadMessaging() {
        const unread = inbox.get(user.id)?.filter((item) => !item.readAt) ?? [];
        const accessible = new Set(conversationIds());
        const pending = new Set(requests.filter((item) => item.status === 'PENDING' && item.recipient.id === user.id).map((item) => item.id));
        return {
          conversationIds: [...new Set(unread.filter((item) => item.type === 'MESSAGE_RECEIVED' && accessible.has(item.target.id))
            .map((item) => item.target.id))],
          requestIds: unread.filter((item) => item.type === 'CHAT_REQUEST_RECEIVED' && pending.has(item.target.id)).map((item) => item.target.id),
        };
      },
      async readConversation(conversationId, messageId) {
        visibleConversation(conversationId, user);
        const history = messages.get(conversationId) ?? [];
        const through = history.findIndex((item) => item.id === messageId);
        if (through < 0) return notFound();
        const readIds = new Set(history.slice(through).map((item) => item.id));
        for (const item of inbox.get(user.id) ?? []) {
          if (readIds.has(notificationMessageIds.get(item.id) ?? '')) item.readAt ??= now();
        }
      },
      async messages(conversationId, cursor) {
        visibleConversation(conversationId, user);
        return page(messages.get(conversationId) ?? [], cursor);
      },
      async sendMessage(conversationId, input, key) {
        const { recipients } = visibleConversation(conversationId, user);
        const history = messages.get(conversationId) ?? [];
        const scope = `${user.id}:${conversationId}:${key}`;
        const saved = replay(scope, input.text);
        if (saved) return history.find((message) => message.id === saved) ?? notFound();
        validate(input.text);
        const message = { id: id(), conversationId, sender: user, text: input.text.trim(), createdAt: now() };
        messages.set(conversationId, [message, ...history]);
        sent.set(scope, { payload: input.text, id: message.id, at: Date.now() });
        for (const recipient of recipients.filter((item) => item.id !== user.id)) {
          notify(recipient.id, 'MESSAGE_RECEIVED', { kind: 'CONVERSATION', id: conversationId }, user, message.id);
        }
        return message;
      },
      async chatRequests(direction, cursor) {
        return page(requests.filter((item) => direction === 'RECEIVED' ? item.recipient.id === user.id
          : direction === 'SENT' ? item.sender.id === user.id : visiblePair(item, user)).map((item) => ({ ...item })), cursor);
      },
      async chatRequest(requestId) { return { ...visibleRequest(requestId, user) }; },
      async readChatRequest(requestId) {
        if (visibleRequest(requestId, user).recipient.id !== user.id) return notFound();
        const item = inbox.get(user.id)?.find((entry) => entry.type === 'CHAT_REQUEST_RECEIVED' && entry.target.id === requestId);
        if (item) item.readAt ??= now();
      },
      async sendChatRequest(input, key) {
        const scope = `${user.id}:requests:${key}`;
        const payload = JSON.stringify([input.recipientId, input.text, input.recruitmentPostId]);
        const saved = replay(scope, payload);
        if (saved) return { ...visibleRequest(saved, user) };
        validate(input.text);
        const recipient = users().find((item) => item.id === input.recipientId) ?? notFound();
        if (recipient.id === user.id) conflict('CHAT_UNAVAILABLE');
        for (const previous of requests.filter((item) => visiblePair(item, user) && visiblePair(item, recipient))) {
          if (previous.conversationId) conflict('DIRECT_CONVERSATION_EXISTS', { kind: 'CONVERSATION', id: previous.conversationId });
          if (previous.status === 'PENDING') conflict('CHAT_REQUEST_PENDING', { kind: 'CHAT_REQUEST', id: previous.id });
          const decision = decisions.get(previous.id);
          if (decision?.decision === 'BLOCK' || (decision && Date.now() - decision.date < 86_400_000)) {
            conflict('CHAT_UNAVAILABLE');
          }
        }
        const request = createRequest(user, recipient, input.text.trim(), input.recruitmentPostId);
        sent.set(scope, { payload, id: request.id, at: Date.now() });
        return { ...request };
      },
      async decideChatRequest(requestId, decision) {
        const request = visibleRequest(requestId, user);
        if (request.recipient.id !== user.id) throw new ApiError(403, 'FORBIDDEN');
        if (decisions.get(requestId)?.decision === decision) return { ...request };
        if (request.status !== 'PENDING') conflict('CHAT_REQUEST_NOT_PENDING', { kind: 'CHAT_REQUEST', id: requestId });
        decisions.set(requestId, { decision, date: Date.now() });
        request.status = decision === 'ACCEPT' ? 'ACCEPTED' : 'CLOSED';
        if (decision === 'ACCEPT') {
          const conversationId = id();
          request.conversationId = conversationId;
          messages.set(conversationId, [{ id: id(), conversationId, sender: request.sender, text: request.text,
            createdAt: request.createdAt }]);
        }
        return { ...request };
      },
      async notifications(unreadOnly, cursor) {
        const items = (inbox.get(user.id) ?? []).filter((item) => item.type !== 'MESSAGE_RECEIVED' && !dismissed.has(item.id));
        const unread = items.filter((item) => item.readAt === null);
        return { ...page((unreadOnly ? unread : items).map((item) => ({ ...item })), cursor), unreadCount: unread.length };
      },
      async markRead(notificationId) {
        const item = inbox.get(user.id)?.find((entry) => entry.id === notificationId) ?? notFound();
        item.readAt ??= now();
        return { ...item };
      },
      async deleteNotification(notificationId) {
        if (!inbox.get(user.id)?.some((item) => item.id === notificationId && item.type !== 'MESSAGE_RECEIVED')) return notFound();
        dismissed.add(notificationId);
      },
    };
  }

  return { apiFor, notify, createRequest };
}

function visiblePair(request: ChatRequest, user: User) {
  return request.sender.id === user.id || request.recipient.id === user.id;
}
