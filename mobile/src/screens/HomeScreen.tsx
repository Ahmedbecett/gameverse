import React, { useMemo, useState } from 'react';
import {
  FlatList, Image, Pressable, RefreshControl,
  StyleSheet, Text, TextInput, View
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useGames } from '../hooks/useGames';
import { colors, radius, spacing, type } from '../theme/colors';
import type { RootStackParams } from '../navigation/RootNavigator';

type Props = NativeStackScreenProps<RootStackParams, 'Tabs'> & {
  navigation: any;
};

const CATEGORIES = ['all', 'arcade', 'puzzle', 'action', 'sports', 'trivia'];

export default function HomeScreen({ navigation }: Props) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const { games, status, reload } = useGames(
    category === 'all' ? undefined : category,
    query || undefined
  );
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    reload();
    // small courtesy delay so the spinner is visible
    await new Promise((r) => setTimeout(r, 400));
    setRefreshing(false);
  };

  const emptyText = useMemo(() => {
    if (status === 'loading' && games.length === 0) return 'Loading catalog…';
    if (status === 'error') return 'Could not load games. Pull to retry.';
    return 'No games match your filters.';
  }, [status, games.length]);

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.search}
        placeholder="Search games…"
        placeholderTextColor={colors.textFaint}
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        clearButtonMode="while-editing"
      />
      <FlatList
        horizontal
        data={CATEGORIES}
        keyExtractor={(c) => c}
        style={styles.chips}
        showsHorizontalScrollIndicator={false}
        renderItem={({ item }) => {
          const active = item === category;
          return (
            <Pressable
              onPress={() => setCategory(item)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {item.toUpperCase()}
              </Text>
            </Pressable>
          );
        }}
      />
      <FlatList
        data={games}
        keyExtractor={(g) => String(g.id ?? g.slug)}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={type.dim}>{emptyText}</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            style={styles.card}
            onPress={() =>
              navigation.navigate('Game', { slug: item.slug, title: item.title })
            }
          >
            {item.cover_image ? (
              <Image source={{ uri: item.cover_image }} style={styles.cover} />
            ) : (
              <View style={[styles.cover, styles.coverFallback]}>
                <Text style={{ color: colors.primary, fontWeight: '800' }}>GV</Text>
              </View>
            )}
            <View style={styles.cardBody}>
              <Text style={type.h2} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={type.dim} numberOfLines={1}>
                {item.category ?? item.game_type ?? 'HTML5'}
              </Text>
              <View style={styles.cardActions}>
                <Pressable
                  style={[styles.btn, styles.btnPrimary]}
                  onPress={() =>
                    navigation.navigate('Game', { slug: item.slug, title: item.title })
                  }
                >
                  <Text style={styles.btnPrimaryText}>Play</Text>
                </Pressable>
                <Pressable
                  style={[styles.btn, styles.btnGhost]}
                  onPress={() =>
                    navigation.navigate('Leaderboard', {
                      slug: item.slug,
                      title: item.title
                    })
                  }
                >
                  <Text style={styles.btnGhostText}>Leaders</Text>
                </Pressable>
              </View>
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  search: {
    margin: spacing.md,
    marginBottom: spacing.sm,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    color: colors.text,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    fontSize: 15
  },
  chips: { maxHeight: 40, paddingHorizontal: spacing.md, marginBottom: spacing.sm },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 8
  },
  chipActive: { backgroundColor: colors.primaryDim, borderColor: colors.primary },
  chipText: { color: colors.textDim, fontSize: 12, fontWeight: '700' },
  chipTextActive: { color: '#fff' },
  list: { paddingHorizontal: spacing.md, paddingBottom: spacing.xl },
  card: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    marginBottom: spacing.md
  },
  cover: { width: 116, height: 78 },
  coverFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceAlt
  },
  cardBody: { flex: 1, padding: spacing.sm + 2, justifyContent: 'space-between' },
  cardActions: { flexDirection: 'row', gap: 8, marginTop: 6 },
  btn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.sm,
    alignItems: 'center'
  },
  btnPrimary: { backgroundColor: colors.primary },
  btnPrimaryText: { color: '#04222a', fontWeight: '800', fontSize: 13 },
  btnGhost: { borderWidth: 1, borderColor: colors.border },
  btnGhostText: { color: colors.textDim, fontWeight: '700', fontSize: 13 },
  empty: { alignItems: 'center', paddingVertical: spacing.xl }
});
