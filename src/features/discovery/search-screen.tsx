import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, CompetitionCard, Icon, MoreResults, PostCard, QueryState } from './ui';
import { type SearchTab, useSearchViewModel } from './view-models';

const tabs: { key: SearchTab; title: string }[] = [
  { key: 'teams', title: 'Đội đang tuyển' },
  { key: 'competitions', title: 'Cuộc thi' },
];

export function SearchScreen({ openCompetition, openPost, initialKeyword }: {
  openCompetition: (id: string) => void;
  openPost: (id: string) => void;
  initialKeyword?: string;
}) {
  const { tab, setTab, keyword, setKeyword, competitions, posts, currentTime } = useSearchViewModel(initialKeyword);
  const [focused, setFocused] = useState(false);
  const results = tab === 'teams' ? posts : competitions;
  const empty = results.refreshError ? null : <QueryState skeleton
    status={results.result.status}
    error={results.result.status === 'error' ? results.result.error : undefined}
    empty={keyword.trim() ? 'Không có kết quả phù hợp.' : tab === 'teams' ? 'Chưa có đội đang tuyển.' : 'Chưa có cuộc thi.'}
    emptyIcon={keyword.trim() ? 'search' : tab === 'teams' ? 'people' : 'trophy'}
    emptyAction={keyword.trim() ? { label: 'Xóa từ khóa', onPress: () => setKeyword('') } : undefined}
    retry={results.retry}
  />;
  const placeholder = tab === 'teams' ? 'Tên đội, vai trò hoặc kỹ năng' : 'Tên cuộc thi hoặc ban tổ chức';
  const footer = results.refreshError ? <QueryState status="error" error={results.refreshError}
    retry={results.retry} empty="" /> : <MoreResults {...results} />;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.title}>Tìm kiếm</Text>
        <View style={[styles.field, focused && styles.fieldFocused]}>
          <Icon name="search" color={colors.teal} />
          <TextInput
            accessibilityLabel="Từ khóa tìm kiếm"
            autoCapitalize="none"
            autoCorrect={false}
            enterKeyHint="search"
            maxLength={100}
            onChangeText={setKeyword}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder={placeholder}
            placeholderTextColor={colors.muted}
            style={styles.input}
            value={keyword}
          />
          {!!keyword && (
            <Pressable accessibilityRole="button" accessibilityLabel="Xóa từ khóa"
              onPress={() => setKeyword('')} style={({ pressed }) => [styles.clear, pressed && styles.clearPressed]}
            >
              <Icon name="clear" size={18} />
            </Pressable>
          )}
        </View>
        <View accessibilityRole="tablist" style={styles.tabs}>
          {tabs.map(({ key, title }) => {
            const selected = tab === key;
            return (
              <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected }}
                onPress={() => setTab(key)} style={styles.tab}
              >
                <Text style={[styles.tabText, selected && styles.tabTextSelected]}>{title}</Text>
                {selected && <View style={styles.indicator} />}
              </Pressable>
            );
          })}
        </View>
      </View>
      {tab === 'teams' ? (
        <FlatList
          key="teams"
          contentContainerStyle={styles.results}
          data={posts.items}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <PostCard item={item} onPress={() => openPost(item.id)} />}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshing={posts.refreshing}
          onRefresh={posts.retry}
          ListEmptyComponent={empty}
          ListFooterComponent={footer}
        />
      ) : (
        <FlatList
          key="competitions"
          contentContainerStyle={styles.results}
          data={competitions.items}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <CompetitionCard item={item} currentTime={currentTime} onPress={() => openCompetition(item.id)} />
          )}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshing={competitions.refreshing}
          onRefresh={competitions.retry}
          ListEmptyComponent={empty}
          ListFooterComponent={footer}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  header: {
    paddingTop: 15,
    paddingHorizontal: 24,
    gap: 11,
  },
  title: {
    color: colors.ink,
    fontSize: 29,
    lineHeight: 36,
    fontWeight: '800',
    letterSpacing: -0.6,
    marginBottom: 4,
  },
  field: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
  },
  fieldFocused: { borderColor: colors.teal, backgroundColor: colors.paper },
  input: {
    minHeight: 48,
    flex: 1,
    paddingVertical: 0,
    fontSize: 15,
    color: colors.ink,
  },
  clear: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  clearPressed: { backgroundColor: colors.mint },
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    minHeight: 48,
  },
  tabText: {
    color: colors.muted,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  tabTextSelected: {
    color: colors.teal,
  },
  indicator: {
    position: 'absolute',
    bottom: 0,
    width: 32,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.teal,
  },
  results: {
    paddingHorizontal: 24,
    paddingVertical: 10,
  },
});
