import type { Conversation, Message, MessagingApi } from './api';

type History = Awaited<ReturnType<MessagingApi['messages']>>;

export function mergeMessages(...pages: Message[][]) {
  return [...new Map(pages.flat().map((message) => [message.id, message])).values()]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id.localeCompare(a.id));
}

export async function syncHistory(load: (cursor?: string) => Promise<History>, previous: History | undefined) {
  let page = await load();
  let items = page.items;
  const anchor = previous?.items[0]?.id;
  const seenCursors = new Set<string>();
  while (anchor && !page.items.some(({ id }) => id === anchor) && page.nextCursor) {
    const cursor = page.nextCursor;
    if (seenCursors.has(cursor)) throw new Error('Repeated message cursor');
    seenCursors.add(cursor);
    page = await load(cursor);
    items = items.concat(page.items);
  }
  const reachedHistory = anchor && page.items.some(({ id }) => id === anchor);
  return {
    items: mergeMessages(items, previous?.items ?? []),
    nextCursor: reachedHistory ? previous.nextCursor : page.nextCursor,
  };
}

export function conversationName(item: Conversation) {
  return item.team?.name ?? item.peer?.displayName ?? 'Cuộc trò chuyện';
}

// Search the next pages until there is a result or the cursor is exhausted.
// Keep the normal load-more button for subsequent matches.
export async function findConversations(
  api: Pick<MessagingApi, 'conversations'>, term: string, cursor: string | undefined, signal: AbortSignal,
) {
  const seen = new Set<string>();
  for (;;) {
    if (signal.aborted) throw new Error('Search cancelled');
    if (cursor && seen.has(cursor)) throw new Error('Repeated conversation cursor');
    if (cursor) seen.add(cursor);
    const page = await api.conversations(cursor, signal);
    if (!term) return page;
    const items = page.items.filter((item) => conversationName(item).toLocaleLowerCase('vi').includes(term));
    if (items.length || !page.nextCursor) return { ...page, items };
    cursor = page.nextCursor;
  }
}
