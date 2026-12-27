import { Image } from 'expo-image';
import type { ComponentProps, PropsWithChildren, ReactNode, Ref } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EdgeBackGesture } from '@/components/edge-back-gesture';
import { Badge, colors, Icon, MoreResults, QueryState } from '@/features/discovery/ui';

import type { Application, User } from './api';
import { actionError } from './view-models';

export const palette = {
  action: '#337778', surface: '#F3F4EE', outline: '#E1E4DD', red: '#A74540', ink: '#192739',
};

export const statuses: Record<Application['status'], string> = {
  PENDING: 'Chờ phản hồi',
  ACCEPTED: 'Đã chấp nhận',
  REJECTED: 'Đã từ chối',
  WITHDRAWN: 'Đã rút đơn',
  CLOSED: 'Đơn đã đóng',
};

export const closedReasons: Record<NonNullable<Application['closedReason']>, string> = {
  POST_CLOSED: 'Bài tuyển đã đóng.',
  POST_EXPIRED: 'Bài tuyển đã hết hạn.',
  POST_FILLED: 'Bài tuyển đã đủ người.',
  ALREADY_IN_TEAM: 'Ứng viên đã có đội trong cuộc thi này.',
  COMPETITION_REJECTED: 'Đề xuất cuộc thi đã bị từ chối.',
  COMPETITION_MERGE_CONFLICT: 'Bài tuyển đã đóng sau khi gộp cuộc thi.',
};

export function Page({
  title, back, footer, headerAction, white, keyboard, standalone, scrollRef, keyboardShouldPersistTaps = 'handled', children,
}: PropsWithChildren<{
  title: string; back?: () => void; footer?: ReactNode; headerAction?: ReactNode; white?: boolean;
  keyboard?: boolean; standalone?: boolean; scrollRef?: Ref<ScrollView>; keyboardShouldPersistTaps?: 'handled' | 'always';
}>) {
  const content = <>
      <View style={styles.header}>
        {back && <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={back}
          style={({ pressed }) => [styles.back, pressed && styles.surfacePressed]}>
          <Icon name="back" size={18} />
        </Pressable>}
        <Text accessibilityRole="header" style={[styles.headerText, !back && !headerAction && styles.rootTitle]}>{title}</Text>
        {headerAction}
      </View>
      <ScrollView ref={scrollRef} style={[styles.page, white && styles.white]} keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        keyboardDismissMode={keyboard ? 'on-drag' : 'none'}
        contentContainerStyle={styles.content}>
        {children}
      </ScrollView>
      {footer && <View style={styles.footer}>{footer}</View>}
  </>;
  return <EdgeBackGesture onBack={back}>
    <SafeAreaView edges={standalone ? ['top', 'left', 'right', 'bottom'] : ['top', 'left', 'right']} style={styles.safe}>
      {keyboard ? <KeyboardAvoidingView behavior="padding" style={styles.safe}>{content}</KeyboardAvoidingView> : content}
    </SafeAreaView>
  </EdgeBackGesture>;
}

export function Panel({ children, tint }: PropsWithChildren<{ tint?: boolean }>) {
  return <View style={[styles.panel, tint && styles.tint]}>{children}</View>;
}

export function Heading({ children }: PropsWithChildren) {
  return <Text accessibilityRole="header" style={styles.heading}>{children}</Text>;
}

export function Label({ children }: PropsWithChildren) {
  return <Text style={styles.label}>{children}</Text>;
}

export function Avatar({ user }: { user: Pick<User, 'displayName' | 'avatarUrl'> }) {
  const initials = user.displayName.trim().split(/\s+/).slice(-2).map((name) => Array.from(name)[0]).join('');
  return <View aria-hidden style={styles.avatar}>
    <Text style={styles.initials}>{initials.toLocaleUpperCase('vi')}</Text>
    {user.avatarUrl && <Image source={user.avatarUrl} contentFit="cover" style={StyleSheet.absoluteFill} />}
  </View>;
}

type IconName = ComponentProps<typeof Icon>['name'];

export function TileIcon({ icon, danger }: { icon: IconName; danger?: boolean }) {
  return <View aria-hidden style={[styles.tile, danger && styles.dangerTile]}>
    <Icon name={icon} size={23} color={palette.action} />
  </View>;
}

export function Body({ children }: PropsWithChildren) {
  return <Text style={styles.body}>{children}</Text>;
}

export function Notice({ children, error = false, title }: PropsWithChildren<{ error?: boolean; title?: string }>) {
  return (
    <View style={error ? styles.error : styles.notice} accessibilityLiveRegion="polite">
      {title && <Text style={styles.noticeTitle}>{title}</Text>}
      <Text style={[styles.body, error && styles.errorText]}>{children}</Text>
    </View>
  );
}

export function Failure({ failure }: { failure?: { cause: unknown } }) {
  return failure ? <Notice error>{actionError(failure.cause)}</Notice> : null;
}

export function Button({ label, onPress, disabled = false, tone = 'primary' }: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'primary' | 'secondary' | 'danger' | 'plain';
}) {
  const pressedStyle = tone === 'primary' ? styles.primaryPressed : tone === 'danger' ? styles.dangerPressed : styles.surfacePressed;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} onPress={onPress} disabled={disabled}
      style={({ pressed }) => [styles.button, styles[tone], pressed && !disabled && pressedStyle, disabled && styles.buttonDisabled]}>
      <Text style={[styles.buttonText, tone === 'secondary' && styles.secondaryText, tone === 'plain' && styles.plainText,
        disabled && styles.buttonDisabledText]}>{label}</Text>
    </Pressable>
  );
}

export function ApplicationCvPanel({ application, own, cvId, pending, demoCv, open, share }: {
  application: Application; own: boolean; cvId?: string; pending: boolean;
  demoCv: boolean; open: () => void; share: (cvId: string | null) => void;
}) {
  const { cvShared, canDownloadCv, status } = application;
  const sharingStatus = !cvShared ? 'Chưa chia sẻ CV cho đơn này.' : status === 'PENDING'
    ? 'Đã chia sẻ CV cho đơn này.' : 'Đơn đã được xử lý. Trưởng đội đã hết quyền xem CV.';
  return <Panel>
    <Label>CV đính kèm</Label>
    <Body>{sharingStatus}</Body>
    {canDownloadCv && <Button label="Mở CV" tone="secondary" disabled={pending} onPress={open} />}
    {demoCv && <Body>Bản demo chỉ có thông tin chia sẻ CV.</Body>}
    {own && status === 'PENDING' && (cvShared || cvId) &&
      <Button label={cvShared ? 'Thu hồi chia sẻ CV' : 'Chia sẻ CV hiện hành'} tone="secondary"
        disabled={pending} onPress={() => share(cvShared ? null : cvId ?? null)} />}
  </Panel>;
}

export function Status({ status }: { status: Application['status'] }) {
  return <Badge tone={status === 'PENDING' ? 'warning' : status === 'ACCEPTED' ? undefined : 'neutral'}>{statuses[status]}</Badge>;
}

export function Row({ title, subtitle, onPress, icon, menu, children }: PropsWithChildren<{
  title: string; subtitle?: string; onPress?: () => void; icon?: IconName; menu?: boolean;
}>) {
  const body = <>{icon && <TileIcon icon={icon} />}<View style={styles.rowText}>
    <Text style={styles.rowTitle}>{title}</Text>
    {subtitle && <Body>{subtitle}</Body>}
    {children}
  </View>{onPress && <Icon name="chevron" size={16} color={colors.muted} />}</>;

  return onPress
    ? <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [styles.row, menu && styles.menuRow, pressed && styles.dim]}>{body}</Pressable>
    : <View style={styles.row}>{body}</View>;
}

export function LoadState({ query, empty, emptyIcon }: {
  query: { result: { status: 'loading' | 'ready' | 'error'; error?: unknown }; retry: () => void };
  empty: string; emptyIcon?: IconName;
}) {
  return <QueryState status={query.result.status} error={query.result.error} retry={query.retry}
    empty={empty} emptyIcon={emptyIcon} />;
}

export function PageItems<T>({ pages, empty, emptyIcon, children }: {
  pages: Parameters<typeof LoadState>[0]['query'] & Parameters<typeof MoreResults>[0] & { items: T[]; refreshError?: unknown };
  empty: string;
  emptyIcon?: IconName;
  children: (item: T) => React.ReactNode;
}) {
  if (pages.refreshError) return <>
    <Notice error>Chưa đồng bộ được danh sách. Dữ liệu đang hiển thị có thể đã thay đổi.</Notice>
    <Button label="Thử tải lại" tone="secondary" onPress={pages.retry} />
    {pages.items.map(children)}
  </>;
  if (!pages.items.length) return <LoadState query={pages} empty={empty} emptyIcon={emptyIcon} />;
  return <>{pages.items.map(children)}<MoreResults {...pages} /></>;
}

export type Confirmation = {
  title: string; detail: string; label: string; icon?: IconName; danger?: boolean; disabled?: boolean; run: () => void;
};

export function Dialog({ title, detail, icon = 'people', danger, back, children }: PropsWithChildren<{
  title?: string; detail?: string; icon?: IconName; danger?: boolean; back?: () => void;
}>) {
  const content = <View style={styles.scrim}>
      <ScrollView accessibilityViewIsModal style={styles.sheet} contentContainerStyle={styles.sheetContent}
        keyboardShouldPersistTaps="handled">
        {title && <>
          <TileIcon icon={icon} danger={danger} />
          <Text accessibilityRole="header" style={styles.dialogTitle}>{title}</Text>
        </>}
        {detail && <Body>{detail}</Body>}
        {children}
      </ScrollView>
    </View>;
  return back ? <EdgeBackGesture onBack={back}>{content}</EdgeBackGesture> : content;
}

export function ConfirmSheet({ action, cancel, pending }: {
  action: Confirmation | null; cancel: () => void; pending: boolean;
}) {
  if (!action) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={pending ? undefined : cancel}>
      <Dialog title={action.title} detail={action.detail} icon={action.icon} danger={action.danger}>
        <Button label={pending ? 'Đang xử lý…' : action.label} onPress={action.run} tone={action.danger ? 'danger' : 'primary'}
          disabled={pending || action.disabled} />
        <Button label="Hủy" onPress={cancel} tone="plain" disabled={pending} />
      </Dialog>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  page: { flex: 1, backgroundColor: palette.surface },
  white: { backgroundColor: colors.paper },
  content: { paddingHorizontal: 24, paddingVertical: 16, paddingBottom: 28, gap: 14 },
  footer: { paddingHorizontal: 24, paddingVertical: 10, borderTopWidth: 1, borderTopColor: palette.outline },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 56, backgroundColor: colors.paper, paddingHorizontal: 24, gap: 8 },
  headerText: { color: palette.ink, fontSize: 16, fontWeight: '700', flex: 1 },
  rootTitle: { fontSize: 26, fontWeight: '800' },
  back: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 14 },
  panel: { gap: 8, padding: 14, backgroundColor: colors.paper, borderColor: palette.outline, borderWidth: 1, borderRadius: 14 },
  tint: { backgroundColor: colors.mint },
  heading: { fontSize: 19, lineHeight: 24, fontWeight: '800', color: palette.ink },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '700', color: palette.ink },
  body: { fontSize: 14, lineHeight: 20, color: colors.muted },
  tile: { width: 48, height: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.mint },
  dangerTile: { backgroundColor: '#F8EDEC' },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.mint, alignItems: 'center',
    justifyContent: 'center', overflow: 'hidden' },
  initials: { color: palette.action, fontWeight: '700', fontSize: 14 },
  notice: { padding: 14, backgroundColor: colors.amberSurface, borderRadius: 12 },
  noticeTitle: { color: colors.amber, fontWeight: '700', fontSize: 14, marginBottom: 4 },
  error: { padding: 14, backgroundColor: '#F8EDEC', borderRadius: 12 },
  errorText: { color: palette.red },
  button: { minHeight: 52, justifyContent: 'center', alignItems: 'center', padding: 12, borderRadius: 12, borderWidth: 1 },
  primary: { backgroundColor: palette.action, borderColor: palette.action },
  primaryPressed: { backgroundColor: colors.tealDark, borderColor: colors.tealDark },
  secondary: { backgroundColor: colors.paper, borderColor: palette.outline },
  danger: { backgroundColor: palette.red, borderColor: palette.red },
  dangerPressed: { backgroundColor: '#873632', borderColor: '#873632' },
  surfacePressed: { backgroundColor: colors.mint },
  buttonDisabled: { backgroundColor: colors.surface, borderColor: colors.border },
  buttonDisabledText: { color: colors.muted },
  plain: { borderColor: 'transparent', minHeight: 48 },
  plainText: { color: colors.muted, fontSize: 13 },
  buttonText: { fontSize: 15, lineHeight: 21, fontWeight: '600', color: colors.paper, textAlign: 'center' },
  secondaryText: { color: palette.action },
  dim: { opacity: 0.65 },
  row: { padding: 15, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.paper,
    borderWidth: 1, borderColor: palette.outline, borderRadius: 14 },
  menuRow: { borderWidth: 0, borderBottomWidth: 1, borderRadius: 0, paddingHorizontal: 0, paddingVertical: 10,
    backgroundColor: 'transparent' },
  rowText: { flex: 1, gap: 6 },
  rowTitle: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: palette.ink },
  scrim: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, backgroundColor: '#17263866' },
  sheet: { width: '100%', maxWidth: 327, maxHeight: '90%', flexGrow: 0, borderRadius: 24,
    backgroundColor: colors.paper, elevation: 5, shadowColor: '#192739', shadowOpacity: 0.12, shadowRadius: 18 },
  dialogTitle: { color: palette.ink, fontSize: 18, lineHeight: 24, fontWeight: '800' },
  sheetContent: { padding: 24, gap: 12 },
});
