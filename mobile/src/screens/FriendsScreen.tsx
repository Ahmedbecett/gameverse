import React, { useCallback, useState } from 'react';
import {
  FlatList, Pressable, StyleSheet, Text, TextInput, View
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, radius, spacing, type } from '../theme/colors';

type Friend = { id: string; name: string; online: boolean; state?: string };

const KEY = 'gv_mobile_friends';

/**
 * Friends list backed by AsyncStorage for offline-first UX.
 * Server sync (requests/presence) plugs into /api/community/follow once
 * auth tokens are wired; the shape matches src/lib/social.ts.
 */
export default function FriendsScreen() {
  const [friends, setFriends] = useState<Friend[]>([]);
  const [draft, setDraft] = useState('');
  const [loaded, setLoaded] = useState(false);

  React.useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) setFriends(JSON.parse(raw));
      } catch { /* first run */ }
      setLoaded(true);
    })();
  }, []);

  const persist = useCallback(async (next: Friend[]) => {
    setFriends(next);
    try {
      await AsyncStorage.setItem(KEY, JSON.stringify(next));
    } catch { /* non-fatal */ }
  }, []);

  const addFriend = useCallback(async () => {
    const name = draft.trim();
    if (!name) return;
    if (friends.some((f) => f.name.toLowerCase() === name.toLowerCase())) {
      setDraft('');
      return;
    }
    await persist([
      ...friends,
      { id: `${Date.now()}`, name, online: false, state: 'offline' }
    ]);
    setDraft('');
  }, [draft, friends, persist]);

  const removeFriend = useCallback(
    (id: string) => persist(friends.filter((f) => f.id !== id)),
    [friends, persist]
  );

  const toggleOnline = useCallback(
    (id: string) =>
      persist(
        friends.map((f) =>
          f.id === id
            ? { ...f, online: !f.online, state: !f.online ? 'online' : 'offline' }
            : f
        )
      ),
    [friends, persist]
  );

  return (
    <View style={styles.container}>
      <View style={styles.addRow}>
        <TextInput
          style={styles.input}
          placeholder="Add friend by username…"
          placeholderTextColor={colors.textFaint}
          value={draft}
          onChangeText={setDraft}
          autoCapitalize="none"
          autoCorrect={false}
          onSubmitEditing={addFriend}
        />
        <Pressable style={styles.addBtn} onPress={addFriend}>
          <Text style={styles.addBtnText}>Add</Text>
        </Pressable>
      </View>

      <FlatList
        data={friends}
        keyExtractor={(f) => f.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={type.h2}>No friends yet</Text>
            <Text style={[type.dim, { marginTop: 6, textAlign: 'center' }]}>
              Add players by username. Requests and live presence sync with the
              platform once you sign in.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View
              style={[
                styles.dot,
                { backgroundColor: item.online ? colors.success : colors.textFaint }
              ]}
            />
            <Text style={[type.body, { flex: 1 }]} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={type.dim}>{item.online ? 'online' : 'offline'}</Text>
            <Pressable onPress={() => toggleOnline(item.id)} style={styles.mini}>
              <Text style={styles.miniText}>ping</Text>
            </Pressable>
            <Pressable onPress={() => removeFriend(item.id)} style={[styles.mini, styles.miniDanger]}>
              <Text style={styles.miniText}>×</Text>
            </Pressable>
          </View>
        )}
      />
      {loaded ? null : <Text style={type.dim}>Loading…</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, padding: spacing.md },
  addRow: { flexDirection: 'row', marginBottom: spacing.md },
  input: {
    flex: 1,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    color: colors.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15
  },
  addBtn: {
    marginLeft: 8,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    justifyContent: 'center'
  },
  addBtnText: { color: '#04222a', fontWeight: '800' },
  list: { paddingBottom: spacing.xl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm + 4,
    marginBottom: 8,
    gap: 10
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  mini: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border
  },
  miniDanger: { borderColor: colors.danger },
  miniText: { color: colors.textDim, fontWeight: '700', fontSize: 12 },
  empty: { alignItems: 'center', paddingVertical: spacing.xl, paddingHorizontal: spacing.lg }
});
