import { Image } from 'expo-image';
import { Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/features/auth/auth-provider';

import type { Category } from './api';
import { usesMockDiscovery } from './source';
import { categoryLabels, colors, CompetitionCard, Icon, MoreResults, QueryState } from './ui';
import { useHomeViewModel } from './view-models';

const categories = Object.keys(categoryLabels) as Category[];

export function HomeScreen({ openCompetition, openMessages }: {
  openCompetition: (id: string) => void; openMessages: () => void;
}) {
  const { category, setCategory, competitions } = useHomeViewModel();
  const { userId, busy, error, signOut } = useAuth();
  const showSignOut = !usesMockDiscovery && Boolean(userId);

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <SectionList
        contentContainerStyle={styles.content}
        sections={[{ key: 'featured', data: competitions.items }]}
        stickySectionHeadersEnabled
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <CompetitionCard item={item} hero={index === 0} onPress={() => openCompetition(item.id)} />
        )}
        ListHeaderComponent={
          <View>
            <View style={styles.brand}>
              <Image source={require('@/assets/images/multition-logo.png')} contentFit="contain" style={styles.logo} />
              <Text style={styles.brandText}>Multition</Text>
              <View style={styles.actions}>
                <Pressable accessibilityRole="button" onPress={openMessages} style={styles.messages}>
                  <Icon name="chat" color={colors.teal} />
                  <Text style={styles.messagesText}>Tin nhắn</Text>
                </Pressable>
                {showSignOut && (
                  <Pressable accessibilityRole="button" disabled={busy} onPress={() => void signOut()} style={styles.signOut}>
                    <Text style={styles.signOutLabel}>Đăng xuất</Text>
                  </Pressable>
                )}
              </View>
            </View>
            {showSignOut && error && <Text accessibilityRole="alert" style={styles.authError}>{error}</Text>}
          </View>
        }
        renderSectionHeader={() => (
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.title}>Cuộc thi nổi bật</Text>
            <View style={styles.filters}>
              {[undefined, ...categories].map((value) => {
                const selected = category === value;
                return (
                  <Pressable key={value ?? 'all'} accessibilityRole="button" accessibilityState={{ selected }}
                    onPress={() => setCategory(value)} style={[styles.chip, selected && styles.chipSelected]}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                      {value ? categoryLabels[value] : 'Tất cả'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
        renderSectionFooter={() => competitions.items.length === 0 ? (
          <QueryState
            status={competitions.result.status}
            error={competitions.result.status === 'error' ? competitions.result.error : undefined}
            empty="Chưa có cuộc thi nổi bật trong lĩnh vực này."
            retry={competitions.retry}
          />
        ) : null}
        ListFooterComponent={<MoreResults {...competitions} />}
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
  header: {
    backgroundColor: colors.paper,
    paddingTop: 8,
    gap: 15,
    paddingBottom: 16,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 38,
    paddingTop: 16,
  },
  logo: {
    width: 32,
    height: 32,
  },
  actions: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', columnGap: 8 },
  messages: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  messagesText: { color: colors.teal, fontSize: 13, fontWeight: '600' },
  brandText: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.ink,
  },
  signOut: {
    minHeight: 44,
    justifyContent: 'center',
  },
  signOutLabel: { color: colors.teal, fontWeight: '600' },
  authError: { color: colors.ink, marginTop: 8 },
  title: {
    fontSize: 29,
    lineHeight: 36,
    fontWeight: '800',
    letterSpacing: -0.6,
    color: colors.ink,
  },
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 5,
  },
  chip: {
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 40,
    paddingHorizontal: 11,
    borderRadius: 9,
    backgroundColor: colors.surface,
  },
  chipSelected: {
    backgroundColor: colors.mint,
  },
  chipText: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextSelected: {
    color: colors.teal,
  },
});
