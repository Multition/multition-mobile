import { Image } from 'expo-image';
import type { PropsWithChildren, ReactNode } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EdgeBackGesture } from '@/components/edge-back-gesture';
import { Button } from '@/features/applications/ui';
import { useAccount } from '@/features/profile/account';
import { registrationClosed } from '@/lib/vietnam-date';

import type { Competition, RecruitmentPost, RecruitmentPostDetail } from './api';
import {
  ActionButton, Badge, categoryLabels, colors, Cover, formatDate, formatHours, formatTeamSize, Icon, modes, MoreResults, QueryState,
} from './ui';
import { useCompetitionViewModel, useRecruitmentViewModel } from './view-models';

function DetailFrame({ title, goBack, children }: PropsWithChildren<{ title: string; goBack: () => void }>) {
  return (
    <EdgeBackGesture onBack={goBack}>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
        <View style={styles.navigation}>
          <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={goBack}
            style={({ pressed }) => [styles.back, pressed && styles.navigationPressed]}>
            <Icon name="back" size={19} />
          </Pressable>
          <Text accessibilityRole="header" style={styles.navigationTitle} numberOfLines={2}>{title}</Text>
        </View>
        {children}
      </SafeAreaView>
    </EdgeBackGesture>
  );
}

export function CompetitionScreen({ id, goBack, openPost, publish }: {
  id?: string;
  goBack: () => void;
  openPost: (id: string) => void;
  publish: (competitionId: string) => void;
}) {
  const { competition, posts, openOfficialSource, linkError } = useCompetitionViewModel(id);
  const result = competition.result;

  if (result.status !== 'ready') {
    return (
      <DetailFrame title="Cuộc thi" goBack={goBack}>
        <QueryState status={result.status} error={result.status === 'error' ? result.error : undefined}
          retry={competition.retry} empty="Không tìm thấy cuộc thi."
        />
      </DetailFrame>
    );
  }

  const item = result.data;
  const size = formatTeamSize(item);

  return (
    <DetailFrame title="Cuộc thi" goBack={goBack}>
      <FlatList
        style={styles.competitionList}
        contentContainerStyle={styles.competitionContent}
        data={posts.items}
        keyExtractor={(post) => post.id}
        renderItem={({ item: post }) => (
          <CompetitionPostCard post={post} locationLabel={item.locationLabel} onPress={() => openPost(post.id)} />
        )}
        ItemSeparatorComponent={CardSpacing}
        ListHeaderComponentStyle={styles.competitionHeader}
        ListHeaderComponent={
          <View style={styles.section}>
            <View style={styles.banner}><Cover url={item.coverImageUrl} category={item.category} size="banner" /></View>
            <Badge>{categoryLabels[item.category]}</Badge>
            <Text accessibilityRole="header" style={styles.title}>{item.title}</Text>
            <Text style={styles.body}>{[item.organizerName, item.locationLabel].filter(Boolean).join(' · ')}</Text>
            <View style={styles.metrics}>
              {item.mode && <Metric value={modes[item.mode]} label="Hình thức" />}
              {size && <Metric value={size} label="Quy mô đội" />}
              <Metric value={item.registrationDeadlineAt ? formatDate(item.registrationDeadlineAt) : 'Chưa công bố'}
                label="Hạn đăng ký"
              />
            </View>
            <View style={styles.actionRow}>
              <ActionButton label="Nguồn chính thức" icon="external" onPress={openOfficialSource} />
            </View>
            {linkError && <Text accessibilityLiveRegion="polite" style={styles.body}>Không mở được trang chính thức.</Text>}
            <View style={styles.about}>
              <Text accessibilityRole="header" style={styles.heading}>Về cuộc thi</Text>
              <Text style={styles.body}>{item.description.trim() || 'Ban tổ chức chưa công bố mô tả.'}</Text>
            </View>
            <Text accessibilityRole="header" style={styles.heading}>Các đội thi đang tuyển</Text>
          </View>
        }
        ListEmptyComponent={<View style={styles.section}>
          <QueryState status={posts.result.status}
            error={posts.result.status === 'error' ? posts.result.error : undefined}
            retry={posts.retry} empty={registrationClosed(item.registrationDeadlineAt) ? 'Cuộc thi đã hết hạn đăng ký.' : 'Cuộc thi này chưa có đội đang tuyển.'} emptyIcon="people"
          />
          {posts.result.status === 'ready' && !posts.hasMore && !registrationClosed(item.registrationDeadlineAt) && (item.maxTeamSize ?? Infinity) >= 2 &&
            <Button label="Đăng tuyển cho cuộc thi này" tone="secondary" onPress={() => publish(item.id)} />}
        </View>}
        ListFooterComponent={<MoreResults {...posts} />}
      />
    </DetailFrame>
  );
}

function CardSpacing() {
  return <View style={styles.cardSpacing} />;
}

function CaptainAvatar({ captain, large = false }: {
  captain: RecruitmentPost['captain'];
  large?: boolean;
}) {
  const initials = captain.displayName.trim().split(/\s+/).slice(-2)
    .map((word) => Array.from(word)[0]).join('').toLocaleUpperCase('vi');

  return (
    <View aria-hidden style={[styles.avatar, large && styles.avatarLarge]}>
      <Text style={[styles.avatarText, large && styles.avatarTextLarge]}>{initials}</Text>
      {captain.avatarUrl && (
        <Image source={captain.avatarUrl} contentFit="cover" style={StyleSheet.absoluteFill} />
      )}
    </View>
  );
}

function CompetitionPostCard({ post, locationLabel, onPress }: {
  post: RecruitmentPost;
  locationLabel: Competition['locationLabel'];
  onPress: () => void;
}) {
  const location = [modes[post.commitment.mode], locationLabel].filter(Boolean).join(' · ');

  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [styles.postCard, pressed && styles.postCardPressed]}
    >
      <View style={styles.cardMain}>
        <Cover url={post.competition.coverImageUrl} category={post.competition.category} size="post" />
        <View style={styles.cardText}>
          <Text style={styles.cardTitle}>{post.team.name} · {post.role}</Text>
          <Text style={styles.cardMeta}>{post.competition.title}</Text>
          <Text style={styles.cardMeta}>{location}</Text>
          <View style={styles.badges}>
            {!!post.requiredSkills[0] && <Badge>{post.requiredSkills[0]}</Badge>}
            <Badge tone="neutral">{formatHours(post.commitment)}/tuần</Badge>
          </View>
        </View>
      </View>
      <View style={styles.cardFooter}>
        <CaptainAvatar captain={post.captain} />
        <Text style={[styles.cardMeta, styles.cardFooterText]}>
          {post.captain.displayName} · còn {post.slotsRemaining} vị trí
        </Text>
        <Icon name="chevron" size={18} color={colors.muted} />
      </View>
    </Pressable>
  );
}

const postStatuses: Record<RecruitmentPostDetail['status'], string> = {
  OPEN: 'Đang tuyển',
  CLOSED: 'Đã đóng tuyển',
  EXPIRED: 'Đã hết hạn',
  FILLED: 'Đã đủ người',
};

const verificationLabels = {
  PENDING_VERIFICATION: 'Cuộc thi chưa xác minh',
  REJECTED: 'Đề xuất đã bị từ chối',
  MERGED: 'Cuộc thi đã được gộp',
} as const;

export function RecruitmentScreen({ id, goBack, apply, applicationActions, requestChat }: {
  id?: string;
  goBack: () => void;
  apply: (postId: string) => void;
  requestChat: (recipientId: string, postId: string) => void;
  applicationActions: (applicationId: string, verificationPending: boolean, refreshPost: () => void) => ReactNode;
}) {
  const { result, retry } = useRecruitmentViewModel(id);
  const { me } = useAccount();

  if (result.status !== 'ready') {
    return (
      <DetailFrame title="Bài tuyển" goBack={goBack}>
        <QueryState status={result.status} error={result.status === 'error' ? result.error : undefined}
          retry={retry} empty="Không tìm thấy bài tuyển."
        />
      </DetailFrame>
    );
  }

  const post = result.data;
  const verification = post.competition.verificationStatus;
  const { applicationId, applyBlockedReason } = post.viewer;
  const canApply = post.status === 'OPEN' && !applyBlockedReason;
  const verificationPending = verification === 'PENDING_VERIFICATION';
  const footer = applicationId ? applicationActions(applicationId, verificationPending, retry)
    : canApply ? <Button label={post.viewer.canReapply ? 'Ứng tuyển lại' : 'Ứng tuyển'} onPress={() => apply(post.id)} />
      : <Text style={styles.footerMessage}>{applyBlockedReason === 'ALREADY_IN_TEAM'
        ? 'Bạn đã có đội trong cuộc thi này.' : 'Bài tuyển đã dừng nhận đơn.'}</Text>;
  const deadline = formatDate(post.closesAt);

  return (
    <DetailFrame title={`Đội ${post.team.name}`} goBack={goBack}>
      <ScrollView style={styles.recruitmentScroll} contentContainerStyle={styles.recruitmentContent}>
        <View style={styles.banner}>
          <Cover url={post.competition.coverImageUrl} category={post.competition.category} size="recruitment" />
        </View>
        <View style={styles.badges}>
          <Badge>
            {post.status === 'OPEN' ? `Còn ${post.slotsRemaining} vị trí` : postStatuses[post.status]}
          </Badge>
          {verification !== 'VERIFIED' && <Badge tone="warning">{verificationLabels[verification]}</Badge>}
        </View>
        <Text accessibilityRole="header" style={styles.title}>{post.team.name} tuyển {post.role}</Text>
        <Text style={styles.body}>{post.competition.title}</Text>
        <Text style={styles.cardMeta}><Text style={styles.strong}>Hạn nhận đơn </Text>{deadline}</Text>
        {post.competition.reviewReason && <Text style={styles.body}>{post.competition.reviewReason}</Text>}
        <View style={styles.metrics}>
          <Metric value={`${post.confirmedMemberCount}/${post.targetTeamSize}`} label="Thành viên" />
          <Metric value={formatHours(post.commitment)} label="Mỗi tuần" />
          <Metric value={modes[post.commitment.mode]} label="Hình thức" />
        </View>
        <Text accessibilityRole="header" style={styles.heading}>Mô tả vị trí</Text>
        {!!post.requiredSkills.length && (
          <View style={styles.badges}>
            {post.requiredSkills.map((skill, index) => <Badge key={`${skill}-${index}`}>{skill}</Badge>)}
          </View>
        )}
        <Text style={styles.body}>{post.description}</Text>
        {post.goal && <Text style={styles.body}><Text style={styles.strong}>Mục tiêu </Text>{post.goal}</Text>}
        <View style={styles.captainCard}>
          <View style={styles.captainHeading}>
            <CaptainAvatar captain={post.captain} large />
            <View style={styles.cardText}>
              <Text style={styles.cardTitle}>{post.captain.displayName}</Text>
              <Text style={styles.cardMeta}>Trưởng đội</Text>
            </View>
          </View>
          {me?.userId !== post.captain.id && <Button label="Yêu cầu trò chuyện"
            tone="secondary" onPress={() => requestChat(post.captain.id, post.id)} />}
        </View>
      </ScrollView>
      <View style={styles.recruitmentFooter}>{footer}</View>
    </DetailFrame>
  );
}

function Metric({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  navigation: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingHorizontal: 16,
    gap: 8,
  },
  back: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  navigationPressed: { backgroundColor: colors.mint },
  navigationTitle: {
    flex: 1,
    fontSize: 17,
    color: colors.ink,
    fontWeight: '700',
  },
  competitionList: {
    backgroundColor: colors.surface,
  },
  competitionContent: {
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 24,
  },
  competitionHeader: {
    marginBottom: 16,
  },
  about: {
    gap: 12,
    marginTop: 4,
  },
  cardSpacing: {
    height: 16,
  },
  postCard: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  postCardPressed: {
    backgroundColor: colors.mint,
  },
  cardMain: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  cardText: {
    flex: 1,
    gap: 5,
  },
  cardTitle: {
    fontSize: 16,
    lineHeight: 22,
    color: colors.ink,
    fontWeight: '700',
  },
  cardMeta: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardFooterText: {
    flex: 1,
  },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarLarge: {
    width: 46,
    height: 46,
    borderRadius: 23,
  },
  avatarText: {
    fontSize: 11,
    color: colors.teal,
    fontWeight: '700',
  },
  avatarTextLarge: {
    fontSize: 15,
  },
  section: {
    gap: 14,
  },
  banner: {
    overflow: 'hidden',
    borderRadius: 20,
  },
  title: {
    color: colors.ink,
    fontWeight: '800',
    fontSize: 25,
    lineHeight: 31,
    letterSpacing: -0.4,
  },
  heading: {
    color: colors.ink,
    fontWeight: '700',
    fontSize: 18,
    lineHeight: 24,
    marginTop: 5,
  },
  body: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
  },
  strong: {
    color: colors.ink,
    fontWeight: '700',
  },
  metrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metric: {
    flexGrow: 1,
    flexBasis: 90,
    gap: 5,
    backgroundColor: colors.mint,
    borderRadius: 12,
    padding: 11,
  },
  metricValue: {
    color: colors.teal,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '700',
  },
  metricLabel: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 16,
  },
  footerMessage: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center', padding: 8 },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  actionRow: {
    alignItems: 'flex-start',
  },
  recruitmentScroll: {
    flex: 1,
  },
  recruitmentContent: {
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 20,
    gap: 16,
  },
  captainCard: {
    gap: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
  },
  captainHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  recruitmentFooter: {
    backgroundColor: colors.paper,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: 24,
    paddingVertical: 12,
    gap: 8,
  },
});
