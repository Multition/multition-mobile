import type { Message, MessagingApi } from './api';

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
