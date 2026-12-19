import { Image } from 'expo-image';
import { Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Category } from './api';
import { categoryLabels, colors, CompetitionCard, MoreResults, QueryState } from './ui';
import { useHomeViewModel } from './view-models';

const categories = Object.keys(categoryLabels) as Category[];

export function HomeScreen({ openCompetition, openMessages }: {
  openCompetition: (id: string) => void; openMessages: () => void;
}) {
  const { category, setCategory, competitions, currentTime } = useHomeViewModel();

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <View style={styles.headerBar}>
        <View style={styles.brand}>
          <Image aria-hidden source={require('@/assets/images/multition-logo.png')} contentFit="contain" style={styles.logo} />
          <Text style={styles.brandText}>Multition</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Tin nhắn" onPress={openMessages}
          style={({ pressed }) => [styles.messages, pressed && styles.messagesPressed]}>
          <Image aria-hidden source={require('@/assets/images/messaging/chat.svg')}
            contentFit="contain" tintColor={colors.ink} style={styles.messageIcon} />
          <Text style={styles.messageLabel}>Tin nhắn</Text>
        </Pressable>
      </View>
      <SectionList
        style={styles.feed}
        contentContainerStyle={styles.content}
        sections={[{ key: 'featured', data: competitions.items }]}
        refreshing={competitions.refreshing}
        onRefresh={competitions.retry}
        stickySectionHeadersEnabled
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <CompetitionCard item={item} hero={index === 0} currentTime={currentTime} onPress={() => openCompetition(item.id)} />
        )}
        ListHeaderComponent={<Text accessibilityRole="header" style={styles.title}>Cuộc thi nổi bật</Text>}
        renderSectionHeader={() => (
          <View style={styles.filters}>
            {[undefined, ...categories].map((value) => {
              const selected = category === value;
              return (
                <Pressable key={value ?? 'all'} accessibilityRole="button" accessibilityState={{ selected }}
                  onPress={() => setCategory(value)}
                  style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && styles.chipPressed]}>
                  <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                    {value ? categoryLabels[value] : 'Tất cả'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
        renderSectionFooter={() => competitions.items.length === 0 ? (
          <QueryState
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
  messagesPressed: { borderColor: colors.tealDark },
  messageIcon: { width: 20, height: 20 },
  messageLabel: { color: colors.ink, fontSize: 14, fontWeight: '700', flexShrink: 1 },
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
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: 14,
    backgroundColor: colors.paper,
  },
  chip: {
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 48,
    paddingHorizontal: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: colors.surface,
  },
  chipSelected: {
    backgroundColor: colors.mint,
    borderColor: colors.teal,
  },
  chipPressed: { backgroundColor: colors.mint },
  chipText: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextSelected: {
    color: colors.teal,
  },
});
