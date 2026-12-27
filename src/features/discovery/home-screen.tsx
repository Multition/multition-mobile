import { Image } from 'expo-image';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, SectionList, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useMessagingUnread } from '@/features/messaging/view-models';

import type { Category } from './api';
import { categoryLabels, colors, CompetitionCard, Icon, MoreResults, QueryState } from './ui';
import { useHomeViewModel } from './view-models';

const categories = Object.keys(categoryLabels) as Category[];

export function HomeScreen({ openCompetition, openMessages }: {
  openCompetition: (id: string) => void; openMessages: () => void;
}) {
  const { category, setCategory, competitions, currentTime } = useHomeViewModel();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { conversationIds, requestIds } = useMessagingUnread();
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 340 || width / fontScale < 300;
  const unreadCount = conversationIds.length + requestIds.length;
  const filterLabel = category ? categoryLabels[category] : 'Tất cả lĩnh vực';

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <View style={styles.headerBar}>
        <View style={styles.brand}>
          <Image aria-hidden source={require('@/assets/images/multition-logo.png')} contentFit="contain" style={styles.logo} />
          <Text numberOfLines={1} maxFontSizeMultiplier={1.5} style={styles.brandText}>Multition</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={unreadCount ? `Tin nhắn, ${unreadCount} mục chưa đọc` : 'Tin nhắn'} onPress={openMessages}
          style={({ pressed }) => [styles.messages, compact && styles.compactMessages, pressed && styles.messagesPressed]}>
          <Image aria-hidden source={require('@/assets/images/messaging/chat.svg')}
            contentFit="contain" tintColor={colors.ink} style={styles.messageIcon} />
          {!compact && <Text style={styles.messageLabel}>Tin nhắn</Text>}
          {unreadCount > 0 && <Text style={styles.unreadBadge}>{unreadCount > 99 ? '99+' : unreadCount}</Text>}
        </Pressable>
      </View>
      <SectionList
        style={styles.feed}
        contentContainerStyle={styles.content}
        sections={[{ key: 'featured', data: competitions.items }]}
        refreshing={competitions.refreshing}
        onRefresh={competitions.retry}
        stickySectionHeadersEnabled={false}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <CompetitionCard item={item} hero={index === 0} currentTime={currentTime} onPress={() => openCompetition(item.id)} />
        )}
        ListHeaderComponent={<Text accessibilityRole="header" style={styles.title}>Cuộc thi nổi bật</Text>}
        renderSectionHeader={() => (
          <Pressable accessibilityRole="button" accessibilityLabel={`Lọc lĩnh vực, ${filterLabel}`}
            accessibilityState={{ expanded: filtersOpen }} onPress={() => setFiltersOpen(true)}
            style={({ pressed }) => [styles.filter, pressed && styles.filterPressed]}>
            <Text style={styles.filterText}>{filterLabel}</Text>
            <View style={styles.filterArrow}><Icon name="chevron" size={16} /></View>
          </Pressable>
        )}
        renderSectionFooter={() => competitions.items.length === 0 && !competitions.refreshError ? (
          <QueryState skeleton
            status={competitions.result.status}
            error={competitions.result.status === 'error' ? competitions.result.error : undefined}
            empty={category ? 'Chưa có cuộc thi nổi bật trong lĩnh vực này.' : 'Chưa có cuộc thi nổi bật.'}
            emptyIcon="trophy"
            emptyAction={category ? { label: 'Xem tất cả lĩnh vực', onPress: () => setCategory(undefined) } : undefined}
            retry={competitions.retry}
          />
        ) : null}
        ListFooterComponent={competitions.refreshError ? <QueryState status="error" error={competitions.refreshError}
          retry={competitions.retry} empty="" /> : <MoreResults {...competitions} />}
      />
      <Modal transparent visible={filtersOpen} animationType="fade" onRequestClose={() => setFiltersOpen(false)}>
        <View style={styles.filterOverlay}>
          <Pressable accessibilityRole="button" accessibilityLabel="Đóng bộ lọc" style={StyleSheet.absoluteFill}
            onPress={() => setFiltersOpen(false)} />
          <SafeAreaView edges={['bottom']} accessibilityViewIsModal style={styles.filterSheet}>
            <Text accessibilityRole="header" style={styles.filterHeading}>Lĩnh vực</Text>
            <ScrollView>
              {[undefined, ...categories].map((value) => (
                <Pressable key={value ?? 'all'} accessibilityRole="radio" accessibilityState={{ checked: category === value }}
                  onPress={() => { setCategory(value); setFiltersOpen(false); }}
                  style={[styles.filterChoice, category === value && styles.filterPressed]}>
                  <Text style={styles.filterText}>{value ? categoryLabels[value] : 'Tất cả lĩnh vực'}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  content: {
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  feed: { flex: 1 },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 10,
    paddingBottom: 8,
    paddingHorizontal: 24,
  },
  brand: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logo: {
    width: 32,
    height: 32,
  },
  messages: {
    minHeight: 48,
    maxWidth: '58%',
    flexShrink: 1,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.teal,
  },
  compactMessages: { minWidth: 48, gap: 5, paddingHorizontal: 10 },
  messagesPressed: { borderColor: colors.tealDark },
  messageIcon: { width: 20, height: 20 },
  messageLabel: { color: colors.ink, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  unreadBadge: { minWidth: 22, paddingHorizontal: 5, paddingVertical: 2, borderRadius: 12, overflow: 'hidden',
    backgroundColor: colors.tealDark, color: colors.paper, fontSize: 12, fontWeight: '700', textAlign: 'center' },
  brandText: {
    flexShrink: 1,
    fontSize: 19,
    fontWeight: '800',
    color: colors.ink,
  },
  title: {
    fontSize: 29,
    lineHeight: 36,
    fontWeight: '800',
    letterSpacing: -0.6,
    color: colors.ink,
    marginTop: 6,
    marginBottom: 12,
  },
  filter: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 12,
    marginBottom: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterText: { color: colors.ink, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  filterArrow: { transform: [{ rotate: '90deg' }] },
  filterPressed: { backgroundColor: colors.mint },
  filterOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#17263866' },
  filterSheet: { maxHeight: '75%', backgroundColor: colors.paper, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 20, paddingTop: 16 },
  filterHeading: { fontSize: 19, color: colors.ink, fontWeight: '800', marginBottom: 10 },
  filterChoice: { minHeight: 48, paddingHorizontal: 12, justifyContent: 'center', borderRadius: 12 },
});
