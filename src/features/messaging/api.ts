import type { components, operations, paths } from '@/types/generated/mvp-v1';

import { ApiError, type requestApiJson } from '../../lib/api';

type Schema = components['schemas'];
export type Conversation = Schema['Conversation'];
export type Message = Schema['Message'];
export type ChatRequest = Schema['ChatRequest'];
export type InboxNotification = Schema['Notification'];
export type Target = Schema['ResourceReference'];
export type User = Schema['UserSummary'];
export type Decision = Schema['ChatRequestDecisionInput']['decision'];
export type Opening = Schema['SendChatRequestInput'];
export type Direction = NonNullable<operations['listChatRequests']['parameters']['query']>['direction'];
export type MessagingUnread = Schema['MessagingUnread'];

export type MessagingApi = {
  conversations(cursor: string | undefined, signal: AbortSignal): Promise<Schema['ConversationPage']>;
  conversation(id: string, signal: AbortSignal): Promise<Conversation>;
  unreadMessaging(signal: AbortSignal): Promise<MessagingUnread>;
  readConversation(id: string, messageId: string): Promise<void>;
  messages(id: string, cursor: string | undefined, signal: AbortSignal): Promise<Schema['MessagePage']>;
  sendMessage(id: string, input: Schema['SendMessageInput'], key: string): Promise<Message>;
  chatRequests(direction: Direction, cursor: string | undefined, signal: AbortSignal): Promise<Schema['ChatRequestPage']>;
  chatRequest(id: string, signal: AbortSignal): Promise<ChatRequest>;
  readChatRequest(id: string): Promise<void>;
  sendChatRequest(input: Opening, key: string): Promise<ChatRequest>;
  decideChatRequest(id: string, decision: Decision): Promise<ChatRequest>;
  notifications(unreadOnly: boolean, cursor: string | undefined, signal: AbortSignal): Promise<Schema['NotificationPage']>;
  markRead(id: string): Promise<InboxNotification>;
  deleteNotification(id: string): Promise<void>;
};

export async function sendMessageWithConfirmation(
  api: Pick<MessagingApi, 'sendMessage'>, conversationId: string, text: string, key: string, canConfirm: () => boolean,
) {
  const input = { text };
  try {
    return await api.sendMessage(conversationId, input, key);
  } catch (cause) {
    if (!canConfirm() || (cause instanceof ApiError && (cause.status < 500 || (cause.retryAt ?? 0) > Date.now()))) {
      throw cause;
    }
    // The server returns the original message when the first write succeeded.
    return await api.sendMessage(conversationId, input, key);
  }
}

type Request = <T>(
  template: keyof paths,
  parameters: Record<string, string>,
  options?: Parameters<typeof requestApiJson<T>>[1],
) => Promise<T>;

export function createMessagingApi(transport: Request): MessagingApi {
  const request: Request = (template, parameters, options) => transport(template, parameters, {
    ...options,
    operation: template.startsWith('/v1/notifications') ? 'notifications' : 'messaging',
  });
  return {
    conversations: (cursor, signal) => request('/v1/conversations', {}, { query: { cursor }, signal }),
    conversation: (conversationId, signal) => request('/v1/conversations/{conversationId}', { conversationId }, { signal }),
    unreadMessaging: (signal) => request('/v1/conversations/unread', {}, { signal }),
    readConversation: (conversationId, messageId) => request('/v1/conversations/{conversationId}/read', { conversationId }, {
      method: 'PATCH', body: { messageId },
    }),
    messages: (conversationId, cursor, signal) => request('/v1/conversations/{conversationId}/messages',
      { conversationId }, { query: { cursor }, signal }),
    sendMessage: (conversationId, body, idempotencyKey) => request('/v1/conversations/{conversationId}/messages',
      { conversationId }, { method: 'POST', body, idempotencyKey }),
    chatRequests: (direction, cursor, signal) => request('/v1/chat-requests', {}, { query: { direction, cursor }, signal }),
    chatRequest: (requestId, signal) => request('/v1/chat-requests/{requestId}', { requestId }, { signal }),
    readChatRequest: (requestId) => request('/v1/chat-requests/{requestId}/read', { requestId }, { method: 'PATCH' }),
    sendChatRequest: (body, idempotencyKey) => request('/v1/chat-requests', {}, { method: 'POST', body, idempotencyKey }),
    decideChatRequest: (requestId, decision) => request('/v1/chat-requests/{requestId}/decision', { requestId }, {
      method: 'POST', body: { decision } satisfies Schema['ChatRequestDecisionInput'],
    }),
    notifications: (unreadOnly, cursor, signal) => request('/v1/notifications', {}, { query: { unreadOnly, cursor }, signal }),
    markRead: (notificationId) => request('/v1/notifications/{notificationId}', { notificationId }, {
      method: 'PATCH', body: { read: true } satisfies Schema['MarkNotificationReadInput'],
    }),
    deleteNotification: (notificationId) => request('/v1/notifications/{notificationId}', { notificationId }, { method: 'DELETE' }),
  };
}
