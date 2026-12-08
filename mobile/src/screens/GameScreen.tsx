import React, { useCallback, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { colors, radius, spacing, type } from '../theme/colors';
import type { RootStackParams } from '../navigation/RootNavigator';
import { api } from '../api/client';

type Props = NativeStackScreenProps<RootStackParams, 'Game'>;

/**
 * Game screen: opens the web play URL in an in-app browser / system browser
 * and lets the player submit a score afterwards. The WebView play surface
 * ships in the store build; this screen works in Expo Go for development.
 */
export default function GameScreen({ route }: Props) {
  const { slug, title } = route.params;
  const playUrl = `https://gameverse.dpdns.org/play/${slug}`;
  const [score, setScore] = useState('');
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const startedAt = useRef(Date.now());

  const openGame = useCallback(async () => {
    startedAt.current = Date.now();
    const supported = await Linking.canOpenURL(playUrl);
    if (supported) await Linking.openURL(playUrl);
    else setMessage('Cannot open the browser on this device.');
  }, [playUrl]);

  const submitScore = useCallback(async () => {
    const value = Number(score);
    if (!Number.isFinite(value) || value < 0 || !Number.isInteger(value)) {
      setStatus('error');
      setMessage('Enter a whole, non-negative score.');
      return;
    }
    setStatus('saving');
    try {
      const res = await api.sessions.submit({
        gameSlug: slug,
        score: value,
        durationMs: Date.now() - startedAt.current
      });
      setStatus('saved');
      setMessage(`Recorded: ${res.accepted ?? value}`);
    } catch (e) {
      setStatus('error');
      setMessage((e as { message?: string })?.message ?? 'Submit failed');
    }
  }, [score, slug]);

  return (
    <View style={styles.container}>
      <Text style={type.title}>{title}</Text>
      <Text style={[type.dim, { marginTop: 4 }]}>slug · {slug}</Text>

      <Pressable style={[styles.btn, styles.btnPrimary, { marginTop: spacing.lg }]} onPress={openGame}>
        <Text style={styles.btnPrimaryText}>Open in browser</Text>
      </Pressable>

      <View style={styles.panel}>
        <Text style={type.h2}>Submit your score</Text>
        <Text style={[type.dim, { marginTop: 4 }]}>
          Scores are validated server-side (rate, physics ceiling, frames).
        </Text>
        <View style={styles.row}>
          <TextInput
            style={styles.input}
            keyboardType="number-pad"
            placeholder="0"
            placeholderTextColor={colors.textFaint}
            value={score}
            onChangeText={setScore}
          />
          <Pressable
            style={[styles.btn, styles.btnAccent, status === 'saving' && { opacity: 0.6 }]}
            onPress={submitScore}
            disabled={status === 'saving'}
          >
            <Text style={styles.btnAccentText}>
              {status === 'saving' ? '…' : 'Save'}
            </Text>
          </Pressable>
        </View>
        {message ? (
          <Text
            style={{
              marginTop: 8,
              color: status === 'error' ? colors.danger : colors.success,
              fontSize: 13
            }}
          >
            {message}
          </Text>
        ) : null}
      </View>

      <View style={styles.panel}>
        <Text style={type.h2}>How it works</Text>
        <Text style={[type.dim, { marginTop: 6, lineHeight: 20 }]}>
          1. Tap “Open in browser” — the HTML5 engine runs full-screen.{'\n'}
          2. Finish a run and note your score.{'\n'}
          3. Come back and submit it — the anti-cheat pipeline checks the
          duration and score rate before accepting.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, padding: spacing.md },
  btn: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: radius.md,
    alignItems: 'center'
  },
  btnPrimary: { backgroundColor: colors.primary },
  btnPrimaryText: { color: '#04222a', fontWeight: '800', fontSize: 15 },
  btnAccent: { backgroundColor: colors.accent, marginLeft: 8 },
  btnAccentText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginTop: spacing.md
  },
  row: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm },
  input: {
    flex: 1,
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.sm,
    color: colors.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16
  }
});
