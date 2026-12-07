import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, radius, spacing, type } from '../theme/colors';
import { api, type ProfileSummary } from '../api/client';

const NAME_KEY = 'gv_player_name';

export default function ProfileScreen() {
  const [username, setUsername] = useState<string | null>(null);
  const [profile, setProfile] = useState<ProfileSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elo] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      const saved = await AsyncStorage.getItem(NAME_KEY);
      const name = saved ?? `Pilot${Math.floor(Math.random() * 900 + 100)}`;
      if (!saved) await AsyncStorage.setItem(NAME_KEY, name);
      setUsername(name);
      try {
        const p = await api.profile.byName(name);
        setProfile(p);
        setError(null);
      } catch (e) {
        setError((e as { message?: string })?.message ?? 'offline');
      }
    })();
  }, []);

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: spacing.md }}>
      <View style={styles.hero}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {(username ?? '?').slice(0, 1).toUpperCase()}
          </Text>
        </View>
        <Text style={type.title}>{username ?? '…'}</Text>
        <Text style={type.dim}>
          {profile
            ? `Joined ${new Date(profile.joined).toLocaleDateString()}`
            : error
            ? 'Offline — local profile'
            : 'Loading profile…'}
        </Text>
      </View>

      <View style={styles.grid}>
        <Stat label="Sessions" value={profile ? String(profile.sessions) : '—'} />
        <Stat label="Games played" value={profile ? String(profile.gamesPlayed) : '—'} />
        <Stat label="Arena ELO" value={elo !== null ? String(elo) : '1200'} accent />
      </View>

      <View style={styles.panel}>
        <Text style={type.h2}>Settings</Text>
        <Row label="Public profile" value={profile?.public ? 'On' : 'Off'} />
        <Row label="Language" value="Follows web account" />
        <Row label="Theme" value="Dark" />
      </View>

      <View style={styles.panel}>
        <Text style={type.h2}>About</Text>
        <Text style={[type.dim, { marginTop: 6, lineHeight: 20 }]}>
          GameVerse Mobile is the companion app for the web platform: browse the
          catalog, open any HTML5 game, submit anti-cheat-validated scores, climb
          leaderboards, and keep your friends list — all against the same backend.
        </Text>
      </View>

      {error ? (
        <Text style={[type.dim, { color: colors.warning, marginTop: spacing.md }]}>
          Note: {error}
        </Text>
      ) : null}
    </ScrollView>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <View style={[styles.stat, accent && { borderColor: colors.primary }]}>
      <Text style={[type.score, accent && { color: colors.primary }]}>{value}</Text>
      <Text style={type.dim}>{label}</Text>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.settingRow}>
      <Text style={type.body}>{label}</Text>
      <Text style={type.dim}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  hero: { alignItems: 'center', paddingVertical: spacing.lg },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.primaryDim,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
    borderWidth: 2,
    borderColor: colors.primary
  },
  avatarText: { fontSize: 36, fontWeight: '800', color: '#fff' },
  grid: { flexDirection: 'row', gap: 8, marginTop: spacing.md },
  stat: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    paddingVertical: spacing.sm + 4
  },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginTop: spacing.md
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border
  }
});
