import { Image } from 'expo-image';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { PropsWithChildren } from 'react';
import { ActivityIndicator, type ColorValue, Pressable, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '@/lib/api';

import type { Category, Competition, CompetitionSummary, RecruitmentPost } from './api';

export const colors = {
  ink: '#14283D',
  muted: '#52636C',
  teal: '#087E78',
  tealDark: '#065E59',
  mint: '#E7F4F1',
  surface: '#F2F5F0',
  border: '#D7E1DB',
  paper: '#FFFFFF',
  amber: '#78480B',
  amberSurface: '#FFF2DA',
};

export const categoryLabels: Record<Category, string> = {
  TECHNOLOGY: 'Công nghệ',
  BUSINESS: 'Kinh doanh',
  DESIGN: 'Thiết kế',
  MARKETING: 'Marketing',
  FINANCE: 'Tài chính',
  ENVIRONMENT: 'Môi trường',
  OTHER: 'Khác',
};

export const modes = { ONLINE: 'Trực tuyến', IN_PERSON: 'Trực tiếp', HYBRID: 'Kết hợp' } as const;

const symbols = {
  home: {
    ios: 'house',
    android: 'home',
    web: 'home',
  },
  search: {
    ios: 'magnifyingglass',
    android: 'search',
    web: 'search',
  },
  activity: {
    ios: 'person',
    android: 'person_outline',
    web: 'person_outline',
  },
  people: {
    ios: 'person.2',
    android: 'group',
    web: 'group',
  },
  document: {
    ios: 'doc.text',
    android: 'description',
    web: 'description',
  },
  success: {
    ios: 'checkmark.square',
    android: 'check_box',
    web: 'check_box',
  },
  chat: {
    ios: 'bubble.left',
    android: 'chat_bubble_outline',
    web: 'chat_bubble_outline',
  },
  calendar: {
    ios: 'calendar',
    android: 'event',
    web: 'event',
  },
  notifications: {
    ios: 'bell',
    android: 'notifications_none',
    web: 'notifications_none',
  },
  privacy: {
    ios: 'shield',
    android: 'shield',
    web: 'shield',
  },
  back: {
    ios: 'chevron.left',
    android: 'arrow_back_ios_new',
    web: 'arrow_back_ios_new',
  },
  forward: {
    ios: 'arrow.right',
    android: 'arrow_forward',
    web: 'arrow_forward',
  },
  check: { ios: 'checkmark', android: 'check', web: 'check' },
  send: { ios: 'arrow.up', android: 'arrow_upward', web: 'arrow_upward' },
  chevron: {
    ios: 'chevron.right',
    android: 'chevron_right',
    web: 'chevron_right',
  },
  external: {
    ios: 'arrow.up.right',
    android: 'north_east',
    web: 'north_east',
  },
  clear: {
    ios: 'xmark',
    android: 'close',
    web: 'close',
  },
  trophy: {
    ios: 'trophy',
    android: 'emoji_events',
    web: 'emoji_events',
  },
  code: {
    ios: 'chevron.left.forwardslash.chevron.right',
    android: 'code',
    web: 'code',
  },
  design: {
    ios: 'square.on.square',
    android: 'design_services',
    web: 'design_services',
  },
  business: {
    ios: 'briefcase',
    android: 'work_outline',
    web: 'work_outline',
  },
  goal: {
    ios: 'scope',
    android: 'track_changes',
    web: 'track_changes',
  },
  finance: {
    ios: 'chart.line.uptrend.xyaxis',
    android: 'show_chart',
    web: 'show_chart',
  },
  environment: {
    ios: 'leaf',
    android: 'eco',
    web: 'eco',
  },
  error: {
    ios: 'exclamationmark.circle',
    android: 'error_outline',
    web: 'error_outline',
  },
} satisfies Record<string, SymbolViewProps['name']>;

export function Icon({ name, color = colors.ink, size = 22 }: {
  name: keyof typeof symbols;
  color?: ColorValue;
  size?: number;
}) {
  return <SymbolView name={symbols[name]} tintColor={color} size={size} aria-hidden />;
}

const artwork: Record<Category,{ background: string; foreground: string; icon: keyof typeof symbols }> = {
  TECHNOLOGY: {
    background: '#152C54',
    foreground: '#A6EDDF',
    icon: 'code',
  },
  BUSINESS: {
    background: '#364A76',
    foreground: '#DBE7FF',
    icon: 'business',
  },
  DESIGN: {
    background: '#402962',
    foreground: '#F2C0FF',
    icon: 'design',
  },
  MARKETING: {
    background: '#713D37',
    foreground: '#FFE0B8',
    icon: 'goal',
  },
  FINANCE: {
    background: '#18356E',
    foreground: '#BED5FF',
    icon: 'finance',
  },
  ENVIRONMENT: {
    background: '#184D3F',
    foreground: '#CFEEA0',
    icon: 'environment',
  },
  OTHER: {
    background: '#254957',
    foreground: '#D5F3F1',
    icon: 'trophy',
  },
};

const dateFormat = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'Asia/Ho_Chi_Minh',
});

export function formatDate(value: string) {
  return dateFormat.format(new Date(value));
}

function competitionMeta(item: CompetitionSummary) {
  return [categoryLabels[item.category], item.mode && modes[item.mode], item.locationLabel]
    .filter(Boolean).join(' · ');
}

export function formatTeamSize({ minTeamSize: min, maxTeamSize: max }: Pick<Competition, 'minTeamSize' | 'maxTeamSize'>) {
  if (min !== null && max !== null) return min === max ? `${min} thành viên` : `${min}–${max} thành viên`;
  if (min !== null) return `Từ ${min} thành viên`;
  if (max !== null) return `Tối đa ${max} thành viên`;
  return null;
}

export function formatHours({ minHoursPerWeek: min, maxHoursPerWeek: max }: RecruitmentPost['commitment']) {
  const hours = min === max ? min : `${min}–${max}`;
  return `${hours} giờ`;
}

export function Cover({ url, category, size = 'row' }: {
  url: string | null;
  category: Category;
  size?: 'banner' | 'recruitment' | 'row' | 'post';
}) {
  const design = artwork[category];
  const large = size === 'banner' || size === 'recruitment';
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[styles.cover, coverSizes[size], { backgroundColor: design.background }]}
    >
      <View style={[styles.coverRing, large && styles.coverRingLarge, { borderColor: design.foreground }]} />
      <View style={[styles.coverSquare, large && styles.coverSquareLarge, { borderColor: design.foreground }]} />
      <Icon name={design.icon} size={large ? 64 : 30} color={design.foreground} />
      {url && <Image source={url} cachePolicy="memory" contentFit="cover" style={StyleSheet.absoluteFill} />}
    </View>
  );
}

export function CompetitionCard({ item, onPress, currentTime, hero = false }: {
  item: CompetitionSummary;
  onPress: () => void;
  currentTime: number;
  hero?: boolean;
}) {
  const deadline = item.registrationDeadlineAt;
  const registrationClosed = deadline !== null && Date.parse(deadline) <= currentTime;

  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [hero ? styles.hero : styles.row, pressed && styles.pressed]}
    >
      <Cover url={item.coverImageUrl} category={item.category} size={hero ? 'banner' : 'row'} />
      <View style={hero ? styles.heroCaption : styles.rowText}>
        <View style={hero ? styles.rowText : undefined}>
          <Text style={hero ? styles.heroTitle : styles.rowTitle}>{item.title}</Text>
          <Text style={styles.meta}>{competitionMeta(item)}</Text>
          {deadline && (
            <Text style={[styles.meta, !registrationClosed && styles.deadline]}>
              {registrationClosed ? 'Đã đóng đăng ký' : 'Hạn đăng ký'} · {formatDate(deadline)}
            </Text>
          )}
        </View>
        {hero && <View style={styles.arrowBubble}><Icon name="forward" size={20} /></View>}
      </View>
      {!hero && <Icon name="forward" size={20} color={colors.teal} />}
    </Pressable>
  );
}

export function Badge({ children, tone = 'accent' }: PropsWithChildren<{
  tone?: 'accent' | 'neutral' | 'warning';
}>) {
  return (
    <View style={[
      styles.badge,
      tone === 'neutral' && styles.badgeNeutral,
      tone === 'warning' && styles.badgeWarning,
    ]}>
      <Text textBreakStrategy="simple" style={[styles.badgeText, tone === 'neutral' && styles.badgeNeutralText,
        tone === 'warning' && styles.badgeWarningText]}>{children}</Text>
    </View>
  );
}

export function PostCard({ item, onPress }: { item: RecruitmentPost; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [styles.post, pressed && styles.pressed]}
    >
      <View style={styles.postHeading}>
        <Cover url={item.competition.coverImageUrl} category={item.competition.category} size="post" />
        <View style={styles.rowText}>
          <Text style={styles.rowTitle}>{item.team.name} tìm {item.role}</Text>
          <Text style={styles.meta}>{item.competition.title}</Text>
          <Text style={styles.meta}>{modes[item.commitment.mode]} · {formatHours(item.commitment)}/tuần</Text>
        </View>
        <Icon name="forward" size={20} color={colors.teal} />
      </View>
      <View style={styles.badges}>
        <Text style={styles.meta}>{item.captain.displayName}</Text>
        <Badge>Còn {item.slotsRemaining} vị trí</Badge>
        {item.competition.verificationStatus === 'PENDING_VERIFICATION' && (
          <Badge tone="warning">Chưa xác minh</Badge>
        )}
      </View>
    </Pressable>
  );
}

export function errorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.code === 'PROFILE_REQUIRED') return 'Hãy hoàn tất hồ sơ để xem nội dung này.';
    if (error.status === 401) return 'Cần phiên đăng nhập Multition để tải dữ liệu.';
    if (error.status === 403) return 'Bạn chưa có quyền xem nội dung này.';
    if (error.status === 404) return 'Nội dung này không còn khả dụng.';
    if (error.status === 429) return 'Có quá nhiều yêu cầu. Hãy chờ một lát rồi thử lại.';
  }
  return 'Kiểm tra kết nối mạng rồi thử lại.';
}

export function QueryState({ status, error, empty, emptyIcon = 'search', emptyAction, retry, skeleton }: {
  status: 'loading' | 'error' | 'ready';
  error?: unknown;
  empty: string;
  emptyIcon?: keyof typeof symbols;
  emptyAction?: { label: string; onPress: () => void };
  skeleton?: boolean;
  retry: () => void;
}) {
  if (status === 'loading') {
    if (skeleton) return <View accessible accessibilityLabel="Đang tải danh sách" accessibilityState={{ busy: true }}
      accessibilityLiveRegion="polite">
      {[0, 1, 2].map((index) => <View key={index} aria-hidden style={styles.placeholderRow}>
        <View style={styles.placeholderArt} />
        <View style={styles.placeholderText}>
          <View style={styles.placeholderLine} />
          <View style={[styles.placeholderLine, { width: '58%' }]} />
        </View>
      </View>)}
    </View>;
    return (
      <View style={styles.state} accessibilityLiveRegion="polite">
        <ActivityIndicator color={colors.teal} />
        <Text style={styles.stateHint}>Đang tải…</Text>
      </View>
    );
  }

  return (
    <View style={styles.state} accessibilityLiveRegion="polite">
      <View style={styles.stateIcon}><Icon name={status === 'error' ? 'error' : emptyIcon} color={colors.teal} /></View>
      <Text style={styles.stateTitle}>{status === 'error' ? 'Không tải được dữ liệu' : empty}</Text>
      {status === 'error' && (
        <>
          <Text style={styles.stateHint}>{errorMessage(error)}</Text>
          <ActionButton label="Thử lại" onPress={retry} />
        </>
      )}
      {status === 'ready' && emptyAction && <ActionButton {...emptyAction} />}
    </View>
  );
}

export function ActionButton({ label, onPress, icon }: {
  label: string;
  onPress: () => void;
  icon?: keyof typeof symbols;
}) {
  return (
    <Pressable accessibilityRole={icon === 'external' ? 'link' : 'button'} onPress={onPress}
      style={({ pressed }) => [styles.action, pressed && styles.pressed]}
    >
      <Text style={styles.actionText}>{label}</Text>
      {icon && <Icon name={icon} size={18} color={colors.teal} />}
    </Pressable>
  );
}

export function MoreResults({ hasMore, moreStatus, loadMore }: {
  hasMore: boolean;
  moreStatus?: 'loading' | 'ready' | 'error';
  loadMore: () => void;
}) {
  if (!hasMore) return null;
  if (moreStatus === 'loading') return <ActivityIndicator accessibilityLabel="Đang tải thêm" color={colors.teal} />;

  return (
    <View style={styles.more}>
      {moreStatus === 'error' && <Text style={styles.stateHint}>Không tải được trang tiếp theo.</Text>}
      <ActionButton label={moreStatus === 'error' ? 'Thử lại' : 'Xem thêm'} onPress={loadMore} />
    </View>
  );
}

const coverSizes = StyleSheet.create({
  banner: { width: '100%', aspectRatio: 1.9 },
  recruitment: { width: '100%', height: 140 },
  row: { width: 90, height: 66, borderRadius: 11 },
  post: { width: 64, height: 72, borderRadius: 11 },
});

const styles = StyleSheet.create({
  placeholderRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16 },
  placeholderArt: { width: 68, height: 68, borderRadius: 12, backgroundColor: colors.surface },
  placeholderText: { flex: 1, gap: 10 },
  placeholderLine: { width: '85%', height: 14, borderRadius: 7, backgroundColor: colors.surface },
  cover: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  coverRing: {
    position: 'absolute',
    width: 90,
    height: 90,
    borderWidth: 1,
    borderRadius: 60,
    opacity: 0.35,
  },
  coverRingLarge: {
    width: 228,
    height: 228,
    borderRadius: 120,
    left: '40%',
    top: '-22%',
  },
  coverSquare: {
    position: 'absolute',
    width: 48,
    height: 48,
    borderWidth: 1,
    opacity: 0.32,
    transform: [{ rotate: '32deg' }],
  },
  coverSquareLarge: {
    width: 136,
    height: 136,
    left: '16%',
  },
  hero: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 17,
    overflow: 'hidden',
  },
  heroCaption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
  },
  heroTitle: {
    fontSize: 19,
    lineHeight: 24,
    fontWeight: '700',
    color: colors.ink,
  },
  arrowBubble: {
    backgroundColor: colors.mint,
    borderRadius: 13,
    padding: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowText: {
    flex: 1,
    gap: 4,
  },
  rowTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
    color: colors.ink,
  },
  deadline: { color: colors.teal, fontWeight: '600' },
  meta: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  post: {
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: 14,
  },
  postHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  badges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  badge: {
    backgroundColor: colors.mint,
    borderRadius: 8,
    paddingVertical: 4,
    paddingHorizontal: 10,
    alignSelf: 'flex-start',
    flexShrink: 1,
    maxWidth: '100%',
  },
  badgeText: {
    color: colors.teal,
    fontSize: 13,
    fontWeight: '600',
  },
  badgeWarning: {
    backgroundColor: colors.amberSurface,
  },
  badgeWarningText: { color: colors.amber },
  badgeNeutral: {
    backgroundColor: colors.surface,
  },
  badgeNeutralText: { color: colors.muted },
  state: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 44,
    paddingHorizontal: 16,
  },
  stateIcon: {
    backgroundColor: colors.mint,
    padding: 12,
    borderRadius: 24,
  },
  stateTitle: {
    color: colors.ink,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
    textAlign: 'center',
  },
  stateHint: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  action: {
    alignSelf: 'center',
    minHeight: 48,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    backgroundColor: colors.mint,
    borderRadius: 12,
  },
  actionText: {
    color: colors.teal,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
  },
  more: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 16,
  },
  pressed: {
    opacity: 0.65,
  },
});
