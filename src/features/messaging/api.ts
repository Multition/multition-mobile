import type { requestApiJson } from '@/lib/api';
import type { components, operations, paths } from '@/types/generated/mvp-v1';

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

export type MessagingApi = {
  conversations(cursor: string | undefined, signal: AbortSignal): Promise<Schema['ConversationPage']>;
  conversation(id: string, signal: AbortSignal): Promise<Conversation>;
  messages(id: string, cursor: string | undefined, signal: AbortSignal): Promise<Schema['MessagePage']>;
  sendMessage(id: string, input: Schema['SendMessageInput'], key: string): Promise<Message>;
  chatRequests(direction: Direction, cursor: string | undefined, signal: AbortSignal): Promise<Schema['ChatRequestPage']>;
  chatRequest(id: string, signal: AbortSignal): Promise<ChatRequest>;
  sendChatRequest(input: Opening, key: string): Promise<ChatRequest>;
  decideChatRequest(id: string, decision: Decision): Promise<ChatRequest>;
  notifications(unreadOnly: boolean, cursor: string | undefined, signal: AbortSignal): Promise<Schema['NotificationPage']>;
  markRead(id: string): Promise<InboxNotification>;
};

type Request = <T>(
  template: keyof paths,
  parameters: Record<string, string>,
  options?: Parameters<typeof requestApiJson<T>>[1],
) => Promise<T>;

export function createMessagingApi(request: Request): MessagingApi {
  return {
    conversations: (cursor, signal) => request('/v1/conversations', {}, { query: { cursor }, signal }),
    conversation: (conversationId, signal) => request('/v1/conversations/{conversationId}', { conversationId }, { signal }),
    messages: (conversationId, cursor, signal) => request('/v1/conversations/{conversationId}/messages',
      { conversationId }, { query: { cursor }, signal }),
    sendMessage: (conversationId, body, idempotencyKey) => request('/v1/conversations/{conversationId}/messages',
      { conversationId }, { method: 'POST', body, idempotencyKey }),
    chatRequests: (direction, cursor, signal) => request('/v1/chat-requests', {}, { query: { direction, cursor }, signal }),
    chatRequest: (requestId, signal) => request('/v1/chat-requests/{requestId}', { requestId }, { signal }),
    sendChatRequest: (body, idempotencyKey) => request('/v1/chat-requests', {}, { method: 'POST', body, idempotencyKey }),
    decideChatRequest: (requestId, decision) => request('/v1/chat-requests/{requestId}/decision', { requestId }, {
      method: 'POST', body: { decision } satisfies Schema['ChatRequestDecisionInput'],
    }),
    notifications: (unreadOnly, cursor, signal) => request('/v1/notifications', {}, { query: { unreadOnly, cursor }, signal }),
    markRead: (notificationId) => request('/v1/notifications/{notificationId}', { notificationId }, {
      method: 'PATCH', body: { read: true } satisfies Schema['MarkNotificationReadInput'],
    }),
  };
}
