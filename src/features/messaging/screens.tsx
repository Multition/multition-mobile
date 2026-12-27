import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState, type PropsWithChildren } from 'react';
import {
  FlatList, KeyboardAvoidingView, Pressable, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';

import { EdgeBackGesture } from '@/components/edge-back-gesture';
import { Avatar, Body, Button, ConfirmSheet, Failure, Heading, LoadState, Notice, Page, PageItems, Panel } from '@/features/applications/ui';
import { actionError } from '@/features/applications/view-models';
import { Badge, colors, Icon, MoreResults } from '@/features/discovery/ui';
import { ApiError } from '@/lib/api';

import type { Decision, InboxNotification, Message, Target, User } from './api';
import { conversationName } from './history';
import {
  useConversationViewModel, useConversationsViewModel, useNotificationsViewModel,
  useOpeningViewModel, useRequestsViewModel, useRequestViewModel,
} from './view-models';

const artwork = {
  people: [require('@/assets/images/messaging/people.svg'), 18.4399, 17.5939],
  person: [require('@/assets/images/messaging/person.svg'), 14.645, 18.3365],
  team: [require('@/assets/images/messaging/team.svg'), 20.0832, 15.5167],
  chat: [require('@/assets/images/messaging/chat.svg'), 19.8332, 19.8332],
  document: [require('@/assets/images/messaging/document.svg'), 16.7763, 18.3758],
  search: [require('@/assets/images/messaging/search.svg'), 18.7006, 19.1201],
  shield: [require('@/assets/images/messaging/shield.svg'), 14.391, 17.2133],
  roster: [require('@/assets/images/messaging/roster.svg'), 20.0832, 15.5167],
  revoked: [require('@/assets/images/messaging/revoked.svg'), 42.0452, 32.0818],
  chevron: [require('@/assets/images/messaging/chevron.svg'), 10.8333, 6.16667],
  back: [require('@/assets/images/messaging/back.svg'), 14.3333, 7.91667],
} as const;

function Art({ name }: { name: keyof typeof artwork }) {
  const [source, width, height] = artwork[name];
  const rotation = name === 'back' ? '90deg' : name === 'chevron' ? '-90deg' : undefined;
  return <Image aria-hidden source={source} contentFit="contain"
    style={{ width, height, transform: rotation ? [{ rotate: rotation }] : undefined }} />;
}

type Back = { back: () => void };
type OpenTarget = { open: (target: Target) => void };

const labels: Record<InboxNotification['type'], string> = {
  APPLICATION_SUBMITTED: 'Có ứng viên mới',
  APPLICATION_ACCEPTED: 'Đơn ứng tuyển đã được chấp nhận',
  APPLICATION_REJECTED: 'Đơn ứng tuyển đã bị từ chối',
  APPLICATION_WITHDRAWN: 'Ứng viên đã rút đơn',
  APPLICATION_CLOSED: 'Đơn ứng tuyển đã đóng',
  COMPETITION_VERIFIED: 'Cuộc thi đã được xác minh',
  COMPETITION_REJECTED: 'Cuộc thi không được xác minh',
  COMPETITION_MERGED: 'Cuộc thi đã được gộp',
  CHAT_REQUEST_RECEIVED: 'Yêu cầu trò chuyện mới',
  CHAT_REQUEST_ACCEPTED: 'Yêu cầu trò chuyện đã được chấp nhận',
  MESSAGE_RECEIVED: 'Tin nhắn mới',
  TEAM_MEMBER_REMOVED: 'Bạn đã bị loại khỏi đội',
};

const requestLabels = { PENDING: 'Đang chờ phản hồi', ACCEPTED: 'Đã chấp nhận', CLOSED: 'Đã đóng' };

function stamp(value: string) {
  return new Date(value).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function dayLabel(value: string) {
  const date = new Date(value);
  return date.toDateString() === new Date().toDateString() ? 'Hôm nay'
    : date.toLocaleDateString('vi-VN', { day: 'numeric', month: 'long' });
}

function UnreadCount({ count }: { count: number }) {
  return count > 0 ? <Text style={styles.unreadCount}>{count > 99 ? '99+' : count}</Text> : null;
}

function ListRow({ label, detail, time, glyph, unread, unreadCount = 0, onPress, onDelete }: {
  label: string; detail?: string; time?: string; glyph: keyof typeof artwork; unread?: boolean; unreadCount?: number;
  onPress: () => void; onDelete?: () => void;
}) {
  const accessibilityLabel = [label, unreadCount ? `${unreadCount} mục chưa đọc` : unread && 'Chưa đọc', detail, time].filter(Boolean).join(', ');
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel}
    accessibilityActions={onDelete ? [{ name: 'delete', label: 'Xóa thông báo' }] : undefined}
    onAccessibilityAction={onDelete ? (event) => { if (event.nativeEvent.actionName === 'delete') onDelete(); } : undefined}
    onPress={onPress} style={({ pressed }) => [styles.listRow, pressed && styles.rowPressed]}>
    <View style={styles.tile}><Art name={glyph} /></View>
    <View style={styles.rowText}>
      <View style={styles.listHeading}>
        <Text style={[styles.rowTitle, styles.listTitle, unread && styles.unreadTitle]}>{label}</Text>
        {time && <Text style={[styles.meta, styles.listTime]}>{time}</Text>}
      </View>
      {detail && <Text style={styles.meta} numberOfLines={2}>{detail}</Text>}
    </View>
    {unread && <View style={styles.dot} />}
    <UnreadCount count={unreadCount} />
    {!time && <Art name="chevron" />}
  </Pressable>;
}

function Segments({ labels, second, select }: {
  labels: [string, string]; second: boolean; select: (second: boolean) => void;
}) {
  return <View accessibilityRole="tablist" style={styles.segments}>{labels.map((label, index) => {
    const selected = second === (index === 1);
    return <Pressable accessibilityRole="tab" accessibilityState={{ selected }} key={index}
      onPress={() => select(index === 1)} style={[styles.segment, selected && styles.segmentActive]}>
      <Text style={[styles.meta, styles.segmentLabel, selected && styles.teal]}>{label}</Text>
    </Pressable>;
  })}</View>;
}

function Guidance({ children }: PropsWithChildren) {
  return <View style={styles.guidance}><Art name="shield" /><Text style={[styles.meta, styles.teal, styles.rowText]}>{children}</Text></View>;
}

function Person({ user, detail }: { user: User; detail?: string }) {
  return <View style={styles.identity}><Avatar user={user} /><View style={styles.rowText}>
    <Text style={styles.rowTitle}>{user.displayName}</Text>
    {detail && <Text style={styles.meta} numberOfLines={2}>{detail}</Text>}
  </View></View>;
}

export function NotificationsScreen({ open }: OpenTarget) {
  const vm = useNotificationsViewModel();
  return <Page title="Thông báo" white>
    <Segments labels={['Tất cả', vm.unreadCount ? `Chưa đọc (${vm.unreadCount})` : 'Chưa đọc']}
      second={vm.unread} select={vm.setUnread} />
    {vm.failure && <Notice error>Chưa cập nhật được thông báo. Vui lòng thử lại.</Notice>}
    <PageItems pages={vm.pages} empty={vm.unread ? 'Bạn đã đọc hết thông báo.' : 'Chưa có thông báo.'}
      emptyIcon="notifications">
      {(item) => {
        const index = vm.pages.items.indexOf(item);
        const date = dayLabel(item.createdAt);
        const showDate = index === 0 || dayLabel(vm.pages.items[index - 1].createdAt) !== date;
        const remove = () => void vm.remove(item.id);
        return <View key={item.id}>
          {showDate && <Text style={styles.section}>{date}</Text>}
          <ReanimatedSwipeable overshootRight={false} renderRightActions={() => (
            <Pressable accessibilityRole="button" accessibilityLabel="Xóa thông báo" style={styles.swipeDelete}
              onPress={remove} disabled={vm.pending}>
              <Text style={styles.swipeDeleteText}>Xóa</Text>
            </Pressable>
          )}>
          <ListRow label={labels[item.type]} unread={!item.readAt} onDelete={remove}
            detail={[item.actor?.displayName, stamp(item.createdAt)].filter(Boolean).join(' · ')}
            glyph={item.target.kind === 'CHAT_REQUEST' || item.target.kind === 'CONVERSATION' ? 'chat'
              : item.type === 'APPLICATION_SUBMITTED' ? 'people' : 'document'}
            onPress={() => {
              if (vm.pending) return;
              void vm.markRead(item);
              open(item.target);
            }} />
          </ReanimatedSwipeable>
        </View>;
      }}
    </PageItems>
  </Page>;
}

export function ConversationsScreen({ back, open, requests }: Back & OpenTarget & { requests: () => void }) {
  const vm = useConversationsViewModel();
  const [searchFocused, setSearchFocused] = useState(false);
  return <Page title="Tin nhắn" back={back} white keyboard>
    <View style={[styles.search, searchFocused && styles.searchFocused]}><Art name="search" /><TextInput accessibilityLabel="Tìm cuộc trò chuyện"
      placeholder="Tìm cuộc trò chuyện" placeholderTextColor={colors.muted} style={styles.searchInput}
      onFocus={() => setSearchFocused(true)} onBlur={() => setSearchFocused(false)}
      autoCorrect={false} enterKeyHint="search" value={vm.search} onChangeText={vm.setSearch} />
      {!!vm.search && <Pressable accessibilityRole="button" accessibilityLabel="Xóa từ khóa"
        onPress={() => vm.setSearch('')} style={({ pressed }) => [styles.iconButton, pressed && styles.rowPressed]}>
        <Icon name="clear" size={18} />
      </Pressable>}
    </View>
    <ListRow label="Yêu cầu trò chuyện" detail="Đã nhận và đã gửi" glyph="people" unreadCount={vm.unread.requestIds.length} onPress={requests} />
    <Text accessibilityRole="header" style={styles.section}>Cuộc trò chuyện</Text>
    <PageItems pages={vm.pages} empty={vm.search ? 'Không tìm thấy cuộc trò chuyện.' : 'Chưa có cuộc trò chuyện.'}
      emptyIcon={vm.search.trim() ? 'search' : 'chat'}>
      {(item) => <ListRow key={item.id} label={item.kind === 'TEAM' ? `Đội ${conversationName(item)}` : conversationName(item)}
        detail={item.lastMessage ? `${item.lastMessage.sender.displayName} · ${item.lastMessage.text}` : 'Chưa có tin nhắn'}
        time={item.lastMessage ? stamp(item.lastMessage.createdAt) : undefined}
        glyph={item.kind === 'TEAM' ? 'team' : 'person'} unreadCount={vm.unread.conversationIds.includes(item.id) ? 1 : 0}
        onPress={() => open({ kind: 'CONVERSATION', id: item.id })} />}
    </PageItems>
    {!vm.pages.items.length && <MoreResults {...vm.pages} />}
  </Page>;
}

export function RequestsScreen({ back, open }: Back & OpenTarget) {
  const vm = useRequestsViewModel();
  return <Page title="Yêu cầu trò chuyện" back={back} white>
    <Guidance>Người lạ chỉ có thể gửi lời nhắn đầu tiên trước khi bạn chấp nhận.</Guidance>
    <Segments labels={['Đã nhận', 'Đã gửi']} second={vm.direction === 'SENT'}
      select={(sent) => vm.setDirection(sent ? 'SENT' : 'RECEIVED')} />
    <PageItems pages={vm.pages} empty="Chưa có yêu cầu trò chuyện." emptyIcon="people">
      {(item) => <Pressable accessibilityRole="button" key={item.id}
        onPress={() => open({ kind: 'CHAT_REQUEST', id: item.id })}>
        <Panel><Person user={vm.direction === 'SENT' ? item.recipient : item.sender} detail={item.text} />
          <View style={styles.requestStatus}>
            <Badge tone={item.status === 'PENDING' ? 'warning' : 'neutral'}>{requestLabels[item.status]}</Badge>
            <UnreadCount count={vm.unread.requestIds.includes(item.id) ? 1 : 0} />
          </View>
        </Panel>
      </Pressable>}
    </PageItems>
  </Page>;
}

export function RequestScreen({ id, back, open }: Back & OpenTarget & { id?: string }) {
  const vm = useRequestViewModel(id);
  const [confirmation, setConfirmation] = useState<'IGNORE' | 'BLOCK' | null>(null);
  const [acceptedId, setAcceptedId] = useState<string>();
  const currentId = vm.query.result.status === 'ready' ? vm.query.result.data.request.conversationId : null;
  const conversationId = acceptedId ?? currentId;
  useFocusEffect(useCallback(() => {
    if (conversationId) open({ kind: 'CONVERSATION', id: conversationId });
  }, [conversationId, open]));
  async function decide(decision: Decision) {
    const result = await vm.decide(decision);
    setConfirmation(null);
    if (result?.conversationId) setAcceptedId(result.conversationId);
  }
  if (vm.query.result.status !== 'ready') return <Page title="Yêu cầu trò chuyện" back={back} white>
    <LoadState query={vm.query} empty="Không tìm thấy yêu cầu." />
  </Page>;

  const { request, received } = vm.query.result.data;
  const canDecide = received && request.status === 'PENDING';
  return <Page title={(received ? request.sender : request.recipient).displayName} back={back} white
    footer={canDecide ? <Button label={vm.pending ? 'Đang xử lý…' : 'Chấp nhận và mở chat'} disabled={vm.pending}
      onPress={() => void decide('ACCEPT')} /> : undefined}>
    <Panel><Person user={received ? request.sender : request.recipient} /></Panel>
    <Badge tone={request.status === 'PENDING' ? 'warning' : 'neutral'}>
      {canDecide ? 'Đang chờ bạn chấp nhận' : requestLabels[request.status]}
    </Badge>
    <View style={[styles.bubble, !received && styles.bubbleOwn]}>
      <Text style={[styles.message, !received && styles.onDark]}>{request.text}</Text>
      <Text style={[styles.meta, !received && styles.onDark]}>{stamp(request.createdAt)}</Text>
    </View>
    {canDecide && <>
      <Guidance>Chấp nhận để bắt đầu trò chuyện. Việc gia nhập đội được xử lý qua đơn ứng tuyển.</Guidance>
      <Button label="Bỏ qua yêu cầu" tone="secondary" disabled={vm.pending} onPress={() => setConfirmation('IGNORE')} />
      <Button label="Chặn người dùng" tone="secondary" disabled={vm.pending} onPress={() => setConfirmation('BLOCK')} />
    </>}
    <Failure failure={vm.failure} />
    <ConfirmSheet action={confirmation && {
      title: confirmation === 'BLOCK' ? 'Chặn người dùng?' : 'Bỏ qua yêu cầu?',
      detail: confirmation === 'BLOCK' ? 'Người này sẽ không thể gửi yêu cầu trò chuyện mới cho bạn.'
        : 'Người gửi có thể gửi lại yêu cầu sau 24 giờ.',
      label: confirmation === 'BLOCK' ? 'Chặn người dùng' : 'Bỏ qua yêu cầu',
      danger: confirmation === 'BLOCK',
      run: () => void decide(confirmation),
    }} cancel={() => setConfirmation(null)} pending={vm.pending} />
  </Page>;
}

export function OpeningScreen({ recipientId, postId, back, open }: Back & OpenTarget & { recipientId?: string; postId?: string }) {
  const vm = useOpeningViewModel(recipientId, postId);
  const ready = vm.query.result.status === 'ready' ? vm.query.result.data : undefined;
  return <Page title="Yêu cầu trò chuyện" back={back} white>
    {!ready ? <LoadState query={vm.query} empty="Không tìm thấy người nhận." /> : ready.isSelf
      ? <Notice>Bạn không thể gửi yêu cầu trò chuyện cho chính mình.</Notice> : <>
        <Heading>{ready.name}</Heading>
        <Guidance>Gửi một lời mở đầu. Bạn có thể tiếp tục nhắn tin sau khi người nhận chấp nhận.</Guidance>
        <TextInput accessibilityLabel="Lời mở đầu" placeholder="Viết lời mở đầu" placeholderTextColor={colors.muted}
          multiline value={vm.text} onChangeText={vm.setText}
          editable={!vm.pending && !vm.retrying} style={[styles.input, styles.opening]} />
        <Failure failure={vm.failure} />
        {vm.expired && <Notice>Yêu cầu thử lại đã hết hạn. Kiểm tra mục Đã gửi trước khi gửi mới.</Notice>}
        <Button label={vm.retrying ? 'Thử gửi lại' : 'Gửi yêu cầu'} disabled={vm.pending || !vm.text.trim()} onPress={() => {
          void vm.submit().then((target) => { if (target) open(target); });
        }} />
        {vm.loseNextResponse && <Button label="Mất phản hồi lần gửi kế tiếp (demo)" tone="plain" onPress={vm.loseNextResponse} />}
      </>}
  </Page>;
}

const messageVisibility = { minimumViewTime: 300, viewAreaCoveragePercentThreshold: 10 };

export function ConversationScreen({ id, teamId, back, openTeam, notifications, home }: Back & {
  id?: string; teamId?: string; openTeam: (id: string) => void; notifications: () => void; home: () => void;
}) {
  const vm = useConversationViewModel(id, teamId);
  const { setVisibleHead } = vm;
  const onVisible = useCallback(({ viewableItems }: { viewableItems: { item: Message; index: number | null }[] }) => {
    setVisibleHead(viewableItems.find(({ index }) => index === 0)?.item.id);
  }, [setVisibleHead]);
  if (vm.blocked && vm.failure?.cause instanceof ApiError && vm.failure.cause.status !== 401) {
    return <Page title="Cuộc trò chuyện" back={back}>
      <Art name="revoked" />
      <Heading>Không còn quyền truy cập</Heading>
      <Body>Bạn cần có quyền tham gia để xem hoặc gửi tin nhắn trong cuộc trò chuyện này.</Body>
      <Button label="Về thông báo" onPress={notifications} />
      <Button label="Về trang chủ" tone="secondary" onPress={home} />
    </Page>;
  }
  const { chat } = vm;
  const problem = vm.failure;
  if (!chat) return <Page title="Cuộc trò chuyện" back={back} white><LoadState empty="Không tìm thấy cuộc trò chuyện."
    query={{ result: problem ? { status: 'error', error: problem.cause } : { status: 'loading' }, retry: vm.retry }} /></Page>;
  const { conversation, userId, history } = chat;
  const sendDisabled = vm.pending || !vm.text.trim();
  return <EdgeBackGesture onBack={back}><SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={styles.chatFrame}>
    <KeyboardAvoidingView behavior="padding" style={styles.chatFrame}>
      <View style={styles.chatHeader}>
        <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={back}
          style={({ pressed }) => [styles.iconButton, pressed && styles.rowPressed]}>
          <Art name="back" />
        </Pressable>
        <Avatar user={conversation.peer ?? { displayName: conversationName(conversation), avatarUrl: null }} />
        <Text accessibilityRole="header" style={[styles.rowTitle, styles.rowText]} numberOfLines={1}>
          {conversationName(conversation)}
        </Text>
        {conversation.team && <Pressable accessibilityRole="button" accessibilityLabel="Xem đội hình"
          style={[styles.iconButton, styles.roster]} onPress={() => openTeam(conversation.team!.id)}><Art name="roster" /></Pressable>}
      </View>
      {problem && <View style={styles.chatStatus}>
        <Failure failure={problem} /><Button label="Đồng bộ lại" tone="plain" onPress={vm.retry} />
      </View>}
      <FlatList inverted={vm.items.length > 0} data={vm.items} keyExtractor={(item) => item.id}
        viewabilityConfig={messageVisibility} onViewableItemsChanged={onVisible}
        style={styles.history} contentContainerStyle={styles.historyContent}
        keyboardShouldPersistTaps="handled" maintainVisibleContentPosition={{ minIndexForVisible: 0, autoscrollToTopThreshold: 32 }}
        ListEmptyComponent={<Body>Chưa có tin nhắn. Hãy bắt đầu cuộc trò chuyện.</Body>}
        ListFooterComponent={history.nextCursor || vm.olderFailure ? <View style={styles.older}>
          <Failure failure={vm.olderFailure} />
          <Button label={vm.olderLoading ? 'Đang tải…' : 'Tải tin nhắn cũ hơn'}
            tone="secondary" disabled={vm.olderLoading} onPress={vm.loadOlder} />
        </View> : null}
        renderItem={({ item }) => {
          const own = item.sender.id === userId;
          return <View style={[styles.bubble, own && styles.bubbleOwn]}>
            {conversation.kind === 'TEAM' && <Text style={[styles.meta, own ? styles.onDark : styles.teal]}>
              {own ? 'Bạn' : item.sender.displayName}
            </Text>}
            <Text style={[styles.message, own && styles.onDark]}>{item.text}</Text>
            <Text style={[styles.meta, own && styles.onDark]}>{stamp(item.createdAt)}</Text>
          </View>;
        }} />
      <View style={styles.composer}>
        {vm.loseNextResponse && <Button label="Mất phản hồi lần gửi kế tiếp (demo)" tone="plain" onPress={vm.loseNextResponse} />}
        {vm.retrying && vm.sendFailure
          ? <Notice title="Chưa xác nhận được tin nhắn">
            {vm.sendFailure.cause instanceof ApiError && vm.sendFailure.cause.retryAt
              ? actionError(vm.sendFailure.cause) : 'Bấm Thử lại để xác nhận lần gửi này.'}
          </Notice>
          : <Failure failure={vm.sendFailure} />}
        {vm.expired && <Notice>Đã quá thời hạn thử lại. Kiểm tra lịch sử trước khi soạn tin mới.</Notice>}
        <View style={styles.composerRow}>
          <TextInput accessibilityLabel="Nhập tin nhắn" placeholder="Nhập tin nhắn" placeholderTextColor={colors.muted}
            multiline value={vm.text} editable={!vm.retrying} enterKeyHint="send" submitBehavior="submit"
            onSubmitEditing={({ nativeEvent }) => { if (!vm.pending && !vm.retrying) void vm.submit(nativeEvent.text); }}
            onChangeText={vm.setText} style={[styles.input, styles.rowText]} />
          {vm.retrying ? <Button label="Thử lại" disabled={vm.pending} onPress={() => void vm.submit()} />
            : <Pressable accessibilityRole="button" accessibilityLabel="Gửi tin nhắn"
              accessibilityState={{ disabled: sendDisabled }} disabled={sendDisabled}
              onPress={() => void vm.submit()}
              style={({ pressed }) => [styles.iconButton, styles.send, sendDisabled && styles.sendDisabled,
                pressed && !sendDisabled && styles.sendPressed]}>
              <Icon name="send" size={23} color={sendDisabled ? colors.muted : colors.paper} />
            </Pressable>}
        </View>
      </View>
    </KeyboardAvoidingView>
  </SafeAreaView></EdgeBackGesture>;
}

const styles = StyleSheet.create({
  unreadCount: { minWidth: 22, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 12,
    color: colors.paper, backgroundColor: colors.tealDark, textAlign: 'center', fontSize: 12, fontWeight: '700', overflow: 'hidden' },
  requestStatus: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  swipeDelete: { width: 74, minHeight: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: '#A74540', borderRadius: 12 },
  swipeDeleteText: { color: colors.paper, fontSize: 14, fontWeight: '700' },
  listRow: { flexDirection: 'row', alignItems: 'center', minHeight: 65, gap: 12, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: colors.border },
  rowText: { flex: 1, gap: 4 },
  rowTitle: { fontSize: 15, lineHeight: 20, fontWeight: '600', color: colors.ink },
  listHeading: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  listTitle: { flex: 1 },
  listTime: { maxWidth: '44%', flexShrink: 1, textAlign: 'right' },
  unreadTitle: { fontWeight: '800' },
  rowPressed: { backgroundColor: colors.mint },
  meta: { fontSize: 12, lineHeight: 16, color: colors.muted },
  section: { fontSize: 15, fontWeight: '600', color: colors.ink, paddingVertical: 5 },
  tile: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.mint },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.teal },
  segments: { flexDirection: 'row' },
  segment: { flex: 1, minHeight: 48, paddingVertical: 12, alignItems: 'center', justifyContent: 'center',
    borderBottomWidth: 1, borderColor: colors.border },
  segmentActive: { borderBottomWidth: 2, borderColor: colors.teal },
  segmentLabel: { fontWeight: '600' },
  teal: { color: colors.teal },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  guidance: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, backgroundColor: colors.mint },
  search: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 10, minHeight: 48,
    borderWidth: 1, borderColor: colors.border, borderRadius: 15, backgroundColor: colors.surface },
  searchInput: { minHeight: 48, flex: 1, color: colors.ink, fontSize: 15 },
  searchFocused: { borderColor: colors.teal, backgroundColor: colors.paper },
  opening: { minHeight: 112, textAlignVertical: 'top' },
  input: { color: colors.ink, borderColor: colors.border, borderWidth: 1, borderRadius: 12, minHeight: 50,
    maxHeight: 150, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, backgroundColor: colors.paper },
  chatFrame: { flex: 1, backgroundColor: colors.paper },
  chatHeader: { paddingHorizontal: 24, minHeight: 56, flexDirection: 'row', gap: 8, alignItems: 'center' },
  iconButton: { width: 48, height: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  roster: { backgroundColor: colors.surface, borderRadius: 22 },
  history: { flex: 1, backgroundColor: colors.surface },
  historyContent: { paddingHorizontal: 24, paddingVertical: 20 },
  chatStatus: { paddingHorizontal: 24 },
  older: { gap: 8, marginBottom: 10 },
  bubble: { alignSelf: 'flex-start', maxWidth: '88%', marginBottom: 12, padding: 12, gap: 4,
    backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.border, borderRadius: 18, borderBottomLeftRadius: 6 },
  bubbleOwn: { alignSelf: 'flex-end', backgroundColor: colors.ink, borderColor: colors.ink,
    borderBottomLeftRadius: 18, borderBottomRightRadius: 6 },
  message: { color: colors.ink, fontSize: 14, lineHeight: 20 },
  onDark: { color: colors.paper },
  composer: { borderTopWidth: 1, borderColor: colors.border, paddingHorizontal: 24, paddingBottom: 12, paddingTop: 8, gap: 8 },
  composerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  send: { backgroundColor: colors.teal, marginBottom: 1 },
  sendDisabled: { backgroundColor: colors.surface },
  sendPressed: { backgroundColor: colors.tealDark },
});
