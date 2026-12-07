import React, { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useLeaderboard } from '../hooks/useLeaderboard';
import { colors, radius, spacing, type } from '../theme/colors';
import type { RootStackParams } from '../navigation/RootNavigator';

type Props = NativeStackScreenProps<RootStackParams, 'Leaderboard'>;

export default function LeaderboardScreen({ route }: Props) {
  const { slug } = route.params;
  const [window, setWindow] = useState<'week' | 'all'>('week');
  const { rows, status, error, reload } = useLeaderboard(slug, window);

  return (
    <View style={styles.container}>
      <View style={styles.switch}>
        {(['week', 'all'] as const).map((w) => (
          <Pressable
            key={w}
            onPress={() => setWindow(w)}
            style={[styles.switchBtn, window === w && styles.switchActive]}
          >
            <Text style={[styles.switchText, window === w && styles.switchTextActive]}>
              {w === 'week' ? 'This week' : 'All time'}
            </Text>
          </Pressable>
        ))}
      </View>

      <FlatList
        data={rows}
        keyExtractor={(r, i) => `${r.username}-${i}`}
        contentContainerStyle={styles.list}
        onRefresh={reload}
        refreshing={status === 'loading'}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={type.dim}>
              {status === 'error'
                ? error ?? 'Failed to load'
                : status === 'loading'
                ? 'Loading…'
                : 'No scores yet — be the first!'}
            </Text>
          </View>
        }
        renderItem={({ item, index }) => (
          <View style={[styles.row, index < 3 && styles.rowTop]}>
            <Text style={[styles.rank, index === 0 && { color: colors.gold }]}>
              {index === 0 ? '1' : index === 1 ? '2' : index === 2 ? '3' : index + 1}
            </Text>
            <Text style={[type.body, styles.name]} numberOfLines={1}>
              {item.username}
            </Text>
            <Text style={type.score}>{item.score}</Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, padding: spacing.md },
  switch: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    padding: 4,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border
  },
  switchBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: radius.pill
  },
  switchActive: { backgroundColor: colors.primaryDim },
  switchText: { color: colors.textDim, fontWeight: '700', fontSize: 13 },
  switchTextActive: { color: '#fff' },
  list: { paddingBottom: spacing.xl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm + 4,
    marginBottom: 8
  },
  rowTop: { borderColor: colors.primary },
  rank: {
    width: 36,
    fontSize: 16,
    fontWeight: '800',
    color: colors.textDim,
    textAlign: 'center'
  },
  name: { flex: 1, marginLeft: 8 },
  empty: { alignItems: 'center', paddingVertical: spacing.xl }
});
